import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import QRCode from 'qrcode'
import { AppHeader } from '../../ui/AppHeader'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { playApi, playLoginUrl, PlayApiError, type PlaySession } from '../../services/play-api'
import { liveApi, liveImageUrl, type LiveAction, type LiveChoice, type LiveMutation, type LivePack, type LivePuzzleChoice, type LiveResults, type LiveSnapshot } from '../../services/live-api'
import { LivePuzzleBoard } from './LivePuzzleBoard'
import { isLivePuzzleType, livePuzzleAnswerText } from './live-puzzle-answer'
import { QUESTION_LABELS } from '../arcade/content'
import { competitionApi } from '../../services/tournament-api'
import { canAccessStudio } from '../../auth/studio-access'
import { GameViewport } from '../shared/GameViewport'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { GameDialog } from '../shared/GameDialog'
import { usePhoneLayout } from '../shared/use-phone-layout'
import { useFitText } from '../arcade/use-fit-text'
import { useLiveRoom } from './use-live-room'
import { RacePlayer } from './RacePlayer'
import { RaceHostStage } from './RaceHostStage'
import { ArcadeAudioProvider } from '../arcade/ArcadeAudio'
import { ArcadeAudioPlayer } from '../arcade/ArcadeAudioPlayer'
import { LiveHostLobby, LiveStudentLobby } from './LiveRoomLobby'
import { ConnectionBadge, LiveDiagnosticsButton } from './LiveDiagnostics'
import { BattlePublicLobby } from './BattlePublicLobby'
import { BattleGuide } from './BattleGuide'
import { LiveArenaModePicker } from './LiveArenaModePicker'
import { LIVE_MODE_LABELS, type LiveArenaMode } from './game-definition'
import { roomJoinPath } from '../../services/room-links'
import { ClassroomRules, ClassroomStatus, ClassroomOutcome } from './ClassroomStatus'
import { LiveHero, LiveResultBanner, LiveRulebook } from './LiveVisuals'
import { gameAccessLabel, useGameVisibility } from '../game-visibility'
import '../arcade/audio-quiz.css'
import './live-arena.css'
import './live-puzzle.css'
import './live-lobbies.css'

function problemText(problem: unknown): string {
  if (problem instanceof PlayApiError && problem.details) return [...new Set(Object.values(problem.details).flat())].join(' ')
  return problem instanceof Error ? problem.message : 'Permintaan belum dapat diproses.'
}

export function LiveArenaPage({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const { catalog } = useGameVisibility()
  const tournamentAccess = catalog?.games['live-tournament']
  const params = new URLSearchParams(window.location.search)
  const battle = params.get('game') === 'battle'
  const [roomId, setRoomId] = useState(params.get('room') ?? '')
  const [session, setSession] = useState<PlaySession | null>()
  const [accountError, setAccountError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [tournamentAvailable, setTournamentAvailable] = useState(false)
  useEffect(() => { let alive = true; void competitionApi.capabilities().then(value => { if (alive) setTournamentAvailable(value.enabled) }).catch(() => {}); return () => { alive = false } }, [tournamentAccess?.available])
  useEffect(() => {
    let alive = true
    void playApi.session().then(value => { if (alive) { setSession(value); setAccountError('') } }).catch(problem => { if (alive) setAccountError(problemText(problem)) })
    return () => { alive = false }
  }, [attempt])
  const enter = (snapshot: LiveSnapshot) => {
    const url = new URL(window.location.href)
    for (const key of ['pin', 'pack', 'version', 'view']) url.searchParams.delete(key)
    url.searchParams.set('game', snapshot.mode.startsWith('battle-') && snapshot.mode !== 'battle-royale' ? 'battle' : 'live-arena'); url.searchParams.set('room', snapshot.id)
    const destination = url.pathname + url.search
    if (new URLSearchParams(window.location.search).get('room') === snapshot.id) {
      window.history.replaceState(window.history.state ?? {}, '', destination)
    } else {
      onNavigate(destination)
    }
    setRoomId(snapshot.id)
  }
  useEffect(() => {
    const syncRoom = () => setRoomId(new URLSearchParams(window.location.search).get('room') ?? '')
    window.addEventListener('popstate', syncRoom)
    return () => window.removeEventListener('popstate', syncRoom)
  }, [])
  if (session?.status === 'active' && roomId) return <ArcadeAudioProvider silent><LiveRoom key={roomId} id={roomId} onEnter={enter} /></ArcadeAudioProvider>
  return <div className="live-page arcade-scrollbar lobby-shell"><AppHeader current="games" backToGames /><main className="live-width">
    <LiveHero mode={battle ? 'battle' : 'live-arena'} label={battle ? 'Battle · 1 lawan 1' : 'Live Arena · Main bersama'} title={<>{battle ? 'Tantang teman.' : 'Belajar bersama.'}<br /><span className="live-hero-highlight">{battle ? 'Siap bersama.' : 'Jawab bersama.'}</span></>} description={battle ? 'Adu cepat dalam duel privat atau temukan lawan di Battle publik.' : 'Pilih permainan, siapkan materi, lalu ajak satu kelompok atau sekelas bermain.'} icon={battle ? 'bolt' : 'users'} />
    {battle && <BattleGuide />}
    {session === undefined ? <section className="live-panel"><p role={accountError ? 'alert' : 'status'}>{accountError || 'Menyiapkan akun…'}</p>{accountError && <button className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt(v => v + 1) }}>Coba hubungkan akun</button>}</section>
      : session === null ? <section className="live-panel arena-account"><div><h2>{battle ? 'Siap berduel?' : 'Main bersama kelas'}</h2><p>Masuk untuk {battle ? 'membuat tantangan atau mencari lawan' : 'membuat room permainan'}.</p></div><a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk ke akun</a><a className="ui-button" href="/join"><Icon name="scan" />Punya PIN? Gabung</a></section>
        : session.status !== 'active' ? <p role="alert">Akunmu belum aktif untuk bermain.</p> : <LiveSetup session={session} battle={battle} onEnter={enter} />}
    {!battle && catalog?.tournament_enabled && <section className="arena-tournament live-panel"><div><h2><Icon name="trophy" />Live Tournament</h2><p>Lomba kelas dengan bank soal dan peringkat individual.</p></div>{tournamentAccess?.available && tournamentAvailable ? <div className="live-actions"><a className="ui-button" href="/?game=live-tournament">Buka Tournament</a>{session && canAccessStudio(session) && <a className="ui-button" href="/?view=studio&game=question-bank">Kelola Bank Soal</a>}</div> : <p><Icon name="lock" /> {tournamentAccess?.available ? 'Belum tersedia' : gameAccessLabel(tournamentAccess)}</p>}</section>}
  </main></div>
}

