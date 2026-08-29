import { useEffect, useRef, useState } from 'react'
import { UtiClassSessionStatus } from '../../auth/UtiClassSessionStatus'
import { utiplayApi, type MatchSnapshot } from '../../services/utiplay-api'
import { MatchQrCode } from './MatchQrCode'
import { TARGET_PULLS } from './mock-match'
import { OnlinePromptImage } from './OnlinePromptImage'
import { TEAM_MASCOTS } from './mascots'
import { useAudioPreference } from './use-audio-preference'
import { WordPullPhaserArena, type ArenaPhase } from './WordPullPhaserArena'
import { useOnlineMatch } from './use-online-match'

function setMatchUrl(matchId: string) {
  const url = new URL(window.location.href)
  url.searchParams.set('view', 'host')
  url.searchParams.set('online', '1')
  url.searchParams.set('match', matchId)
  window.history.replaceState({}, '', `${url.pathname}${url.search}`)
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

export function WordPullOnlineHost({ matchId }: { matchId?: string }) {
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<MatchSnapshot | null>(null)
  const [activeMatchId, setActiveMatchId] = useState(matchId)
  const [actionError, setActionError] = useState<string | null>(null)
  const { muted, toggleMuted, playCue } = useAudioPreference()
  const previousPull = useRef<number | null>(null)
  const requestedMatchId = activeMatchId || created?.match.id
  const online = useOnlineMatch(requestedMatchId)
  const snapshot = online.snapshot?.match.id === requestedMatchId
    ? online.snapshot
    : created?.match.id === requestedMatchId ? created : null
  const teams = snapshot?.teams || []
  const utiClassUrl = import.meta.env.VITE_UTICLASS_URL || 'http://uticlass.test'
  const loginUrl = `${utiClassUrl}/utiplay/launch?return_to=${encodeURIComponent(window.location.href)}`

  useEffect(() => {
    if (!snapshot) return
    if (previousPull.current !== null && previousPull.current !== snapshot.match.pull_position) playCue('pull')
    previousPull.current = snapshot.match.pull_position
  }, [playCue, snapshot])

  async function create() {
    setCreating(true)
    setActionError(null)
    try {
      const next = await utiplayApi.createMatch()
      if (next) {
        setCreated(next)
        setActiveMatchId(next.match.id)
        setMatchUrl(next.match.id)
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Match tidak dapat dibuat.')
    } finally {
      setCreating(false)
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
        setMatchUrl(next.match.id)
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Aksi match tidak dapat diproses.')
    }
  }

  const showArena = snapshot && snapshot.match.status !== 'lobby'
  const loadingMatch = Boolean(requestedMatchId && !snapshot && online.status === 'loading')
  const failedMatch = Boolean(requestedMatchId && !snapshot && online.status !== 'loading')

  return <main className="game-shell host-view online-view">
    <header className="topbar"><a className="wordmark" href="/">Uti<span>Play</span></a><div className="view-switch"><a href="?view=host">Mock lokal</a><a className="active" href="?view=host&online=1">Match UtiClass</a></div><div className="topbar-actions"><button className="audio-toggle" type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>{muted ? 'Suara mati' : 'Suara aktif'}</button><span className={`connection connection-${online.status}`}><i /> {online.status === 'reconnecting' ? 'Menyambungkan ulang…' : 'Session UtiClass'}</span></div><UtiClassSessionStatus /></header>
    <section className="arena-header"><div><p className="eyebrow">DUEL RASI · WORD PULL · ONLINE</p><h1>{showArena ? 'Host Arena' : snapshot ? 'Lobby pertandingan' : loadingMatch ? 'Memuat pertandingan' : failedMatch ? 'Pertandingan belum tersedia' : 'Buat match kelas'}</h1><p className="subcopy">{showArena ? 'Pantau prompt dan posisi Word Star dari layar utama.' : snapshot ? 'Tampilkan QR, tunggu dua tim, lalu mulai dari Host.' : loadingMatch ? 'Mengambil snapshot authoritative terbaru dari UtiClass.' : 'Gunakan akun UtiClass untuk membuat pertandingan authoritative.'}</p></div>{snapshot && <div className={`phase-badge phase-${snapshot.match.status}`}>{snapshot.match.status.toUpperCase()}</div>}</section>
    {loadingMatch ? <section className="arena-card online-state-card" aria-busy="true"><span className="state-spinner" aria-hidden="true" /><h2>Memulihkan match…</h2><p>PIN, slot tim, ronde, dan posisi Word Star sedang disinkronkan.</p></section> : failedMatch ? <section className="arena-card online-state-card"><span className="state-icon" aria-hidden="true">!</span><h2>Match tidak dapat dimuat</h2><p>{online.error || 'Periksa koneksi lalu coba lagi.'}</p><div className="online-actions"><button className="primary-button" onClick={() => void online.refresh()}>Coba lagi</button>{online.status === 'guest' && <a className="secondary-button" href={loginUrl}>Masuk UtiClass</a>}</div></section> : !snapshot ? <section className="arena-card online-create-card"><div className="online-icon">✦</div><h2>Host Arena UtiClass</h2><p>Match akan memakai pack Starter Picture Words dan target lima tarikan.</p><button className="primary-button" onClick={() => void create()} disabled={creating}>{creating ? 'Menyiapkan match…' : 'Buat match baru'}</button>{(actionError || online.error) && <p className="online-error" role="alert">{actionError || online.error} <a href={loginUrl}>Masuk UtiClass</a></p>}</section> : showArena ? <section className="arena-card online-arena-card" data-testid="online-host-arena">
      {online.status === 'reconnecting' && <div className="connection-banner" role="status">Koneksi terputus. Arena mempertahankan snapshot terakhir sampai server tersambung kembali.</div>}
      <div className="round-meta"><span>Ronde {snapshot.round?.sequence ?? '—'}</span><span>Target {snapshot.match.target_pulls} tarikan</span></div>
      <div className="prompt-panel"><div className="prompt-art online-host-prompt">{snapshot.round?.prompt ? <OnlinePromptImage assetId={snapshot.round.prompt.asset_id} src={snapshot.round.prompt.image_url} alt={snapshot.round.prompt.alt_text} /> : <span aria-hidden="true">✦</span>}</div><div><p className="prompt-kicker">PICTURE TO ENGLISH WORD</p><h2>{snapshot.round?.prompt?.alt_text || 'Ronde berikutnya sedang disiapkan.'}</h2><p className="prompt-note">Jawaban diketik melalui Team Controller.</p></div></div>
      <WordPullPhaserArena pullPosition={snapshot.match.pull_position} phase={arenaPhase(snapshot)} />
      <div className="pull-track" aria-label={`Word Star posisi ${snapshot.match.pull_position}; target ${snapshot.match.target_pulls} ke tiap sisi`}><div className="team-label aurora-label"><strong>AURORA</strong><span>✦</span></div><div className="track-line">{Array.from({ length: TARGET_PULLS * 2 + 1 }, (_, index) => { const position = index - TARGET_PULLS; return <span key={position} className={position === snapshot.match.pull_position ? 'node reached' : 'node'} /> })}<span className="star" style={{ left: `${((snapshot.match.pull_position + TARGET_PULLS) / (TARGET_PULLS * 2)) * 100}%` }}>✦</span></div><div className="team-label solar-label"><strong>SOLAR</strong><span>✦</span></div></div>
      <div className="mascots"><div className="mascot aurora"><img src={TEAM_MASCOTS.aurora.src} alt="Aurora, rubah penjaga nebula" /><strong>Aurora</strong><small>Controller 1</small></div><p className="arena-message" role="status" aria-live="polite">{arenaMessage(snapshot)}</p><div className="mascot solar"><img src={TEAM_MASCOTS.solar.src} alt="Solar, singa penjaga matahari" /><strong>Solar</strong><small>Controller 2</small></div></div>
      <div className="online-actions">{snapshot.match.status === 'playing' && <button className="secondary-button" onClick={() => void action('pause')}>Pause</button>}{snapshot.match.status === 'paused' && <button className="primary-button" onClick={() => void action('resume')}>Lanjutkan</button>}{!['finished', 'cancelled'].includes(snapshot.match.status) && <button className="secondary-button" onClick={() => void action('end')}>Akhiri</button>}{['finished', 'cancelled'].includes(snapshot.match.status) && <button className="primary-button" onClick={() => void action('rematch')}>Rematch</button>}</div>
      {(actionError || online.error) && <p className="online-error" role="alert">{actionError || online.error}</p>}
    </section> : <section className="arena-card online-lobby-card"><div className="lobby-grid"><div><p className="prompt-kicker">MATCH PIN</p><strong className="match-pin">{snapshot.join?.pin || '••••••'}</strong><p className="prompt-note">Bagikan PIN atau QR ini kepada controller.</p><MatchQrCode matchId={snapshot.match.id} pin={snapshot.join?.pin || ''} /></div><div><p className="prompt-kicker">TEAM SLOTS</p><div className="slot-list">{teams.map((team) => <div key={team.team} className={`slot-card ${team.team}`}><img src={TEAM_MASCOTS[team.team].src} alt="" /><div><strong>{team.display_name}</strong><span>{team.occupied ? team.is_ready ? 'Ready' : 'Bergabung' : 'Menunggu controller'}</span></div><b>{team.is_ready ? '✓' : '—'}</b></div>)}</div><div className="online-actions"><button className="primary-button" onClick={() => void action('start')} disabled={teams.some((team) => !team.occupied || !team.is_ready)}>Mulai countdown</button><button className="secondary-button" onClick={() => void action('end')}>Akhiri</button></div>{(actionError || online.error) && <p className="online-error" role="alert">{actionError || online.error}</p>}</div></div></section>}
  </main>
}
