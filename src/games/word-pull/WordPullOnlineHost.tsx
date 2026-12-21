import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { ConnectionStatus } from '../../ui/ConnectionStatus'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useEffect, useRef, useState } from 'react'
import { UtiClassSessionStatus } from '../../auth/UtiClassSessionStatus'
import { playLoginUrl } from '../../services/play-api'
import { UtiPlayApiError, utiplayApi, type MatchSnapshot, type UtiPlayMatchReport, type UtiPlayPack } from '../../services/utiplay-api'
import { MatchQrCode } from './MatchQrCode'
import { OnlinePromptImage } from './OnlinePromptImage'
import { TEAM_MASCOTS } from './mascots'
import { selectInitialPack } from './pack-selection'
import { useAudioPreference } from './use-audio-preference'
import { WordPullPhaserArena, type ArenaPhase } from './WordPullPhaserArena'
import { useOnlineMatch } from './use-online-match'

function setMatchUrl(matchId: string, mode: 'push' | 'replace') {
  const url = new URL(window.location.href)
  url.searchParams.set('view', 'host')
  url.searchParams.set('online', '1')
  url.searchParams.set('match', matchId)
  const nextState = { ...(window.history.state ?? {}), wordPullHostMatch: matchId }
  const destination = `${url.pathname}${url.search}${url.hash}`
  if (mode === 'push') window.history.pushState(nextState, '', destination)
  else window.history.replaceState(nextState, '', destination)
}

function arenaPhase(snapshot: MatchSnapshot): ArenaPhase {
  if (snapshot.match.status === 'finished') return 'victory'
  if (snapshot.match.status === 'countdown') return 'countdown'
  if (snapshot.match.status === 'paused') return 'paused'
  if (snapshot.match.status === 'playing') return 'active'
  return 'idle'
}

function arenaMessage(snapshot: MatchSnapshot): string {
  const expired = new Date(snapshot.match.expires_at).getTime() <= Date.now()
  if (snapshot.match.status === 'finished') return `Tim ${snapshot.match.winner_team === 'aurora' ? 'Aurora' : 'Solar'} memenangkan Duel Rasi!`
  if (snapshot.match.status === 'cancelled') return expired ? 'Match kedaluwarsa. Buat rematch untuk bermain lagi.' : 'Pertandingan telah diakhiri oleh Host.'
  if (snapshot.match.status === 'paused') return 'Pertandingan dijeda oleh Host.'
  if (snapshot.match.status === 'countdown') return 'Bersiap… ronde pertama segera dimulai!'
  if (snapshot.round?.status === 'queued' && snapshot.last_resolution?.status === 'resolved_timeout') return `Waktu habis. Jawaban ronde ${snapshot.last_resolution.round_sequence}: ${snapshot.last_resolution.answer.toUpperCase()}.`
  if (snapshot.round?.status === 'queued') return 'Menyiapkan ronde berikutnya…'
  return 'Jawab secepatnya melalui Team Controller!'
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '—'
  const minutes = Math.floor(seconds / 60)
  const remainder = seconds % 60
  return minutes > 0 ? `${minutes}m ${remainder}s` : `${remainder}s`
}