const RACE_DURATIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]

function raceDurationLabel(minutes: number): string {
  if (minutes === 60) return '1 jam'
  return minutes === 15 ? '15 menit (bawaan)' : `${minutes} menit`
}

function LiveSetup({ session, battle, onEnter }: { session: PlaySession; battle: boolean; onEnter: (room: LiveSnapshot) => void }) {
  const known = new URLSearchParams(window.location.search).get('pack') ?? ''
  const [packs, setPacks] = useState<LivePack[]>([])
  const [selected, setSelected] = useState('')
  const [capacity, setCapacity] = useState(30)
  const [maxCapacity, setMaxCapacity] = useState(30)
  const canHost = canAccessStudio(session)
  const [mode, setMode] = useState<LiveArenaMode | null>(known && !battle ? 'live-quiz' : null)
  const [duel, setDuel] = useState<'private' | 'public' | null>(known && battle ? 'private' : null)
  const [settingsOpen, setSettingsOpen] = useState(Boolean(known))
  const packMode = battle ? duel === 'private' ? 'battle-private' : null : canHost ? mode : null
  const [raceSeconds, setRaceSeconds] = useState(900)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const createAttempt = useRef<{ signature: string; id: string } | null>(null)
  useEffect(() => {
    if (!packMode) return
    let alive = true
    void liveApi.packOptions(known, packMode).then(({ data: items, meta }) => {
      if (!alive) return
      const limit = meta?.max_capacity ?? 30
      setMaxCapacity(limit)
      setCapacity(current => Math.min(current, limit))
      setPacks(items); setSelected(known ? items.find(pack => pack.id === known)?.id ?? '' : items.find(pack => pack.compatible)?.id ?? '')
      setLoading(false); setError(known && !items.some(pack => pack.id === known) ? 'Paket dari tautan tidak tersedia untuk akunmu. Pilih paket yang kamu miliki atau paket publik.' : '')
    }).catch(problem => { if (alive) { setLoading(false); setError(problemText(problem)) } })
    return () => { alive = false }
  }, [known, attempt, packMode])
  const pack = packs.find(item => item.id === selected)
  const chooseDuel = (choice: 'private' | 'public') => {
    if (duel !== choice) { setError(''); setLoading(true); setDuel(choice) }
    if (choice === 'private') setSettingsOpen(true)
  }
  const chooseMode = (choice: LiveArenaMode) => {
    if (mode !== choice) { setError(''); setLoading(true); setMode(choice) }
    setSettingsOpen(true)
  }
  const submit = async () => {
    if (busy || loading || !pack?.compatible || !packMode || (!battle && (capacity < 1 || capacity > maxCapacity))) return
    setBusy(true); setError('')
    try {
      const signature = JSON.stringify([pack.id, pack.version, battle ? 2 : capacity, packMode, raceSeconds])
      if (createAttempt.current?.signature !== signature) createAttempt.current = { signature, id: crypto.randomUUID() }
      onEnter(await liveApi.create({ pack_id: pack.id, version: pack.version, capacity: battle ? 2 : capacity, mode: packMode, ...(packMode === 'arcade-race' ? { race_seconds: raceSeconds } : {}), command_id: createAttempt.current.id }))
    } catch (problem) { setError(problemText(problem)) }
    finally { setBusy(false) }
  }
  return <>
    {battle ? <section className="arena-picker" aria-labelledby="battle-picker-title">
      <div className="arena-lobby-heading"><h2 id="battle-picker-title">Pilih cara berduel</h2><a href="/join"><Icon name="scan" />Punya PIN? Gabung</a></div>
      <div className="battle-choice-grid" role="group" aria-label="Cara bermain Battle">
        <button className="battle-choice battle-choice-private" type="button" aria-pressed={duel === 'private'} aria-label="Tantang teman" disabled={busy} onClick={() => chooseDuel('private')}>
          <span className="battle-choice-symbol" aria-hidden="true"><Icon name="users" /></span>
          <span><strong>Tantang teman</strong><small>Buat duel privat dan bagikan PIN atau QR ke temanmu.</small></span>
          <Icon name={duel === 'private' ? 'check' : 'chevronRight'} />
        </button>
        <button className="battle-choice battle-choice-public" type="button" aria-pressed={duel === 'public'} aria-label="Cari lawan publik" disabled={busy} onClick={() => chooseDuel('public')}>
          <span className="battle-choice-symbol" aria-hidden="true"><Icon name="bolt" /></span>
          <span><strong>Cari lawan publik</strong><small>Cari lawan otomatis atau terima tantangan terbuka.</small></span>
          <Icon name={duel === 'public' ? 'check' : 'chevronRight'} />
        </button>
      </div>
    </section> : canHost ? <LiveArenaModePicker value={mode} disabled={busy} onChange={chooseMode} />
      : <section className="live-panel arena-account"><div><h2>Gabung ke arena kelas</h2><p>Gunakan PIN atau scan QR dari gurumu.</p></div><a className="ui-button ui-button-primary" href="/join"><Icon name="scan" />Gabung permainan</a></section>}
    {battle && duel === 'public' && <GameDialog title="Battle publik" onClose={() => setDuel(null)}>
      <div className="battle-public-dialog"><BattlePublicLobby onEnter={onEnter} /></div>
    </GameDialog>}
    {packMode && settingsOpen && <GameDialog title={packMode === 'battle-private' ? 'Siapkan duel privat' : 'Siapkan ' + LIVE_MODE_LABELS[packMode]} onClose={() => setSettingsOpen(false)}>
      <div className="live-panel arena-settings arena-settings-dialog">
        {loading ? <p role="status" className="live-loading-status"><Icon name="refresh" />Memuat paket soal…</p> : <form onSubmit={event => { event.preventDefault(); void submit() }}>
          <div className="live-field-group">
            <label htmlFor="live-pack">Paket soal</label>
            <select id="live-pack" value={selected} onChange={event => setSelected(event.target.value)} disabled={busy}><option value="">Pilih paket</option>{packs.map(item => <option key={item.id} value={item.id} disabled={!item.compatible}>{item.title} · {item.count} soal · {item.visibility}{item.is_locked ? ' · Dikunci (hanya Anda)' : ''}{!item.compatible ? ' · Belum kompatibel' : ''}</option>)}</select>
          </div>
          {!packs.length && !error && <p className="live-empty-pack-hint">Belum ada paket yang tersedia. Siapkan paket di <a href="/?view=studio&game=arcade">Studio Arcade</a>.</p>}
          {pack && !pack.compatible && <p role="alert" className="live-error">Paket ini memiliki tipe yang belum didukung: {pack.unsupported.join(', ')}. Semua soal harus kompatibel; tidak ada soal yang dilewati.</p>}
          {!battle && (
            <div className="live-field-row">
              <label htmlFor="live-capacity">Batas peserta</label>
              <div className="live-field-control">
                <input
                  id="live-capacity"
                  type="number"
                  min={1}
                  max={maxCapacity}
                  value={capacity}
                  disabled={busy}
                  onChange={event => setCapacity(Number(event.target.value))}
                  required
                />
                <span className="live-field-suffix">siswa</span>
                <span className="live-field-limit">maks. {maxCapacity}</span>
              </div>
            </div>
          )}
          {!battle && mode === 'arcade-race' && (
            <div className="live-field-row">
              <label htmlFor="race-duration">Batas akhir sesi</label>
              <div className="live-field-control">
                <select
                  id="race-duration"
                  value={raceSeconds}
                  disabled={busy}
                  onChange={event => setRaceSeconds(Number(event.target.value))}
                >
                  {RACE_DURATIONS.map(minutes => <option key={minutes} value={minutes * 60}>{raceDurationLabel(minutes)}</option>)}
                </select>
              </div>
            </div>
          )}
          <div className="live-form-actions">
            <button className="ui-button ui-button-primary live-create-btn" type="submit" disabled={busy || !pack?.compatible}>
              <Icon name={battle ? 'bolt' : 'rocket'} />
              {busy ? 'Menyiapkan…' : battle ? 'Buat Battle private' : 'Buat room private'}
            </button>
            <button className="ui-button live-reload-btn" type="button" disabled={busy} onClick={() => { setLoading(true); setAttempt(v => v + 1) }}>
              <Icon name="refresh" />
              Muat ulang paket
            </button>
          </div>
        </form>}
        {error && <p className="live-error" role="alert">{error}</p>}
      </div>
    </GameDialog>}
    {!battle && mode && <ClassroomRules mode={mode} />}
    {(battle || mode && mode !== 'boss-raid') && <LiveRulebook><p className="live-rules">{!battle && mode === 'arcade-race' ? 'Race: soal tuntas mendapat 100 + 10 poin tiap detik tersisa. Bonus waktu: Cari Kata +10 detik/kata, Memory +5 detik/pasangan, Matching +3 detik/pasangan. Saat timeout puzzle, nilai parsial = floor(100 × bagian tuntas/total); soal lain 0. Petunjuk lama mengurangi 50 poin. Tiga soal tuntas beruntun memberi satu charge (maksimal tiga), mengikuti versi sumber. Batas sesi tetap berlaku saat bonus, membaca, berpindah soal, atau terputus. Hasil dan ranking hanya untuk sesi ini.' : <>Benar: 1.000 poin + bonus kecepatan hingga 500. Salah atau waktu habis: 0. Satu jawaban per soal. Tanpa power-up; hasil sesi terpisah dari leaderboard Arcade. Tipe yang didukung: Pilihan Ganda, Benar–Salah, Tebak Gambar, Tebak Audio, Menjodohkan, Susun Kata, Melengkapi Kalimat, Pengelompokan, Urutkan, Hotspot/Label Diagram, Memory, dan Cari Kata. Puzzle dikirim sebagai satu jawaban utuh di akhir ronde; kunci dibuka saat pembahasan.{battle && ' Casual tanpa rating. Ronde otomatis: kedua pemain menjawab atau waktu habis, lalu pembahasan 3 detik. Skor sama berarti seri. Putus koneksi diberi 60 detik pemulihan; timer tetap berjalan, lalu forfeit. Jika keduanya pergi, pertandingan dibatalkan.'}</>}</p></LiveRulebook>}
  </>
}

const actionLabels: Record<LiveAction, string> = { start: 'Mulai Live Quiz', pause: 'Jeda ronde', resume: 'Lanjutkan ronde', lock: 'Kunci jawaban peserta', reveal: 'Buka pembahasan', next: 'Lanjut soal', end: 'Akhiri sesi', cancel: 'Batalkan room', ready: 'Saya siap', unready: 'Batal siap', surrender: 'Menyerah', leave: 'Tinggalkan lobby' }

function LiveRoom({ id, onEnter }: { id: string; onEnter: (room: LiveSnapshot) => void }) {
  const room = useLiveRoom(id)
  const { confirm } = useUi()
  const fullscreen = useGameFullscreen()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<LiveMutation | null>(null)
  const [needsRetry, setNeedsRetry] = useState(false)
  const [dialog, setDialog] = useState<'question' | 'participants' | null>(null)
  const [qr, setQr] = useState('')
  const [report, setReport] = useState<LiveResults | null>(null)
  const [reportAttempt, setReportAttempt] = useState(0)
  const [failedImageKey, setFailedImageKey] = useState('')
  const [now, setNow] = useState(Date.now())
  const snapshot = room.snapshot
  const battle = snapshot?.mode === 'battle-private' || snapshot?.mode === 'battle-public'
  const automatic = battle && snapshot?.lobby_kind === 'queue'
  const race = snapshot?.mode === 'arcade-race'
  const royale = snapshot?.mode === 'battle-royale'
  const boss = snapshot?.mode === 'boss-raid'
  const label = battle ? 'Battle' : race ? 'Arcade Race' : royale ? 'Battle Royale' : boss ? 'Boss Raid' : 'Live Quiz'
  const home = battle ? '/?game=battle' : '/?game=live-arena'
  const rematchCommand = useRef(crypto.randomUUID())
  const phone = usePhoneLayout()
  const inline = phone && snapshot?.role === 'participant'
  const fitPhone = inline
  const promptFit = useFitText(snapshot?.question?.prompt ?? '', { enabled: !inline || fitPhone, minimum: fitPhone ? 15 : 6 })
  const terminal = !!snapshot && ['finished', 'cancelled', 'expired'].includes(snapshot.status)
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(timer) }, [])
  const joinUrl = snapshot && !automatic ? window.location.origin + roomJoinPath(snapshot.pin) : ''
  useEffect(() => {
    let alive = true
    if (joinUrl) void QRCode.toDataURL(joinUrl, { width: 320, margin: 4 }).then(value => { if (alive) setQr(value) }).catch(() => { if (alive) setQr('') })
    return () => { alive = false }
  }, [joinUrl])
  useEffect(() => {
    if (snapshot?.status !== 'finished') return
    let alive = true
    void liveApi.results(id).then(value => { if (alive) setReport(value) }).catch(problem => { if (alive) setError(problemText(problem)) })
    return () => { alive = false }
  }, [id, snapshot?.status, reportAttempt])
  const perform = async (body: LiveMutation) => {
    if (busy || !room.connected) return
    setBusy(true); setError(''); pending.current = body
    try { room.accept(await liveApi.mutate(id, body)); pending.current = null; setNeedsRetry(false) }
    catch (problem) {
      setError(problemText(problem))
      if (problem instanceof PlayApiError && (problem.status === 0 || problem.status >= 500)) setNeedsRetry(true)
      else { pending.current = null; setNeedsRetry(false) }
      await room.refresh()
    } finally { setBusy(false) }
  }
  const control = async (action: LiveAction) => {
    if (!snapshot) return
    if (['end', 'cancel', 'surrender', 'leave'].includes(action) && !await confirm({ title: actionLabels[action] + '?', message: action === 'surrender' ? 'Lawan memenangkan pertandingan ini. Hasil yang sudah tercatat tetap tersimpan.' : 'Semua peserta mengikuti keputusan ini. Progres yang sudah diterima tetap tercatat.', confirmLabel: actionLabels[action], cancelLabel: 'Kembali', danger: true })) return
    await perform({ command_id: crypto.randomUUID(), sequence: snapshot.sequence, action })
  }
  const choose = (choice: LiveChoice) => { if (snapshot) void perform({ command_id: crypto.randomUUID(), round: snapshot.round, choice }) }
  const choosePuzzle = (choice: LivePuzzleChoice) => { if (snapshot) void perform({ command_id: crypto.randomUUID(), round: snapshot.round, choice }) }
  const rematch = async () => {
    if (busy) return
    setBusy(true); setError('')
    try { onEnter(await liveApi.rematch(id, rematchCommand.current)) } catch (problem) { setError(problemText(problem)) } finally { setBusy(false) }
  }
  const disabled = busy || needsRetry || !room.connected
  const message = <>{(error || room.error) && <p className="live-error" role="alert">{error || room.error}</p>}{!room.connected && <div className="live-actions"><button className="ui-button" onClick={() => { void room.refresh() }}>Hubungkan ulang</button><a className="ui-button" href={playLoginUrl()}>Masuk ke akun</a></div>}{needsRetry && <button className="ui-button" disabled={busy || !room.connected} onClick={() => { if (pending.current) void perform(pending.current) }}>Kirim ulang tindakan</button>}</>
  if (!snapshot) return <div className="live-page"><AppHeader current="games" /><main className="live-width"><LiveHero compact label="Live Arena" title="Menghubungkan sesi…" icon="game" />{message}<a className="live-home" href="/?game=live-arena">Kembali ke Live Arena</a></main></div>
  const host = snapshot.role === 'host'
  if (snapshot.status === 'lobby') {
    const mode = snapshot.mode
    if (mode === 'battle-private' || mode === 'battle-public') {
      const ready = snapshot.participants.find(person => person.is_me)?.ready === true
      return <BattleLobby snapshot={snapshot} qr={qr} joinUrl={joinUrl} ready={ready} disabled={disabled} message={message} onControl={control} />
    }
    return host
      ? <LiveHostLobby snapshot={snapshot} mode={mode} connected={room.connected} message={message} disabled={disabled}
        fullscreen={fullscreen} qr={qr} joinUrl={joinUrl} onStart={() => { void control('start') }} onCancel={() => { void control('cancel') }} />
      : <LiveStudentLobby snapshot={snapshot} mode={mode} connected={room.connected} message={message} />
  }
  const remaining = snapshot.status === 'paused' ? snapshot.remaining_ms ?? 0 : Math.max(0, (snapshot.deadline ?? room.serverNow(now)) - room.serverNow(now))
  const recap = <LiveRecap report={report} boss={boss} royale={royale} onRetry={() => setReportAttempt(value => value + 1)} />
  if (race && host) {
    return <RaceHostStage snapshot={snapshot} remaining={remaining} connected={room.connected} disabled={disabled}
      fullscreen={fullscreen} message={message} qr={qr} joinUrl={joinUrl} recap={recap}
      onEnd={() => { void control('end') }} />
  }
  const won = !!snapshot.me && snapshot.outcome?.winners.includes(snapshot.me.id) === true
  const outcomeLabel = snapshot.outcome?.winners.length === 2 ? 'Seri!' : won ? 'Kamu menang!' : 'Lawan menang'
  const outcomeReason = snapshot.outcome?.reason === 'disconnect' ? 'Batas pemulihan koneksi 60 detik terlewati.' : snapshot.outcome?.reason === 'surrender' ? 'Salah satu pemain menyerah.' : snapshot.outcome?.reason === 'both-disconnected' ? 'Kedua pemain terputus lebih dari 60 detik.' : snapshot.outcome?.reason === 'opponent-left' ? 'Salah satu pemain meninggalkan lobby.' : 'Skor dihitung dari jawaban dan waktu penerimaan server.'
  if (race && snapshot.role === 'participant' && snapshot.status === 'active' && snapshot.race?.phase !== 'finished') return <RacePlayer snapshot={snapshot} connected={room.connected} accept={room.accept} refresh={room.refresh} serverNow={room.serverNow} connectionMessage={message} />
  if (terminal || race && snapshot.status === 'active') return <div className="live-page arcade-scrollbar" data-mode={snapshot.mode}><AppHeader current="games" /><main className={`live-width${terminal ? ' live-results' : ''}`}>
    <LiveHero compact mode={battle ? 'battle' : 'live-arena'} label={label + ' · ' + (host ? 'Host' : battle ? 'Pemain' : 'Peserta')} title={snapshot.status === 'active' ? 'Putaranmu selesai' : snapshot.status === 'finished' ? 'Hasil ' + label : snapshot.status === 'expired' ? 'Sesi kedaluwarsa' : 'Sesi dibatalkan'} description={snapshot.title} icon={boss ? 'shield' : royale ? 'crown' : race ? 'rocket' : battle ? 'bolt' : 'users'} />{message}
    {race && snapshot.status === 'active' && <section className="live-panel"><h2>Ranking sementara</h2><p role="status">Skormu tersimpan. Ranking akhir muncul saat semua selesai atau batas sesi tercapai. Sisa sesi: {Math.max(0, Math.ceil(((snapshot.deadline ?? room.serverNow(now)) - room.serverNow(now)) / 1000))} detik.</p><RaceRanking snapshot={snapshot} /></section>}
    {snapshot.status === 'finished' && <><ClassroomOutcome snapshot={snapshot} />{battle && <LiveResultBanner title={outcomeLabel} description={outcomeReason}><p className="live-result-tag">Battle casual · Tanpa rating</p></LiveResultBanner>}{!battle && !royale && !boss && <LiveResultBanner title={race ? 'Race tuntas!' : 'Sesi tuntas!'} description={host ? 'Skor, progres, dan jawaban kelas tersimpan di sesi ini.' : 'Lihat poin dan jawabanmu pada rekap sesi.'} />}<section className="live-panel"><h2>{boss ? 'Kontribusi kelas' : 'Podium sesi'}</h2><RaceRanking snapshot={snapshot} /></section><section className="live-panel"><h2>{host ? 'Rekap kelas' : 'Rekap jawabanmu'}</h2>{recap}</section></>}
    {battle && terminal && snapshot.participants.length === 2 && <section className="live-panel"><p>{outcomeReason}</p><button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { void rematch() }}>Rematch</button><p>Pertandingan baru memakai paket dan aturan yang sama. Kedua pemain perlu siap kembali.</p></section>}
    {host && <LiveDiagnosticsButton roomId={snapshot.id} label="Diagnostik koneksi" />}
    <a className="live-home" href={home}>Kembali ke {battle ? 'Battle' : 'Live Arena'}</a>
  </main></div>
  const question = snapshot.question
  const imageKey = question?.imageUrl ? `${snapshot.id}:${snapshot.round}:${question.imageUrl}` : ''
  const imageFailed = imageKey !== '' && failedImageKey === imageKey
  const totalMs = question?.seconds ? question.seconds * 1000 : 30_000
  const timePercent = snapshot.status === 'countdown' || snapshot.status === 'paused' ? 100 : snapshot.deadline ? Math.min(100, Math.max(0, (remaining / totalMs) * 100)) : 0
  const urgentTimer = snapshot.status === 'active' && snapshot.round_phase === 'answering' && remaining > 0 && remaining <= 10_000
  const myParticipant = snapshot.participants.find(person => person.is_me)
  const revealed = snapshot.round_phase === 'revealed'
  const isTrueFalse = question?.type === 'true-false'
  const puzzleType = question && isLivePuzzleType(question.type) ? question.type : null
  const promptText = (question?.prompt?.trim() ? question.prompt : question?.title) ?? ''
  const longPrompt = promptText.length > 180
  const choices: { value: LiveChoice; label: string }[] = isTrueFalse ? [{ value: true, label: 'Benar' }, { value: false, label: 'Salah' }] : question?.options?.map((option, index) => ({ value: index ?? 0, label: option ?? '' })) ?? []
  const typeLabel = puzzleType ? QUESTION_LABELS[puzzleType] : isTrueFalse ? 'Benar / Salah' : question?.type === 'image-quiz' ? 'Tebak Gambar' : question?.type === 'audio-quiz' ? 'Tebak Audio' : 'Pilihan Ganda'
  const typeIcon = puzzleType === 'ordering' ? 'layers' : puzzleType === 'grouping' ? 'grid' : puzzleType === 'hotspot' ? 'image' : puzzleType ? 'spark' : isTrueFalse ? 'check' : question?.type === 'image-quiz' ? 'image' : question?.type === 'audio-quiz' ? 'volume' : 'grid'
  const showMascot = !inline && !question?.imageUrl && question?.type !== 'audio-quiz' && !longPrompt && !puzzleType && snapshot.status !== 'countdown'
  const puzzleAnswer = question?.answer && typeof question.answer === 'object' ? livePuzzleAnswerText(question.answer) : ''
  return <GameViewport className={`live-active${inline ? ' live-phone' : ''}${battle ? ' live-battle' : ''}${question?.imageUrl ? ' live-has-image' : ''}${question?.type === 'audio-quiz' ? ' live-has-audio' : ''}${isTrueFalse ? ' live-type-tf' : ''}${puzzleType ? ' live-type-' + puzzleType : ''}${longPrompt ? ' live-long-prompt' : ''}`} label={"Arena " + label}>
    <header className="live-active-header">
      <Brand variant="landscape" linked={false} />
      <span className="live-mode-tag">{label} · {host ? 'Host' : battle ? 'Pemain' : 'Peserta'}</span>
      <span className="live-round-pill">{snapshot.round + 1} / {snapshot.count}</span>
      {!host && myParticipant && <strong className="live-score-pill"><Icon name="trophy" />{myParticipant.score.toLocaleString('id-ID')}<span> poin</span></strong>}
      <button className="ui-button live-fullscreen" aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} aria-pressed={fullscreen.active} disabled={fullscreen.pending} onClick={() => { void fullscreen.toggle() }}><Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} /></button>
      {host && <LiveDiagnosticsButton roomId={snapshot.id} label="Diagnostik" />}
    </header>
    <div className="live-hud">
      <strong className={`live-timer${urgentTimer ? ' is-urgent' : ''}`} aria-label="Sisa waktu"><Icon name="clock" />{snapshot.status === 'paused' ? 'Jeda' : snapshot.deadline ? Math.ceil(remaining / 1000) + ' dtk' : 'Terkunci'}</strong>
      <div className="live-time-track" aria-hidden="true"><span style={{ width: `${timePercent}%` }} /></div>
      <button className="ui-button live-participants-pill" onClick={() => setDialog('participants')}><Icon name="users" />Peserta · {snapshot.answered_count}/{snapshot.participants.length}</button>
    </div>
    <ClassroomStatus snapshot={snapshot} />
    <main className={`live-stage${puzzleType ? ' live-stage-puzzle' : ''}${question?.type === 'audio-quiz' ? ' live-stage-audio' : ''}`}>
      {snapshot.status === 'countdown' ? <div className="live-countdown"><span className="live-countdown-badge">Bersiap untuk bermain</span><div className="live-countdown-ring"><h1>{Math.ceil(remaining / 1000)}</h1></div></div> : question && <>
        <section className="live-question">
          {question.imageUrl && puzzleType !== 'hotspot' && (imageFailed ? <p role="alert" className="live-error live-image-fallback">Gambar soal belum dapat dimuat.</p> : <div className="live-image-frame"><img key={imageKey} src={liveImageUrl(question.imageUrl)} alt={question.imageAlt ?? 'Gambar soal'} onError={() => setFailedImageKey(imageKey)} />{!inline && <button type="button" className="live-image-zoom-btn" aria-label="Perbesar gambar soal" onClick={() => setDialog('question')}><Icon name="search" /></button>}</div>)}
          <div className="live-question-panel">
            <div className="live-question-copy">
              <span className="live-q-badge"><Icon name={typeIcon} />{typeLabel}</span>
              <div ref={promptFit} className="live-prompt-fit" data-floor-copy={fitPhone ? promptText : undefined}><h1 data-fit-text>{!inline && longPrompt ? promptText.slice(0, 180) + '…' : promptText}</h1></div>
            </div>
            {showMascot && <img className="live-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" aria-hidden="true" width="256" height="256" />}
          </div>
          {question.type === 'audio-quiz' && <div className="live-audio-panel"><ArcadeAudioPlayer source={question.audioUrl ?? ''} /></div>}
          {!inline && (longPrompt || question.type === 'image-quiz' || Boolean(question.imageUrl) || choices.some(option => option.label.length > 80)) && <button className="ui-button live-read-btn" onClick={() => setDialog('question')}>Baca soal lengkap</button>}
        </section>
        {puzzleType ? <div className="live-puzzle" data-puzzle={puzzleType}>
          <LivePuzzleBoard snapshot={snapshot} question={question} disabled={host || disabled || remaining <= 0 && snapshot.status !== 'paused'} remaining={remaining} onAnswer={choosePuzzle} />
        </div> : <div className="live-options" role="group" aria-label="Pilihan jawaban" style={{ '--mc-count': choices.length, '--mc-rows': Math.ceil(choices.length / 2) } as CSSProperties}>{choices.map((option, index) => {
          const isSelected = snapshot.me?.choice === option.value && snapshot.me.answered === true
          const isCorrect = revealed && question.answer === option.value
          const isDimmed = (snapshot.me?.answered === true && !isSelected && !isCorrect) || (revealed && !isCorrect && !isSelected)
          return <LiveChoiceButton inline={inline} fitPhone={fitPhone} key={index} index={index} isTrueFalse={isTrueFalse} letter={isTrueFalse ? undefined : String.fromCharCode(65 + index)} label={option.label} selected={isSelected} correct={isCorrect} dimmed={isDimmed} disabled={host || disabled || remaining <= 0 && !revealed || snapshot.status !== 'active' || snapshot.round_phase !== 'answering' || snapshot.me?.answered === true} onChoose={() => choose(option.value)} />
        })}</div>}
      </>}
    </main>
    <footer className="live-controls">{message}{fullscreen.error && <p role="alert">{fullscreen.error}</p>}<p role="status">{snapshot.status === 'paused' ? 'Guru menjeda ronde. Jawaban belum dapat dikirim.' : revealed ? snapshot.me?.result ? boss ? snapshot.me.result.correct ? 'Benar! Kontribusimu tercatat untuk kelas.' : 'Belum tepat. Mari lanjut bersama.' : `${snapshot.me.result.correct ? 'Benar!' : 'Belum tepat.'} ${snapshot.me.result.practice ? `+${snapshot.me.result.practice_points} poin latihan` : snapshot.me.result.points > 0 ? `+${snapshot.me.result.points} poin` : '0 poin'}` : battle ? 'Pembahasan otomatis. Ronde berikutnya segera dimulai.' : 'Pembahasan dibuka oleh guru.' : snapshot.round_phase === 'locked' ? 'Jawaban terkunci. Menunggu pembahasan guru.' : snapshot.me?.answered ? battle ? 'Jawaban diterima. Menunggu lawan menjawab atau waktu habis.' : 'Jawaban diterima. Menunggu guru membuka pembahasan.' : host ? 'Pantau jumlah jawaban, lalu kunci saat semua siap.' : puzzleType ? 'Susun jawabanmu, lalu tekan kirim sebelum waktu habis. Satu jawaban per soal.' : 'Sekali menjawab, pilihanmu terkunci sampai pembahasan.'}</p>
      {battle && revealed && <p className="live-muted" role="status">{snapshot.round + 1 === snapshot.count ? 'Hasil Battle' : 'Soal berikutnya'} dalam {Math.ceil(remaining / 1000)} detik.</p>}
      {revealed && question?.explanation && <button className="ui-button" onClick={() => setDialog('question')}>Lihat pembahasan</button>}
      {battle && <button className="ui-button" disabled={disabled} onClick={() => { void control('surrender') }}>Menyerah</button>}
      {host && <div className="live-actions">{snapshot.status === 'paused' ? <button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { void control('resume') }}>Lanjutkan ronde</button> : snapshot.status === 'active' && <>{snapshot.round_phase === 'answering' && <><button className="ui-button" disabled={disabled} onClick={() => { void control('pause') }}>Jeda ronde</button><button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { void control('lock') }}>Kunci jawaban peserta</button></>}{snapshot.round_phase === 'locked' && <button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { void control('reveal') }}>Buka pembahasan</button>}{revealed && <button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { void control('next') }}>{snapshot.round + 1 === snapshot.count ? 'Lihat hasil sesi' : 'Lanjut soal'}</button>}</>}<button className="ui-button" disabled={disabled} onClick={() => { void control('end') }}>Akhiri sesi</button></div>}
    </footer>
    {dialog && <GameDialog title={dialog === 'participants' ? 'Peserta ' + label : 'Soal dan pembahasan'} onClose={() => setDialog(null)}>{dialog === 'participants' ? <ParticipantList snapshot={snapshot} /> : <><h2>{question?.prompt?.trim() ? question.prompt : question?.title}</h2>{question?.imageUrl && (imageFailed ? <p role="alert" className="live-error">Gambar soal belum dapat dimuat.</p> : <img key={imageKey} className="live-detail-image" src={liveImageUrl(question.imageUrl)} alt={question.imageAlt ?? 'Gambar soal'} onError={() => setFailedImageKey(imageKey)} />)}{question?.type === 'audio-quiz' && <ArcadeAudioPlayer source={question.audioUrl ?? ''} label="Audio pembahasan" />}{puzzleType ? <p>{puzzleType === 'scramble' ? `Kata acak: ${(question?.tokens ?? []).join(' ')}` : puzzleType === 'ordering' ? `Item acak: ${(question?.items ?? []).join(' • ')}` : puzzleType === 'fill' ? `Kalimat: ${(question?.sentence ?? '').replace(/\*([^*]+)\*/g, '[$1]')}` : puzzleType === 'matching' ? `Pasangan kiri: ${(question?.pairs ?? []).map(pair => pair.left).join(' • ')}; pasangan kanan: ${(snapshot.presentation?.matchingRight ?? []).map(right => right.text).join(' • ')}` : puzzleType === 'hotspot' ? `Label tersedia: ${(snapshot.presentation?.hotspotLabels ?? []).join(' • ')}` : puzzleType === 'memory' ? `Kartu: ${(snapshot.presentation?.memoryDeck ?? []).map(card => card.text).join(' • ')}` : puzzleType === 'word-search' ? `Kata dicari: ${(snapshot.presentation?.wordSearch?.words ?? []).join(' • ')}` : `Kelompok: ${(question?.groups ?? []).map(group => group.title).join(' • ')}; item: ${(snapshot.presentation?.groupItems ?? []).map(item => item.text).join(' • ')}`}</p> : <ol>{choices.map((option, index) => <li key={index}>{option.label}{revealed && question?.answer === option.value ? ' · Jawaban benar' : ''}</li>)}</ol>}{puzzleType && revealed && puzzleAnswer && <p className="live-puzzle-answer"><strong>Jawaban benar:</strong> {puzzleAnswer}</p>}{revealed && <p>{question?.explanation}</p>}</>}</GameDialog>}
  </GameViewport>
}