export function WordPullOnlineHost({ matchId }: { matchId?: string }) {
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<MatchSnapshot | null>(null)
  const [activeMatchId, setActiveMatchId] = useState(matchId)
  const [actionError, setActionError] = useState<string | null>(null)
  const [packs, setPacks] = useState<UtiPlayPack[]>([])
  const [selectedPack, setSelectedPack] = useState('')
  const [packState, setPackState] = useState<'loading' | 'ready' | 'empty' | 'error' | 'missing'>('loading')
  const [packReload, setPackReload] = useState(0)
  const [targetPulls, setTargetPulls] = useState(5)
  const [packError, setPackError] = useState<string | null>(null)
  const [requiresLogin, setRequiresLogin] = useState(false)
  const [report, setReport] = useState<UtiPlayMatchReport | null>(null)
  const [reportLoading, setReportLoading] = useState(false)
  const { muted, toggleMuted, playCue } = useAudioPreference()
  const previousPull = useRef<number | null>(null)
  const requestedMatchId = activeMatchId || created?.match.id
  const online = useOnlineMatch(requestedMatchId)
  const snapshot = online.snapshot?.match.id === requestedMatchId
    ? online.snapshot
    : created?.match.id === requestedMatchId ? created : null
  const teams = snapshot?.teams || []
  const loginUrl = playLoginUrl()
  const bankUrl = `${window.location.origin}/?view=studio`
  const readyPacks = packs.filter((pack) => pack.pilot_ready)

  useEffect(() => {
    const syncFromLocation = () => {
      const urlMatch = new URLSearchParams(window.location.search).get('match') || undefined
      setActiveMatchId(urlMatch)
      setCreated((current) => {
        if (!current) return current
        return urlMatch && current.match.id === urlMatch ? current : null
      })
      setReport(null)
      setActionError(null)
    }
    window.addEventListener('popstate', syncFromLocation)
    return () => window.removeEventListener('popstate', syncFromLocation)
  }, [])

  useEffect(() => {
    if (requestedMatchId) return
    let active = true
    setPackState('loading')
    setPackError(null)
    void utiplayApi.packs()
      .then((available) => {
        if (!active) return
        setRequiresLogin(false)
        setPacks(available)
        const requestedPack = new URLSearchParams(window.location.search).get('pack')
        const selection = selectInitialPack(available, requestedPack)
        setSelectedPack(selection.selectedPack)
        setPackState(selection.state)
        if (selection.state === 'missing') setPackError('Paket yang dipilih tidak tersedia untuk akun ini. Pilih paket lain atau kembali ke Bank Soal UtiPlay.')
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof UtiPlayApiError && error.status === 401) {
          setRequiresLogin(true)
          setPackState('error')
          setPackError(null)
          return
        }
        setPackState('error')
        setPackError(error instanceof Error ? error.message : 'Daftar pack tidak dapat dimuat.')
      })
    return () => { active = false }
  }, [packReload, requestedMatchId])

  useEffect(() => {
    if (!snapshot) return
    if (previousPull.current !== null && previousPull.current !== snapshot.match.pull_position) playCue('pull')
    previousPull.current = snapshot.match.pull_position
  }, [playCue, snapshot])

  async function create() {
    if (!selectedPack || packState !== 'ready') return
    setCreating(true)
    setActionError(null)
    try {
      const next = await utiplayApi.createMatch(selectedPack, targetPulls)
      if (next) {
        setCreated(next)
        setActiveMatchId(next.match.id)
        setMatchUrl(next.match.id, 'push')
      }
    } catch (error) {
      if (error instanceof UtiPlayApiError && error.status === 401) {
        setRequiresLogin(true)
        setActionError(null)
        return
      }
      setActionError(error instanceof Error ? error.message : 'Match tidak dapat dibuat.')
    } finally {
      setCreating(false)
    }
  }

  async function openReport() {
    if (!snapshot) return
    setReportLoading(true)
    setActionError(null)
    try {
      setReport(await utiplayApi.report(snapshot.match.id))
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Hasil pertandingan tidak dapat dimuat.')
    } finally {
      setReportLoading(false)
    }
  }

  async function action(name: 'start' | 'pause' | 'resume' | 'end' | 'rematch') {
    if (!snapshot) return
    setActionError(null)
    const actions = { start: () => utiplayApi.start(snapshot.match.id), pause: () => utiplayApi.pause(snapshot.match.id), resume: () => utiplayApi.resume(snapshot.match.id), end: () => utiplayApi.end(snapshot.match.id), rematch: () => utiplayApi.rematch(snapshot.match.id) }
    try {
      const next = await actions[name]()
      if (next && name === 'start') playCue('start')
      if (next && name === 'rematch') {
        previousPull.current = null
        setCreated(next)
        setActiveMatchId(next.match.id)
        setMatchUrl(next.match.id, 'replace')
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Aksi match tidak dapat diproses.')
    }
  }

  const showArena = snapshot && snapshot.match.status !== 'lobby'
  const loadingMatch = Boolean(requestedMatchId && !snapshot && online.status === 'loading')
  const failedMatch = Boolean(requestedMatchId && !snapshot && online.status !== 'loading')

  const fullscreen = useGameFullscreen()
  function toggleFullscreen() { void fullscreen.toggle() }


  return (
    <main className={`game-shell host-view online-view ${showArena ? 'arena-live' : ''}`}>
      {fullscreen.error && <p className="runtime-fullscreen-error" role="status">{fullscreen.error}</p>}
      <header className="topbar">
        <div className="runtime-brand-lockup">
          <Brand variant="mark" className="wordmark" />
          <span>Duel Rasi · Host</span>
        </div>
        <div className="view-switch">
          <a href="?view=host">Mode latihan</a>
          <a className="active" href="?view=host&online=1">Sesi kelas</a>
        </div>
        <div className="topbar-actions">
          <button className="btn-chip" type="button" onClick={toggleFullscreen} aria-label="Layar penuh" aria-pressed={fullscreen.active}>
            <Icon name="fullscreen" /> <span className="chip-label">Layar penuh</span>
          </button>
          <button className={`btn-chip ${!muted ? 'active' : ''}`} type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>
            <Icon name={muted ? 'volumeOff' : 'volume'} /> <span className="chip-label">{muted ? 'Suara mati' : 'Suara aktif'}</span>
          </button>
          <ConnectionStatus status={requestedMatchId ? online.status : requiresLogin ? 'guest' : packState === 'loading' ? 'loading' : packState === 'error' ? 'error' : 'idle'} active={Boolean(snapshot)} />
          <UtiClassSessionStatus compact />
        </div>
      </header>

      {!showArena && (
        <section className="arena-header">
          <div>
            {!requestedMatchId && <a className="runtime-collection-back" href="/?game=classroom-action"><Icon name="arrowLeft" />Classroom Action</a>}
            <p className="eyebrow">DUEL RASI · WORD PULL</p>
            <h1>{snapshot ? 'Lobby pertandingan' : loadingMatch ? 'Memuat sesi…' : failedMatch ? 'Sesi belum tersedia' : 'Siapkan duel kelas'}</h1>
            <p className="subcopy">{snapshot ? 'Tampilkan QR dan PIN, tunggu dua tim siap, lalu mulai pertandingan.' : loadingMatch ? 'Mengambil keadaan pertandingan terbaru dari UtiPlay.' : 'Pilih materi dan durasi. UtiPlay akan menyimpan jalannya pertandingan.'}</p>
          </div>
          {snapshot && <div className={`phase-badge phase-${snapshot.match.status}`}>{snapshot.match.status.toUpperCase()}</div>}
        </section>
      )}

      {loadingMatch ? (
        <section className="arena-card online-state-card" aria-busy="true">
          <span className="state-spinner" aria-hidden="true" />
          <h2>Memulihkan Match…</h2>
          <p>PIN, slot tim, ronde, dan posisi Word Star sedang disinkronkan.</p>
        </section>
      ) : failedMatch ? (
        <section className="arena-card online-state-card">
          <span className="state-icon"><Icon name="alert" /></span>
          <h2>Match Tidak Dapat Dimuat</h2>
          <p>{online.error || 'Periksa koneksi lalu coba lagi.'}</p>
          <div className="online-actions">
            <button className="primary-button" onClick={() => void online.refresh(true)}>Coba Lagi</button>
            {online.status === 'guest' && <a className="secondary-button" href={loginUrl}>Masuk ke UtiPlay</a>}
          </div>
        </section>
      ) : !snapshot ? (
        <section className="arena-card online-create-card runtime-setup-card">
          <div className="runtime-setup-visual" aria-hidden="true">
            <span className="runtime-visual-kicker">WORD STAR ARENA</span>
            <div className="runtime-mascot-duel">
              <img src={TEAM_MASCOTS.aurora.src} alt="" />
              <span className="runtime-word-star">STAR</span>
              <img src={TEAM_MASCOTS.solar.src} alt="" />
            </div>
            <div className="runtime-visual-track"><i /><b /><i /></div>
            <strong>Dua tim. Satu bintang. Jawaban tercepat menang.</strong>
            <small>Host tampil di proyektor, setiap tim menjawab dari ponsel.</small>
          </div>

          <div className="runtime-setup-form">
            <div className="runtime-step-label"><span>01</span> PERSIAPAN SESI</div>
            <h2>Atur pertandinganmu</h2>
            <p>Pilih materi yang sesuai, lalu tentukan panjang duel.</p>

            {requiresLogin && (
              <div className="runtime-auth-gate" role="status">
                <span className="runtime-auth-icon"><Icon name="user" /></span>
                <div>
                  <strong>Masuk untuk membuat sesi kelas</strong>
                  <p>Masuk dengan Google atau UtiClass untuk menyimpan sesi dan laporan pertandingan.</p>
                </div>
                <a className="primary-button" href={loginUrl}>Masuk ke UtiPlay</a>
              </div>
            )}

            <div className="pilot-config">
              <label>
                <span>Materi permainan</span>
                <select value={selectedPack} onChange={(event) => { setSelectedPack(event.target.value); setPackState(event.target.value ? 'ready' : readyPacks.length ? 'missing' : 'empty'); setPackError(null) }} disabled={requiresLogin || packState === 'loading' || readyPacks.length === 0}>
                  <option value="">{packState === 'loading' ? 'Memuat paket…' : readyPacks.length === 0 ? 'Belum ada paket siap' : 'Pilih paket'}</option>
                  {readyPacks.map((pack) => (
                    <option key={pack.slug} value={pack.slug}>{pack.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Panjang duel</span>
                <select value={targetPulls} onChange={(event) => setTargetPulls(Number(event.target.value))} disabled={requiresLogin}>
                  <option value={3}>3 tarikan · cepat</option>
                  <option value={5}>5 tarikan · standar</option>
                  <option value={7}>7 tarikan · panjang</option>
                </select>
              </label>
            </div>
            {packs.find((pack) => pack.slug === selectedPack) && (
              <p className="pack-readiness">
                {packs.find((pack) => pack.slug === selectedPack)?.prompt_count} pertanyaan siap dimainkan
              </p>
            )}
            {!requiresLogin && packState === 'empty' && (
              <div className="runtime-auth-gate" role="status">
                <span className="runtime-auth-icon"><Icon name="plus" /></span>
                <div><strong>Belum ada paket yang siap dimainkan</strong><p>Buat draft, isi minimal 10 soal aktif, lalu terbitkan melalui Studio UtiPlay.</p></div>
                <a className="primary-button" href={bankUrl}>Buka Studio UtiPlay</a>
              </div>
            )}
            {!requiresLogin && (packState === 'error' || packState === 'missing') && (
              <div className="online-actions">
                <button className="secondary-button" type="button" onClick={() => setPackReload((value) => value + 1)}>Coba Lagi</button>
                <a className="secondary-button" href={bankUrl}>Buka Studio UtiPlay</a>
              </div>
            )}
            {!requiresLogin && (
              <button className="primary-button runtime-create-button" onClick={() => void create()} disabled={creating || !selectedPack || packState !== 'ready'}>
                {creating ? 'Menyiapkan sesi…' : 'Buat sesi kelas'}
              </button>
            )}
            {(packError || actionError || (online.error && online.status !== 'guest')) && <p className="online-error" role="alert">{packError || actionError || online.error}</p>}
          </div>
        </section>
      ) : showArena ? (
        <section className="stage-arena-container" data-testid="online-host-arena">
          {online.status === 'reconnecting' && <div className="connection-banner" role="status">Koneksi terputus. Arena mempertahankan snapshot terakhir sampai server tersambung kembali.</div>}

          {/* Top HUD Bar */}
          <div className="stage-hud-bar">
            <div className="hud-info">
              <span className="hud-tag">✦ DUEL RASI</span>
              <span className="hud-pill">Ronde {snapshot.round?.sequence ?? '—'}</span>
              <span className="hud-pill dim">Target {snapshot.match.target_pulls} Tarikan</span>
            </div>
            <div className={`phase-badge phase-${snapshot.match.status}`}>{snapshot.match.status.toUpperCase()}</div>
          </div>

          {/* Spotlight Clue Box */}
          <div className="stage-clue-box">
            <div className="prompt-art online-host-prompt">
              {snapshot.round?.prompt ? <OnlinePromptImage assetId={snapshot.round.prompt.asset_id} src={snapshot.round.prompt.image_url} alt={snapshot.round.prompt.alt_text} /> : <span aria-hidden="true">✦</span>}
            </div>
            <div className="clue-details">
              <p className="prompt-kicker">PICTURE TO ENGLISH WORD</p>
              <h2 className="clue-text">{snapshot.round?.prompt?.alt_text || 'Ronde berikutnya sedang disiapkan.'}</h2>
              <p className="prompt-note">Jawaban diketik melalui Team Controller masing-masing.</p>
            </div>
          </div>

          {/* Phaser 2D Arena */}
          <div className="stage-canvas-wrap">
            <WordPullPhaserArena pullPosition={snapshot.match.pull_position} phase={arenaPhase(snapshot)} />
          </div>

          {/* Bottom Dock */}
          <div className="stage-dock">
            <p className="arena-message" role="status" aria-live="polite">{arenaMessage(snapshot)}</p>
            <div className="online-actions">
              {snapshot.match.status === 'playing' && <button className="secondary-button" onClick={() => void action('pause')}>Pause</button>}
              {snapshot.match.status === 'paused' && <button className="primary-button" onClick={() => void action('resume')}>Lanjutkan</button>}
              {!['finished', 'cancelled'].includes(snapshot.match.status) && <button className="secondary-button" onClick={() => void action('end')}>Akhiri</button>}
              {['finished', 'cancelled'].includes(snapshot.match.status) && <button className="secondary-button" onClick={() => void openReport()} disabled={reportLoading}>{reportLoading ? 'Memuat hasil…' : 'Lihat Hasil'}</button>}
              {['finished', 'cancelled'].includes(snapshot.match.status) && <button className="primary-button" onClick={() => void action('rematch')}>✦ Rematch Baru</button>}
            </div>
          </div>
          {(actionError || online.error) && <p className="online-error" role="alert">{actionError || online.error}</p>}
        </section>
      ) : (
        <section className="arena-card online-lobby-card">
          <div className="lobby-grid">
            <div className="lobby-panel">
              <div className="match-pin-box">
                <p className="prompt-kicker">KODE PIN MATCH</p>
                <strong className="match-pin">{snapshot.join?.pin || '••••••'}</strong>
                <p className="prompt-note">Tampilkan di layar proyektor kelas</p>
              </div>
              <MatchQrCode matchId={snapshot.match.id} pin={snapshot.join?.pin || ''} />
            </div>
            <div className="lobby-panel">
              <div>
                <p className="prompt-kicker">SLOT TIM (2 KONTROLER)</p>
                <div className="slot-list">
                  {teams.map((team) => (
                    <div key={team.team} className={`slot-card ${team.team}`}>
                      <img src={TEAM_MASCOTS[team.team].src} alt="" />
                      <div>
                        <strong>{team.display_name}</strong>
                        <span>{team.occupied ? (team.is_ready ? 'Siap tanding!' : 'Tersambung (belum ready)') : 'Menunggu controller…'}</span>
                      </div>
                      <span className={`slot-badge ${team.is_ready ? 'ready' : 'waiting'}`}>
                        {team.is_ready ? 'Siap ✓' : 'Menunggu…'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="online-actions">
                <button className="primary-button" onClick={() => void action('start')} disabled={teams.some((team) => !team.occupied || !team.is_ready)}>
                  Mulai Pertandingan
                </button>
                <button className="secondary-button" onClick={() => void action('end')}>
                  Akhiri
                </button>
              </div>
              {(actionError || online.error) && <p className="online-error" role="alert">{actionError || online.error}</p>}
            </div>
          </div>
        </section>
      )}
      {report && (
        <div className="report-overlay" role="dialog" aria-modal="true" aria-labelledby="report-title">
          <section className="report-card">
            <div className="report-heading">
              <div><p className="eyebrow">HASIL MINIMUM</p><h2 id="report-title">{report.match.pack}</h2></div>
              <button className="btn-chip" type="button" onClick={() => setReport(null)} aria-label="Tutup hasil">Tutup</button>
            </div>
            <div className="report-summary">
              <div><span>Pemenang</span><strong>{report.match.winner_team ? `Tim ${report.match.winner_team === 'aurora' ? 'Aurora' : 'Solar'}` : 'Tidak ada'}</strong></div>
              <div><span>Durasi</span><strong>{formatDuration(report.match.duration_seconds)}</strong></div>
              <div><span>Ronde</span><strong>{report.rounds.total}</strong></div>
              <div><span>Timeout</span><strong>{report.rounds.timeout}</strong></div>
              <div><span>Jawaban masuk</span><strong>{report.attempts.total}</strong></div>
              <div><span>Salah</span><strong>{report.attempts.wrong}</strong></div>
            </div>
            <div className="report-teams">
              {report.teams.map((team) => <div key={team.team} className={team.team}><strong>{team.display_name}</strong><span>{team.accepted} benar · {team.wrong} salah · {team.late} terlambat</span></div>)}
            </div>
            <p className="privacy-note">Laporan ini tidak memuat nama siswa maupun jawaban yang mereka ketik.</p>
          </section>
        </div>
      )}
    </main>
  )
}