function BattleLobby({ snapshot, qr, joinUrl, ready, disabled, message, onControl }: {
  snapshot: LiveSnapshot
  qr: string
  joinUrl: string
  ready: boolean
  disabled: boolean
  message: ReactNode
  onControl: (action: LiveAction) => void
}) {
  const host = snapshot.role === 'host'
  const automatic = snapshot.lobby_kind === 'queue'
  const open = snapshot.lobby_kind === 'open'
  const privateRoom = !automatic && !open
  return <div className="live-page live-battle-lobby arcade-scrollbar" data-mode={snapshot.mode}>
    <AppHeader current="games" />
    <main className="live-width battle-lobby-main">
      <header className="battle-lobby-head">
        <div className="battle-lobby-heading">
          <p className="live-eyebrow"><Icon name="bolt" />Battle · {host ? 'Host' : 'Pemain'}</p>
          <h1>Lobby Battle</h1>
          <p className="battle-lobby-title">{snapshot.title}</p>
        </div>
        <div className="battle-lobby-head-actions">
          {host && <LiveDiagnosticsButton roomId={snapshot.id} label="Koneksi" />}
          <BattleGuide />
          <a className="ui-button" href="/?game=battle"><Icon name="arrowLeft" />Kembali</a>
        </div>
      </header>
      {message}
      <div className="battle-lobby-grid">
        <section className="live-panel battle-lobby-invite">
          <h2>{automatic ? 'Pencarian lawan' : open ? 'Tantangan publik' : 'PIN room'}</h2>
          {privateRoom ? <>
            <div className="battle-lobby-code">
              <div>
                <strong className="live-pin-display">{snapshot.pin}</strong>
                <p className="live-muted">Bagikan PIN atau QR ini.</p>
              </div>
              {qr && <img className="live-qr" src={qr} alt="QR untuk bergabung Battle" width={160} height={160} />}
            </div>
            <label htmlFor="live-join-link">Tautan peserta</label>
            <input id="live-join-link" readOnly value={joinUrl} onFocus={event => event.currentTarget.select()} />
            <p className="live-muted">Peserta baru hanya bisa masuk sebelum sesi dimulai.</p>
          </> : <div className="battle-lobby-search" role="status">
            <Icon name={automatic ? 'search' : 'users'} />
            <strong>{automatic ? snapshot.participants.length === 1 ? 'Mencari lawan…' : 'Lawan ditemukan. Bersiap…' : snapshot.participants.length === 1 ? 'Menunggu pemain menerima tantangan.' : 'Tantangan diterima. Kedua pemain perlu siap.'}</strong>
            <p className="live-muted">{automatic ? snapshot.participants.length === 1 ? 'Belum ada lawan yang cocok. Pemain lain perlu memilih paket dan tingkat yang sama, lalu menekan Cari lawan otomatis. Room ini dipasangkan oleh sistem tanpa PIN. Untuk main dengan teman lewat PIN, batalkan pencarian lalu buat Battle private.' : 'Lawan sudah bergabung. Room ini dipasangkan oleh sistem tanpa PIN; kedua pemain perlu siap untuk memulai.' : 'Tantangan publik tidak memakai PIN. Pemain lain dapat menerimanya dari daftar tantangan terbuka di Battle publik.'}</p>
          </div>}
          <LiveRulebook><p className="live-rules">Benar: 1.000 poin + bonus kecepatan hingga 500. Salah atau waktu habis: 0. Satu jawaban per soal. Tanpa power-up; hasil sesi terpisah dari leaderboard Arcade. Casual tanpa rating. Ronde otomatis: kedua pemain menjawab atau waktu habis, lalu pembahasan 3 detik. Skor sama berarti seri. Putus koneksi diberi 60 detik pemulihan; timer tetap berjalan, lalu forfeit. Jika keduanya pergi, pertandingan dibatalkan.</p></LiveRulebook>
        </section>
        <section className="live-panel battle-lobby-players">
          <h2>Peserta ({snapshot.participants.length}/{snapshot.capacity})</h2>
          <BattleDuelSlots snapshot={snapshot} />
          <div className="live-actions battle-lobby-actions">
            <button className="ui-button ui-button-primary" disabled={disabled} onClick={() => { onControl(ready ? 'unready' : 'ready') }}>{ready ? 'Batal siap' : 'Saya siap'}</button>
            {snapshot.creator && (snapshot.mode !== 'battle-public' || snapshot.participants.length === 1) && <button className="ui-button" disabled={disabled} onClick={() => { onControl('cancel') }}>Batalkan room</button>}
            {snapshot.participants.length === 2 && <button className="ui-button" disabled={disabled} onClick={() => { onControl('leave') }}>Tinggalkan lobby</button>}
            <p role="status">{ready ? 'Menunggu lawan siap…' : 'Kedua pemain harus siap untuk memulai.'}</p>
          </div>
        </section>
      </div>
    </main>
  </div>
}

function LiveChoiceButton({ inline, fitPhone, index, isTrueFalse, letter, label, selected, correct, dimmed, disabled, onChoose }: { inline: boolean; fitPhone: boolean; index: number; isTrueFalse: boolean; letter?: string; label: string; selected: boolean; correct: boolean; dimmed: boolean; disabled: boolean; onChoose: () => void }) {
  const fit = useFitText(label, { enabled: !inline || fitPhone, minimum: fitPhone ? 15 : 6 })
  const variant = isTrueFalse ? (index === 0 ? 'is-tf-true' : 'is-tf-false') : `is-opt-${index % 4}`
  const accessibleName = isTrueFalse ? (correct ? `${label} · Jawaban benar` : undefined) : `${letter}. ${label}${correct ? ' · Jawaban benar' : ''}`
  return <div ref={fit} className={`live-choice-slot${isTrueFalse ? ' is-tf' : ''}`}>
    <button className={`live-choice-card ${variant}${selected ? ' is-selected' : ''}${correct ? ' is-correct' : ''}${dimmed ? ' is-dimmed' : ''}`} aria-label={accessibleName} disabled={disabled} onClick={onChoose}>
      {isTrueFalse ? <span className="live-choice-icon" aria-hidden="true"><Icon name={index === 0 ? 'check' : 'close'} /></span> : <span className="live-choice-letter" aria-hidden="true">{letter}</span>}
      <span className="ap-tile-text live-choice-label" data-floor-copy={fitPhone ? label : undefined}><strong data-fit-text>{label}</strong></span>
      {correct && <small className="live-correct-pill"><Icon name="check" />Jawaban benar</small>}
    </button>
  </div>
}

function LiveRecap({ report, boss, royale, onRetry }: { report: LiveResults | null; boss: boolean; royale: boolean; onRetry: () => void }) {
  if (!report) return <><p role="status">Memuat rekap…</p><button className="ui-button" onClick={onRetry}>Muat ulang rekap</button></>
  return <div className="live-report">
    <table>
      <caption>Hasil jawaban per peserta</caption>
      <thead><tr><th>Nama</th><th>Benar</th><th>Dijawab</th><th>{boss ? 'Damage' : 'Skor'}</th>{royale && <><th>Nyawa</th><th>Latihan</th></>}</tr></thead>
      <tbody>{report.records.map((record, index) => <tr key={index}>
        <td>{record.name}</td><td>{record.correct}/{record.total}</td><td>{record.answered}/{record.total}</td><td>{boss ? record.contribution : record.score}</td>
        {royale && <><td>{record.lives}/3</td><td>{record.practice_score} poin</td></>}
      </tr>)}</tbody>
    </table>
    <details><summary>Detail hasil per ronde</summary>{report.records.map((record, index) => <section key={index}>
      <h3>{record.name}</h3>
      <ol>{record.rounds.map(round => <li key={round.round}>Soal {round.round}: {round.answered ? round.correct ? 'Benar' : 'Belum tepat' : 'Tidak menjawab'} · {boss ? round.correct ? '1 damage' : '0 damage' : round.points + ' poin'}</li>)}</ol>
    </section>)}</details>
  </div>
}

function BattleDuelSlots({ snapshot }: { snapshot: LiveSnapshot }) {
  const player = snapshot.participants.find(person => person.is_me)
  const rival = snapshot.participants.find(person => !person.is_me)
  return <div className="battle-duel-slots">
    <ol className="live-participants" aria-label="Daftar peserta">{[player, rival].map((person, index) => <li key={index} data-ready={person?.ready}>
      <span className="battle-slot-avatar" aria-hidden="true"><Icon name={person ? 'user' : 'users'} /></span>
      <strong>{person ? person.name : index ? 'Menunggu lawan' : 'Menunggu pemain'}{person?.is_me ? ' (Kamu)' : ''}</strong>
      <small>{person?.ready ? 'Siap' : person ? 'Belum siap' : 'Slot kosong'}</small>
      {person && <ConnectionBadge connection={person.connection} idleMs={person.idle_ms} />}
    </li>)}</ol>
    <span className="battle-versus" aria-hidden="true">VS</span>
  </div>
}

function ParticipantList({ snapshot }: { snapshot: LiveSnapshot }) {
  return <ul className="live-participants" aria-label="Daftar peserta">{snapshot.participants.map(person => <li key={person.id}><strong>{person.name}{person.is_me ? ' (Kamu)' : ''}{snapshot.mode === 'battle-royale' ? ` · ${person.lives}/3 nyawa${person.eliminated ? ' · Latihan' : ''}` : ''}</strong><span>{snapshot.status !== 'lobby' && snapshot.mode === 'arcade-race' ? `${person.completed ?? 0}/${snapshot.count} soal · ${person.finished ? 'Selesai' : 'Bermain'}` : snapshot.status === 'lobby' ? (snapshot.mode === 'battle-private' || snapshot.mode === 'battle-public') ? person.ready ? 'Siap' : 'Belum siap' : 'Siap bermain' : person.answered ? 'Sudah menjawab' : 'Belum menjawab'}</span>{snapshot.role === 'host' && <ConnectionBadge connection={person.connection} idleMs={person.idle_ms} />}</li>)}</ul>
}

function RaceRanking({ snapshot }: { snapshot: LiveSnapshot }) {
  return <ol className="live-podium">{snapshot.participants.map(person => <li key={person.id}><strong>{snapshot.mode === 'boss-raid' ? '' : '#' + person.rank + ' '}{person.name}{person.is_me ? ' (Kamu)' : ''}</strong><span>{snapshot.mode === 'boss-raid' ? `${person.contribution} damage` : `${person.score} poin`}{snapshot.mode === 'battle-royale' ? ` · ${person.lives}/3 nyawa${person.eliminated ? ' · Gugur' : ''}` : ''}{snapshot.mode === 'arcade-race' ? ` · ${person.completed ?? 0}/${snapshot.count} soal · ${person.finished ? 'Selesai' : 'Bermain'}` : ''}</span></li>)}</ol>
}
