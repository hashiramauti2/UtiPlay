import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { AppHeader } from '../../ui/AppHeader'
import { useUi } from '../../ui/UiContext'
import { playApi, playLoginUrl, PlayApiError, type PlaySession } from '../../services/play-api'
import { canAccessStudio } from '../../auth/studio-access'
import { connectLiveRealtime, liveRefreshInterval } from '../../services/live-realtime'
import { competitionApi, competitionCsvUrl, tournamentReportPath, competitionMedia, competitionError, type BankCycleStatus, type QuestionBankSummary, type TournamentCommand, type TournamentResults, type TournamentRoster, type TournamentSnapshot } from '../../services/tournament-api'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { JoinPage } from '../../landing/JoinPage'
import { roomJoinPath } from '../../services/room-links'
import './live-arena.css'
import './tournament.css'
import { TournamentSchedulePanel } from './TournamentSchedulePanel'
import { TournamentStage } from './TournamentStage'
import { validateScheduleFields, witaInputToIso } from './tournament-schedule'

export function TournamentPage({ onNavigate }: { onNavigate: (destination: string) => void }) {
  const params = new URLSearchParams(window.location.search)
  const [room, setRoom] = useState(params.get('room') ?? '')
  const [caps, setCaps] = useState<{ enabled: boolean; capacity: number; account_join?: boolean; presentation?: boolean; bank_cycles?: boolean; question_intro?: boolean; schedule?: boolean } | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const enter = useCallback((snapshot: TournamentSnapshot) => {
    const destination = '/?game=live-tournament&room=' + encodeURIComponent(snapshot.id)
    if (new URLSearchParams(window.location.search).get('room') === snapshot.id) {
      window.history.replaceState(window.history.state ?? {}, '', destination)
    } else {
      onNavigate(destination)
    }
    setRoom(snapshot.id)
  }, [onNavigate])
  useEffect(() => {
    const syncRoom = () => setRoom(new URLSearchParams(window.location.search).get('room') ?? '')
    window.addEventListener('popstate', syncRoom)
    return () => window.removeEventListener('popstate', syncRoom)
  }, [])
  useEffect(() => { let alive = true; void competitionApi.capabilities().then(value => { if (alive) { setCaps(value); setError('') } }).catch(problem => { if (alive) setError(competitionError(problem)) }); return () => { alive = false } }, [attempt])
  if (room) return <TournamentRoom id={room} projection={params.get('projection') === '1'} />
  if (!params.has('host')) return <JoinPage onNavigate={onNavigate} />
  return <div className="live-page arcade-scrollbar lobby-shell"><AppHeader current="games" backToGames /><main className="live-width tournament-lobby">
    {error && <p className="live-error" role="alert">{error} <button onClick={() => setAttempt(v => v + 1)}>Coba lagi</button></p>}
    {!caps && !error && <p role="status">Menyiapkan Tournament…</p>}
    {caps && !caps.enabled && <section className="live-panel"><h2>Tournament belum tersedia</h2><p>Hubungi pengelola untuk membuka layanan lomba. Game lain tetap dapat dimainkan.</p><a className="ui-button" href="/?game=live-arena">Kembali ke Live Arena</a></section>}
    {caps?.enabled && <TournamentHostSetup questionIntro={caps.question_intro === true} accountJoin={caps.account_join === true} presentation={caps.presentation === true} bankCycles={caps.bank_cycles === true} schedule={caps.schedule === true} capacity={caps.capacity} onEnter={enter} />}
  </main></div>
}

function downloadRoster(rows: TournamentRoster[]) {
  const escape = (value: string) => '"' + (/^\s*[=+@-]/u.test(value) ? "'" + value : value).replaceAll('"', '""') + '"'
  const data = '\uFEFF' + [['Nama', 'Kelas', 'Kode Peserta'], ...rows.map(row => [row.name, row.class_name, row.code])].map(row => row.map(escape).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'daftar-kode-peserta-tournament.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function TournamentHostSetup({ capacity, accountJoin, presentation, bankCycles, questionIntro, schedule, onEnter }: { questionIntro: boolean; capacity: number; accountJoin: boolean; presentation: boolean; bankCycles: boolean; schedule: boolean; onEnter: (value: TournamentSnapshot) => void }) {
  const { confirm } = useUi()
  const [session, setSession] = useState<PlaySession | null>()
  const [banks, setBanks] = useState<QuestionBankSummary[]>([]), [events, setEvents] = useState<{ id: string; title: string; pin: string; status: string }[]>([])
  const [selected, setSelected] = useState(new URLSearchParams(window.location.search).get('bank') ?? '')
  const requestedCount = Number(new URLSearchParams(window.location.search).get('per_round'))
  const [title, setTitle] = useState('Kuis live'), [perRound, setPerRound] = useState(Number.isInteger(requestedCount) && requestedCount >= 1 && requestedCount <= 50 ? requestedCount : 20), [reserve, setReserve] = useState(0), [roundLimit, setRoundLimit] = useState(bankCycles ? '1' : '')
  const [useBankCycle, setUseBankCycle] = useState(true)
  const [cycle, setCycle] = useState<(BankCycleStatus & { bankId: string }) | null>(null)
  const cycling = bankCycles && useBankCycle
  const [size, setSize] = useState(Math.min(54, capacity)), [identity, setIdentity] = useState<'guest' | 'roster' | 'account'>('guest'), [classLimit, setClassLimit] = useState(capacity)
  const [rosterText, setRosterText] = useState(''), [roster, setRoster] = useState<TournamentRoster[]>([])
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [attempt, setAttempt] = useState(0)
  const createAttempt = useRef<{ signature: string; id: string } | null>(null)
  const bank = banks.find(item => item.id === selected)
  const [readingSeconds, setReadingSeconds] = useState(0)
  const [displayMode, setDisplayMode] = useState<'projector' | 'devices'>('projector')
  const [speedScoring, setSpeedScoring] = useState(true)
  const [opensAt, setOpensAt] = useState(''), [startsAt, setStartsAt] = useState(''), [closesAt, setClosesAt] = useState('')
  const requiredLogin = bank?.published_requires_login ?? bank?.requires_login ?? false
  const identityMode = requiredLogin ? 'account' : identity

  const endLingeringEvent = async (eventId: string, eventTitle: string) => {
    if (!await confirm({
      title: 'Akhiri sesi ini sekarang?',
      message: `Sesi "${eventTitle}" akan ditutup dan statusnya diubah menjadi Selesai. Pemain yang masih terhubung akan dialihkan ke layar hasil akhir.`,
      confirmLabel: 'Akhiri Sesi',
      danger: true
    })) return
    setBusy(true); setError('')
    try {
      const snap = await competitionApi.snapshot(eventId)
      await competitionApi.command(eventId, {
        command_id: crypto.randomUUID(),
        sequence: snap.control_sequence,
        action: 'end',
        reason: 'Sesi ditutup panitia dari daftar permainan sebelumnya.'
      })
      const rooms = await competitionApi.events()
      setEvents(rooms)
    } catch (problem) {
      setError(competitionError(problem))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!bankCycles || !selected) return
    let alive = true
    void competitionApi.cycle(selected).then(value => { if (alive) setCycle({ ...value, bankId: selected }) }).catch(problem => { if (alive) setError(competitionError(problem)) })
    return () => { alive = false }
  }, [bankCycles, selected, attempt])
  useEffect(() => { let alive = true; void (async () => { try { const account = await playApi.session(); if (!alive) return; setSession(account); if (account && canAccessStudio(account)) { const [items, rooms] = await Promise.all([competitionApi.banks(), competitionApi.events()]); if (!alive) return; setBanks(items.filter(item => item.published_version !== null)); setEvents(rooms) } setError('') } catch (problem) { if (alive) setError(competitionError(problem)) } })(); return () => { alive = false } }, [attempt])
  const prepareRoster = () => {
    setError('')
    const rows = rosterText.split(/\r?\n/).filter(line => line.trim()).map(line => { const [name, className] = line.split(/\t|\|/).map(value => value.trim()); const random = Array.from(crypto.getRandomValues(new Uint8Array(6)), value => value.toString(16).padStart(2, '0')).join('').toUpperCase(); return { name, class_name: className ?? '', code: random } })
    if (!rows.length || rows.length > size || rows.some(row => row.name.length < 2 || row.name.length > 80 || !row.class_name || row.class_name.length > 40)) { setError('Isi satu peserta per baris: Nama lalu Tab atau | lalu Kelas. Jumlah tidak boleh melebihi kapasitas.'); return }
    const counts = new Map<string, number>(); for (const row of rows) counts.set(row.class_name.toLowerCase(), (counts.get(row.class_name.toLowerCase()) ?? 0) + 1)
    if ([...counts.values()].some(count => count > classLimit)) { setError('Jumlah perwakilan satu kelas melebihi batas. Periksa daftar.'); return }
    setRoster(rows); downloadRoster(rows)
  }
  const create = async () => {
    if (!bank || !presentation) return
    if (identityMode === 'roster' && !roster.length) { setError('Siapkan dan unduh kode peserta dahulu.'); return }
    const scheduleWindow = { opens_at: opensAt.trim() ? witaInputToIso(opensAt) : null, starts_at: startsAt.trim() ? witaInputToIso(startsAt) : null, closes_at: closesAt.trim() ? witaInputToIso(closesAt) : null }
    if ((opensAt.trim() && !scheduleWindow.opens_at) || (startsAt.trim() && !scheduleWindow.starts_at) || (closesAt.trim() && !scheduleWindow.closes_at)) { setError('Format waktu jadwal tidak dikenali.'); return }
    const scheduleProblem = validateScheduleFields(scheduleWindow)
    if (scheduleProblem) { setError(scheduleProblem); return }
    const body = { title: title === 'Kuis live' ? bank.title : title, bank_id: bank.id, version: bank.published_version!, capacity: size, questions_per_round: perRound, reserve_count: cycling ? 0 : reserve, round_limit: roundLimit ? Number(roundLimit) : null, identity_mode: identityMode, roster_limit: classLimit, roster: identityMode === 'roster' ? roster : [], presentation: { display_mode: displayMode, speed_scoring: speedScoring, ...(questionIntro && readingSeconds > 0 ? { reading_seconds: readingSeconds } : {}) }, ...(bankCycles ? { use_bank_cycle: cycling } : {}), ...(schedule ? scheduleWindow : {}) }
    const signature = JSON.stringify(body)
    if (!createAttempt.current || createAttempt.current.signature !== signature) createAttempt.current = { signature, id: crypto.randomUUID() }
    setBusy(true); setError('')
    try { onEnter(await competitionApi.create({ ...body, request_id: createAttempt.current.id })) }
    catch (problem) { setError(competitionError(problem)) }
    finally { setBusy(false) }
  }
  if (session === undefined) return <section className="live-panel"><p role={error ? 'alert' : 'status'}>{error || 'Menyiapkan akun panitia…'}</p>{error && <button className="ui-button" onClick={() => setAttempt(v => v + 1)}>Coba lagi</button>}</section>
  if (!session) return <section className="live-panel"><h2>Masuk sebagai panitia</h2><p>Guru memakai akun untuk mengelola lomba. Peserta dapat masuk tanpa akun.</p><a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk ke akun panitia</a></section>
  if (!canAccessStudio(session)) return <section className="live-panel"><p>Akun ini belum mempunyai akses untuk membuat Tournament.</p></section>
  if (!presentation) return <section className="live-panel"><h2>Panggung live sedang diperbarui</h2><p>Layanan perlu diperbarui sebelum membuat permainan dengan tampilan baru.</p></section>
  return <><section className="live-panel tor-simple-setup"><span className="ts-kicker">MULAI BERMAIN BERSAMA</span><h2>Mainkan live</h2><p>Pilih kuis, bagikan PIN, lalu pandu permainan dari satu layar.</p><form className="tor-form" onSubmit={e => { e.preventDefault(); void create() }}>
    <label htmlFor="tor-bank">Bank soal</label><select id="tor-bank" value={selected} onChange={e => setSelected(e.target.value)} required disabled={busy}><option value="">Pilih bank soal terbit</option>{banks.map(item => <option key={item.id} value={item.id}>{item.title} · {item.questions_count} soal</option>)}</select>
    {!banks.length && <a href="/?view=studio&game=question-bank">Buat atau impor bank soal terlebih dahulu →</a>}
    <label htmlFor="tor-count">Soal per babak</label><input id="tor-count" type="number" min={1} max={50} value={perRound} onChange={e => setPerRound(Number(e.target.value))} required disabled={busy} />
    {bankCycles && <fieldset className="tor-bank-cycle"><legend>Undian soal</legend><label><input type="checkbox" checked={useBankCycle} disabled={busy} onChange={e => setUseBankCycle(e.target.checked)} /> Lanjutkan siklus bank antar permainan</label>{cycling && <><p>Soal diacak tanpa pengulangan sampai habis. Permainan berikutnya otomatis memulai siklus baru.</p>{cycle?.bankId === selected ? <p role="status">Versi {cycle.version} · Siklus {cycle.number} · {cycle.total - cycle.remaining}/{cycle.total} soal sudah diundi · {cycle.remaining} tersisa{cycle.remaining === 0 ? ` · Berikutnya siklus ${cycle.number + 1}` : ''}</p> : selected && <p role="status">Memeriksa sisa soal…</p>}<small>Soal dihitung terpakai saat babaknya dimulai. Siklus memakai semua soal tanpa cadangan seri; versi terbit baru mempunyai siklus sendiri.</small></>}</fieldset>}
    <div className="tor-grid"><div><label htmlFor="tor-title">Nama permainan</label><input id="tor-title" value={title} onChange={e => setTitle(e.target.value)} minLength={3} maxLength={120} required disabled={busy} /></div><div><label htmlFor="tor-capacity">Batas pemain</label><input id="tor-capacity" type="number" min={1} max={capacity} value={size} onChange={e => { setSize(Number(e.target.value)); setRoster([]) }} required disabled={busy} /></div></div>
    {schedule && <fieldset className="tor-schedule-setup"><legend>Jadwal akses (opsional)</legend><p><small>Waktu diisi dalam WITA (UTC+8); server menyimpan UTC. Lobby dibuka otomatis pada jadwal buka, permainan tetap dimulai panitia setelah jadwal mulai, dan pendaftaran peserta baru ditutup pada jadwal tutup.</small></p><div className="tor-grid"><div><label htmlFor="tor-opens-at">Lobby dibuka (WITA)</label><input id="tor-opens-at" type="datetime-local" value={opensAt} onChange={e => setOpensAt(e.target.value)} disabled={busy} /></div><div><label htmlFor="tor-starts-at">Mulai lomba (WITA)</label><input id="tor-starts-at" type="datetime-local" value={startsAt} onChange={e => setStartsAt(e.target.value)} disabled={busy} /></div><div><label htmlFor="tor-closes-at">Pendaftaran baru ditutup (WITA)</label><input id="tor-closes-at" type="datetime-local" value={closesAt} onChange={e => setClosesAt(e.target.value)} disabled={busy} /></div></div></fieldset>}
    <fieldset className="tor-display-modes"><legend>Tampilan soal</legend><label className={displayMode === 'projector' ? 'is-active' : ''}><input type="radio" name="display-mode" value="projector" checked={displayMode === 'projector'} onChange={() => setDisplayMode('projector')} disabled={busy} /><span><strong>Pakai LCD / proyektor</strong><small>Soal di layar guru. HP siswa hanya tombol A–D.</small></span></label><label className={displayMode === 'devices' ? 'is-active' : ''}><input type="radio" name="display-mode" value="devices" checked={displayMode === 'devices'} onChange={() => setDisplayMode('devices')} disabled={busy} /><span><strong>Tanpa LCD</strong><small>Soal dan pilihan lengkap juga muncul di HP.</small></span></label></fieldset>
    <p>{requiredLogin ? 'Bank ini mewajibkan login Google / UtiClass sesuai pengaturan editor.' : identityMode === 'guest' ? 'Siswa masuk dengan PIN, nama, dan kelas. Tidak perlu login.' : 'Cara masuk mengikuti pengaturan lanjutan.'} Waktu mengikuti tiap soal di editor; jawaban ditutup saat waktu habis atau semua sudah menjawab.</p>
    <details className="tor-setup-advanced"><summary>Pengaturan lanjutan</summary><div className="tor-form">
      <label className="tor-checkbox-option"><input type="checkbox" checked={speedScoring} onChange={e => setSpeedScoring(e.target.checked)} disabled={busy} /> <span>⚡ <strong>Penilaian berbasis waktu (Kahoot style)</strong> — Siswa yang menjawab lebih cepat mendapatkan poin lebih tinggi (500–1000 poin).</span></label>
      {questionIntro && <div className="tor-reading-setting"><label htmlFor="tor-reading-seconds">Waktu membaca sebelum hitung mundur (opsional, detik)</label><input id="tor-reading-seconds" type="number" min={0} max={30} value={Number.isFinite(readingSeconds) ? readingSeconds : ''} onChange={e => setReadingSeconds(e.target.valueAsNumber)} disabled={busy} /><small>Biarkan 0 untuk langsung hitung mundur 3–2–1 di nomor 1 saja tanpa jeda baca.</small></div>}
      <label htmlFor="tor-identity">Cara peserta masuk</label><select id="tor-identity" value={identityMode} onChange={e => setIdentity(e.target.value as 'guest' | 'roster' | 'account')} disabled={busy || requiredLogin}><option value="guest">PIN, nama dan kelas — tanpa akun</option><option value="account" disabled={!accountJoin}>Akun Google / UtiClass + PIN</option><option value="roster">Kode peserta terdaftar</option></select><div className="tor-grid"><div><label htmlFor="tor-class-limit">Maksimal perwakilan / kelas</label><input id="tor-class-limit" type="number" min={1} max={capacity} value={classLimit} onChange={e => { setClassLimit(Number(e.target.value)); setRoster([]) }} required disabled={busy} /></div><div><label htmlFor="tor-reserve">Soal cadangan untuk seri</label><input id="tor-reserve" type="number" min={0} max={bank ? Math.min(100, bank.questions_count - 1) : 100} value={cycling ? 0 : reserve} onChange={e => setReserve(Number(e.target.value))} required disabled={busy || cycling} /></div><div><label htmlFor="tor-round-limit">Batas babak utama (opsional)</label><input id="tor-round-limit" type="number" min={1} max={500} value={roundLimit} placeholder="Kosong = semua soal utama" onChange={e => setRoundLimit(e.target.value)} disabled={busy} /></div></div>{identityMode === 'roster' && <><label htmlFor="tor-roster">Daftar nama dan kelas</label><textarea id="tor-roster" rows={6} placeholder={'Nadia | VII A\nFajar | VII A'} value={rosterText} onChange={e => { setRosterText(e.target.value); setRoster([]) }} disabled={busy} /><button type="button" className="ui-button" onClick={prepareRoster} disabled={busy}>Buat kode & unduh daftar peserta</button>{roster.length > 0 && <p>{roster.length} kode disiapkan. Bagikan kode kepada pemiliknya.</p>}</>}</div></details>
    {requiredLogin && !accountJoin && <p className="live-error" role="alert">Login peserta belum tersedia di layanan ini. Perbarui layanan sebelum memainkan bank wajib login.</p>}{error && <p className="live-error" role="alert">{error}</p>}<button className="ui-button ui-button-primary" disabled={busy || !bank || cycling && cycle?.bankId !== selected || requiredLogin && !accountJoin || identityMode === 'roster' && !roster.length}>{busy ? 'Membuat lobby…' : 'Buka lobby live →'}</button>
  </form></section><section className="live-panel tor-history-panel">
    <div className="tor-history-header">
      <div>
        <h2>Permainan sebelumnya</h2>
        <p>Kelola sesi yang sedang aktif atau lihat riwayat hasil permainan.</p>
      </div>
      {events.some(e => ['lobby', 'active', 'paused'].includes(e.status)) && (
        <span className="tor-active-indicator">
          <span className="ts-status-dot is-active" /> Ada sesi belum diakhiri
        </span>
      )}
    </div>
    {events.length ? (
      <div className="tor-event-cards">
        {events.map(event => {
          const isLingering = ['lobby', 'active', 'paused'].includes(event.status)
          return (
            <article key={event.id} className={'tor-event-card' + (isLingering ? ' is-lingering' : '')}>
              <div className="tor-event-info">
                <div className="tor-event-badges">
                  <span className={'tor-status-badge is-' + event.status}>
                    {event.status === 'paused' ? '⏸ Dijeda' : event.status === 'lobby' ? '👥 Di Lobby' : event.status === 'active' ? '▶ Berjalan' : '✓ Selesai'}
                  </span>
                  <strong className="tor-event-pin">{event.pin}</strong>
                </div>
                <h3 className="tor-event-title">{event.title}</h3>
              </div>
              <div className="tor-event-actions">
                {isLingering ? (
                  <>
                    <a className="ui-button ui-button-primary tor-btn-sm" href={'/?game=live-tournament&room=' + event.id}>
                      Buka Game ↗
                    </a>
                    <button
                      type="button"
                      className="ui-button ui-button-danger tor-btn-sm"
                      disabled={busy}
                      onClick={() => void endLingeringEvent(event.id, event.title)}
                      title="Akhiri sesi permainan ini agar tidak menggantung"
                    >
                      Akhiri Sesi ✕
                    </button>
                  </>
                ) : (
                  <>
                    <a className="ui-button tor-btn-sm" href={tournamentReportPath(event.id)}>
                      Laporan ↗
                    </a>
                    <a className="ui-button tor-btn-sm" href={'/?game=live-tournament&room=' + event.id}>
                      Buka
                    </a>
                  </>
                )}
              </div>
            </article>
          )
        })}
      </div>
    ) : (
      <p>Riwayat permainan tersimpan di bank soal setelah kamu mulai bermain.</p>
    )}
  </section></>
}

function useTournamentRoom(id: string, projection: boolean) {
  const [snapshot, setSnapshot] = useState<TournamentSnapshot | null>(null), [error, setError] = useState(''), [connected, setConnected] = useState(false)
  const current = useRef<TournamentSnapshot | null>(null), offset = useRef(0), refresh = useRef<() => Promise<void>>(async () => {})
  const accept = useCallback((value: TournamentSnapshot) => { if (current.current && value.sequence < current.current.sequence) return; current.current = value; offset.current = Date.now() - value.server_now; setSnapshot(value); setConnected(true); setError('') }, [])
  useEffect(() => {
    let alive = true, running = false, queued = false, failures = 0, realtime = false; let timer: ReturnType<typeof setTimeout> | undefined
    let pushTimer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      if (!alive) return
      if (running) { queued = true; return }
      running = true; clearTimeout(timer); let retry = true
      try { const value = await competitionApi.snapshot(id, projection); if (alive) accept(value); failures = 0 }
      catch (problem) { if (alive) { setConnected(false); setError(competitionError(problem)) }; failures++; if (problem instanceof PlayApiError && [401,403,404].includes(problem.status)) retry = false }
      finally {
        running = false
        if (alive && retry) {
          const isController = projection || current.current?.role === 'host'
          const interval = queued && !failures ? 100 : liveRefreshInterval(realtime, isController, document.hidden || current.current?.status === 'finished', current.current?.status === 'lobby', failures)
          queued = false
          timer = setTimeout(() => { void poll() }, interval)
        }
      }
    }
    const stopRealtime = connectLiveRealtime(() => competitionApi.realtime(id, projection), sequence => {
      if (sequence <= (current.current?.sequence ?? -1)) return
      clearTimeout(pushTimer)
      pushTimer = setTimeout(() => { void poll() }, 150 + Math.random() * 200)
    }, active => { if (realtime === active) return; realtime = active; void poll() })
    refresh.current = poll; const resume = () => { if (!document.hidden) void poll() }; const offline = () => { setConnected(false); setError('Koneksi internet terputus. Sambungkan kembali sebelum menjawab.') }; void poll(); window.addEventListener('online', resume); window.addEventListener('offline', offline); document.addEventListener('visibilitychange', resume)
    return () => { alive = false; clearTimeout(timer); clearTimeout(pushTimer); stopRealtime(); window.removeEventListener('online', resume); window.removeEventListener('offline', offline); document.removeEventListener('visibilitychange', resume) }
  }, [id, projection, accept])
  useEffect(() => {
    if (snapshot?.deadline == null) return
    const delay = Math.max(50, snapshot.deadline - (Date.now() - offset.current) + 75 + Math.random() * 250)
    const timer = setTimeout(() => { void refresh.current() }, delay)
    return () => clearTimeout(timer)
  }, [snapshot?.deadline, snapshot?.status, snapshot?.phase])
  return { snapshot, accept, error, connected, offset, refresh: () => refresh.current() }
}

function TournamentRoom({ id, projection }: { id: string; projection: boolean }) {
  const room = useTournamentRoom(id, projection)
  const snapshot = room.snapshot
  const [now, setNow] = useState(Date.now()), [busy, setBusy] = useState(false), [problem, setProblem] = useState(''), [reason, setReason] = useState(''), [qr, setQr] = useState('')
  const [results, setResults] = useState<TournamentResults | null>(null), [selectedQuestion, setSelectedQuestion] = useState(''), [newKey, setNewKey] = useState(0)
  const [tieIds, setTieIds] = useState<string[]>([])
  const answerAttempt = useRef<{ key: string; id: string } | null>(null), commandAttempt = useRef<{ signature: string; body: TournamentCommand } | null>(null)
  const { confirm } = useUi()
  const fullscreen = useGameFullscreen()
  const joinUrl = snapshot ? window.location.origin + roomJoinPath(snapshot.pin) : ''
  const host = snapshot?.role === 'host'
  useEffect(() => { const interval = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(interval) }, [])
  useEffect(() => { let alive = true; if (joinUrl) void QRCode.toDataURL(joinUrl, { margin: 2, width: 240 }).then(value => { if (alive) setQr(value) }).catch(() => {}); return () => { alive = false } }, [joinUrl])
  useEffect(() => { let alive = true; if (['finished', 'expired'].includes(snapshot?.status ?? '') && !projection) void competitionApi.results(id).then(value => { if (alive) setResults(value) }).catch(error => { if (alive) setProblem(competitionError(error)) }); return () => { alive = false } }, [id, projection, snapshot?.status, snapshot?.result_revision])
  const execute = async (action: string, extra: Partial<TournamentCommand> = {}) => {
    if (!snapshot || busy) return
    if (['end', 'finalize', 'void_question', 'correct_key', 'revoke', 'amend'].includes(action) && !await confirm({ title: action === 'finalize' ? 'Sahkan hasil lomba?' : 'Konfirmasi tindakan panitia', message: action === 'finalize' ? 'Pastikan laporan dan sanggah sudah diperiksa. Hasil akan diberi status Final.' : 'Tindakan ini dicatat pada riwayat acara. Periksa peserta, soal, dan alasan sebelum melanjutkan.', confirmLabel: 'Lanjutkan', danger: action !== 'finalize' })) return
    const signature = JSON.stringify([action, extra])
    if (!commandAttempt.current || commandAttempt.current.signature !== signature) commandAttempt.current = { signature, body: { command_id: crypto.randomUUID(), sequence: snapshot.control_sequence, action, ...extra } }
    setBusy(true); setProblem('')
    try { room.accept(await competitionApi.command(id, commandAttempt.current.body)); commandAttempt.current = null; return true }
    catch (error) { setProblem(competitionError(error)); if (!(error instanceof PlayApiError) || error.status !== 0) commandAttempt.current = null; await room.refresh(); return false }
    finally { setBusy(false) }
  }
  const answer = async (choice: number) => {
    if (!snapshot || busy) return
    const key = `${snapshot.round}/${snapshot.index}/${choice}`
    if (answerAttempt.current?.key !== key) answerAttempt.current = { key, id: crypto.randomUUID() }
    setBusy(true); setProblem('')
    try { room.accept(await competitionApi.answer(id, { command_id: answerAttempt.current.id, round: snapshot.round, index: snapshot.index, choice })) }
    catch (error) { setProblem(competitionError(error)); await room.refresh() }
    finally { setBusy(false) }
  }
  if (!snapshot) return <div className="live-page"><AppHeader current="games" backToGames /><main className="live-width"><section className="live-panel"><h1>Live Tournament</h1><p role={room.error ? 'alert' : 'status'}>{room.error || 'Menghubungkan ke lomba…'}</p><button className="ui-button" onClick={() => { void room.refresh() }}>Coba hubungkan kembali</button><a className="ui-button" href="/?game=live-tournament">Masuk dengan PIN</a></section></main></div>
  const remaining = snapshot.remaining_ms !== null && snapshot.status === 'paused' ? snapshot.remaining_ms : snapshot.deadline === null ? 0 : Math.max(0, snapshot.deadline - (now - room.offset.current))
  const mayAnswer = room.connected && snapshot.role === 'participant' && snapshot.status === 'active' && snapshot.phase === 'answering' && remaining > 0 && !snapshot.me?.answered && snapshot.me?.can_answer
  const chosenQuestion = results?.questions.find(q => q.id === selectedQuestion)
  const allReady = snapshot.joined_count === snapshot.ready_count && snapshot.expected_count === snapshot.joined_count
  const playing = snapshot.role === 'participant' && ['active', 'paused'].includes(snapshot.status) && snapshot.phase !== 'between-rounds'
  if (snapshot.presentation && !new URLSearchParams(window.location.search).has('manage')) {
    return (
      <TournamentStage
        snapshot={snapshot}
        results={results}
        remaining={remaining}
        busy={busy}
        connected={room.connected}
        error={problem || room.error}
        qr={qr}
        fullscreen={fullscreen}
        execute={execute}
        answer={answer}
        refresh={room.refresh}
        onReady={async (ready: boolean) => {
          setBusy(true)
          try {
            room.accept(await competitionApi.ready(id, ready))
          } catch (error) {
            setProblem(competitionError(error))
          } finally {
            setBusy(false)
          }
        }}
      />
    )
  }
  return <div className={'live-page arcade-scrollbar tor-room' + (projection ? ' tor-projection' : '') + (playing ? ' tor-playing' : '')}>
    {!projection && !playing && <AppHeader current="games" backToGames />}
    <main className="live-width"><header className="tor-room-header"><div><span className="tor-eyebrow">UtiPlay · Live Tournament</span><h1>{snapshot.title}</h1><p>Babak {snapshot.round || '—'}{snapshot.kind === 'tie' ? ' · Pemecah seri' : ''} · {snapshot.count ? `Soal ${snapshot.index + 1}/${snapshot.count}` : 'Persiapan'} · {snapshot.joined_count} peserta</p></div><button className="ui-button" onClick={() => { void fullscreen.toggle() }}>{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</button></header>
    {(!room.connected || room.error) && <p className="live-error" role="alert">{room.error || 'Menyambungkan kembali…'} Jawaban resmi hanya yang diterima server. <button onClick={() => { void room.refresh() }}>Coba lagi</button></p>}{problem && <p className="live-error" role="alert">{problem}</p>}
    {snapshot.status === 'lobby' && <section className="live-panel tor-lobby-panel"><div><h2>Lobby Tournament</h2><p>PIN lomba</p><strong className="tor-pin">{snapshot.pin}</strong><p>{snapshot.ready_count}/{snapshot.joined_count} peserta menyatakan siap.</p>{host && <><p>{snapshot.identity_mode === 'roster' ? 'Bagikan tautan atau QR, lalu kode pribadi kepada masing-masing peserta.' : 'Bagikan satu PIN, tautan, atau QR kepada seluruh siswa.'}</p><a href={joinUrl}>{joinUrl}</a><p>{snapshot.remaining_questions} soal utama · {snapshot.reserve_count} cadangan · {snapshot.questions_per_round} soal/babak</p></>}{snapshot.me && <><h3>{snapshot.me.name} · {snapshot.me.class_name}</h3><p>Periksa nama dan kelas. Pastikan perangkat siap sebelum guru memulai.</p><button className="ui-button ui-button-primary" disabled={busy} onClick={() => { setBusy(true); void competitionApi.ready(id, !snapshot.me!.ready).then(room.accept).catch(error => setProblem(competitionError(error))).finally(() => setBusy(false)) }}>{snapshot.me.ready ? 'Batalkan kesiapan' : 'Saya siap'}</button></>}</div>{host && qr && <img className="tor-qr" src={qr} alt="QR untuk bergabung Tournament" width={240} height={240} />}</section>}
    {snapshot.status === 'lobby' && <section className="live-panel tor-schedule-panel"><TournamentSchedulePanel schedule={snapshot.schedule} canEdit={host && snapshot.can_edit_schedule === true} busy={busy} onSave={input => execute('schedule', input)} /></section>}
    {snapshot.status === 'lobby' && (host || projection) && <section className="live-panel tor-lobby-roster"><h2>Peserta di lobby</h2><p role="status">{snapshot.joined_count}/{snapshot.capacity} masuk · {snapshot.ready_count} siap</p><div className="tor-player-grid">{snapshot.participants.filter(p => p.joined && !p.revoked).map(p => <article key={p.id} className={p.ready ? 'is-ready' : ''}><span>{p.name.trim().slice(0, 1).toUpperCase()}</span><div><strong>{p.name}</strong><small>{p.class_name}</small></div><small>{!p.connected ? 'Menyambung…' : p.ready ? 'Siap' : 'Menunggu siap'}</small></article>)}</div>{!snapshot.joined_count && <p>Bagikan PIN. Nama siswa akan muncul di sini saat bergabung.</p>}</section>}
    {snapshot.status === 'paused' && <section className="live-panel"><h2>Lomba dijeda panitia</h2><p>Jawaban sementara dikunci. Tunggu panitia melanjutkan.</p></section>}
    {snapshot.phase === 'countdown' && !snapshot.question && snapshot.status === 'active' && <section className="live-panel tor-countdown" aria-live="polite"><h2>Bersiap menjawab</h2><strong>{Math.max(1, Math.ceil(remaining / 1000))}</strong><p>Soal berikutnya dibuka bersama.</p></section>}
    {snapshot.question && <section className="live-panel tor-question"><div className="tor-question-meta"><span>{snapshot.question.topic}</span><strong role="timer" aria-label="Sisa waktu">{snapshot.phase === 'locked' ? 'Jawaban dikunci' : snapshot.status === 'paused' ? 'Dijeda' : `${Math.ceil(remaining / 1000)} detik`}</strong></div><h2>{snapshot.question.prompt}</h2>{snapshot.question.image_url && <a className="tor-picture-link" href={competitionMedia(snapshot.question.image_url)} target="_blank" rel="noreferrer" aria-label="Perbesar gambar pertanyaan"><img src={competitionMedia(snapshot.question.image_url)} alt={snapshot.question.image_alt || 'Ilustrasi pertanyaan'} /></a>}
      <div className="tor-choices" role="group" aria-label="Pilihan jawaban">{snapshot.question.options.map((option, index) => <button className={'tor-choice tor-choice-' + index + (snapshot.me?.choice === index ? ' is-selected' : '')} key={index} disabled={!mayAnswer || busy || !room.connected} aria-pressed={snapshot.me?.choice === index} onClick={() => { void answer(index) }}><span>{'ABCD'[index]}</span><strong>{option}</strong></button>)}</div>
      {!host && !projection && <p className="tor-answer-status" role="status">{busy ? 'Mengirim jawaban…' : snapshot.me?.answered ? `Jawaban ${'ABCD'[snapshot.me.choice!]} diterima. Tunggu soal berikutnya.` : snapshot.me && !snapshot.me.can_answer ? 'Babak ini untuk peserta pemecah seri. Tunggu hasilnya.' : snapshot.phase === 'locked' || remaining === 0 ? 'Waktu menjawab sudah ditutup. Tunggu panitia.' : 'Pilih satu jawaban. Jawaban yang diterima tidak dapat diganti.'}</p>}
      {(host || projection) && <p>{snapshot.answered_count} peserta sudah menjawab. Kunci dibuka pada laporan akhir.</p>}
    </section>}
    {snapshot.phase === 'between-rounds' && <section className="live-panel"><h2>Babak {snapshot.round} selesai</h2><p>Istirahat sejenak. Babak berikutnya memakai soal yang belum terpakai.</p><p>{snapshot.remaining_questions} soal utama tersisa.</p></section>}
    {['finished','expired'].includes(snapshot.status) && <section className="live-panel"><h2>{snapshot.result_state === 'final' ? 'Hasil lomba final' : 'Hasil sementara'}</h2><p>{snapshot.status === 'expired' ? 'Sesi telah kedaluwarsa.' : 'Pertandingan selesai.'} {snapshot.result_state === 'provisional' ? 'Panitia memeriksa hasil dan sanggah sebelum mengesahkan juara.' : 'Hasil telah disahkan panitia.'} · Revisi {snapshot.result_revision}</p>{results?.records.find(record => record.id === snapshot.me?.id) && <p>Skor utamamu: <strong>{results.records.find(record => record.id === snapshot.me?.id)!.score}</strong></p>}</section>}
    {snapshot.ranking.length > 0 && <section className="live-panel"><h2>Peringkat {snapshot.phase === 'between-rounds' ? 'sementara' : 'lomba'}</h2><div className="tor-table-wrap"><table className="tor-table"><thead><tr><th>Peringkat</th><th>Peserta</th><th>Kelas</th><th>Skor</th><th>Seri</th>{host && snapshot.status === 'finished' && snapshot.result_state === 'provisional' && <th>Pilih seri</th>}</tr></thead><tbody>{snapshot.ranking.map(row => <tr key={row.id} className={row.id === snapshot.me?.id ? 'is-me' : ''}><td>{row.rank}</td><td>{row.name}</td><td>{row.class_name}</td><td>{row.score}</td><td>{row.tie_score}</td>{host && snapshot.status === 'finished' && snapshot.result_state === 'provisional' && <td><input type="checkbox" aria-label={'Pilih seri ' + row.name} checked={tieIds.includes(row.id)} onChange={e => setTieIds(current => e.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} /></td>}</tr>)}</tbody></table></div></section>}
    {host && <section className="live-panel tor-host-controls"><h2>Kontrol panitia</h2><a className="ui-button" href={`/?game=live-tournament&room=${id}&projection=1`} target="_blank" rel="noreferrer">Buka layar proyektor</a>
      <div className="tor-form"><label htmlFor="tor-reason">Alasan / catatan panitia</label><textarea id="tor-reason" rows={2} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Wajib untuk mulai saat peserta belum lengkap, koreksi, pembatalan, atau amandemen." /></div>
      <div className="am-actions">
      {snapshot.status === 'lobby' && <button className="ui-button ui-button-primary" disabled={busy || snapshot.joined_count === 0 || !allReady && reason.trim().length < 3} onClick={() => { void execute('start', allReady ? {} : { confirm_unready: true, reason }) }}>Mulai Tournament</button>}
      {snapshot.status === 'active' && ['reading','answering','countdown','locked'].includes(snapshot.phase) && <button className="ui-button" disabled={busy} onClick={() => { void execute('pause') }}>Jeda bersama</button>}
      {snapshot.status === 'paused' && <button className="ui-button ui-button-primary" disabled={busy} onClick={() => { void execute('resume') }}>Lanjutkan lomba</button>}
      {snapshot.status === 'active' && snapshot.phase === 'answering' && <button className="ui-button" disabled={busy} onClick={() => { void execute('lock') }}>Kunci jawaban</button>}
      {snapshot.status === 'active' && snapshot.phase === 'locked' && <button className="ui-button ui-button-primary" disabled={busy} onClick={() => { void execute('next') }}>{snapshot.index + 1 === snapshot.count ? 'Selesaikan babak' : 'Soal berikutnya'}</button>}
      {snapshot.status === 'active' && snapshot.phase === 'between-rounds' && <button className="ui-button ui-button-primary" disabled={busy} onClick={() => { void execute('draw') }}>Undi dan mulai babak berikutnya</button>}
      {['lobby','active','paused'].includes(snapshot.status) && <button className="ui-button" disabled={busy} onClick={() => { void execute('end') }}>Akhiri pertandingan</button>}
      {snapshot.question && <button className="ui-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('void_question', { question_id: snapshot.question!.id, reason }) }}>Batalkan soal untuk semua</button>}
      {snapshot.status === 'finished' && <><a className="ui-button" href={tournamentReportPath(id)}>Buka laporan & Excel</a><a className="ui-button" href={competitionCsvUrl(id)} download>Unduh hasil CSV</a>{snapshot.result_state === 'provisional' ? <><button className="ui-button" disabled={busy || tieIds.length < 2 || snapshot.reserve_count === 0} onClick={() => { void execute('tie_break', { participants: tieIds, count: 1 }); setTieIds([]) }}>Mulai 1 soal pemecah seri</button><button className="ui-button ui-button-primary" disabled={busy} onClick={() => { void execute('finalize') }}>Sahkan hasil final</button></> : <button className="ui-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('amend', { reason }) }}>Buka amandemen hasil</button>}</>}
      </div>
      {snapshot.status === 'lobby' && !allReady && <p>Periksa kesiapan dan kehadiran. Mulai sebelum semuanya siap membutuhkan alasan panitia.</p>}
      {results && snapshot.status === 'finished' && snapshot.result_state === 'provisional' && <details className="tor-review"><summary>Periksa / koreksi soal dan kunci</summary><div className="tor-form"><label htmlFor="tor-review-question">Soal yang sudah ditampilkan</label><select id="tor-review-question" value={selectedQuestion} onChange={e => { setSelectedQuestion(e.target.value); const q = results.questions.find(q => q.id === e.target.value); setNewKey(q?.correction?.answer ?? q?.answer ?? 0) }}><option value="">Pilih soal</option>{results.questions.map((q, i) => <option key={q.id} value={q.id}>{i + 1}. {q.prompt.slice(0, 90)}</option>)}</select>{chosenQuestion && <><p>{chosenQuestion.prompt}</p><label htmlFor="tor-new-key">Kunci hasil pemeriksaan</label><select id="tor-new-key" value={newKey} onChange={e => setNewKey(Number(e.target.value))}>{chosenQuestion.options.map((value, i) => <option key={i} value={i}>{'ABCD'[i]}. {value}</option>)}</select><div className="am-actions"><button className="ui-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('correct_key', { question_id: chosenQuestion.id, answer: newKey, reason }) }}>Koreksi dan hitung ulang semua</button><button className="ui-button" disabled={busy || reason.trim().length < 3} onClick={() => { void execute('void_question', { question_id: chosenQuestion.id, reason }) }}>Batalkan soal dari penilaian</button></div></>}</div></details>}
    </section>}
    {host && <section className="live-panel"><h2>Peserta ({snapshot.joined_count}/{snapshot.capacity})</h2><p>{snapshot.expected_count} terdaftar · {snapshot.ready_count} siap. Status koneksi merupakan indikasi terakhir, bukan bukti kecurangan.</p><div className="tor-table-wrap"><table className="tor-table"><thead><tr><th>Nama</th><th>Kelas</th><th>Status</th><th>Panitia</th></tr></thead><tbody>{snapshot.participants.map(p => <tr key={p.id}><td>{p.name}</td><td>{p.class_name}</td><td>{p.revoked ? 'Akses dicabut' : !p.joined ? 'Belum masuk' : p.ready ? 'Siap' : 'Belum siap'}{p.joined && !p.revoked && !p.connected ? ' · koneksi perlu diperiksa' : ''}</td><td><div className="am-actions">{!p.revoked && snapshot.result_state !== 'final' && <button className="ui-button" disabled={busy} onClick={() => { void execute('revoke', { participant_id: p.id }) }}>Cabut akses</button>}{snapshot.identity_mode === 'roster' && snapshot.result_state !== 'final' && <RecoverParticipant name={p.name} busy={busy} onRecover={code => execute('recover', { participant_id: p.id, code, reason: 'Pemulihan perangkat oleh panitia' })} />}</div></td></tr>)}</tbody></table></div></section>}
    {!host && !projection && <p className="tor-footer">{snapshot.identity_mode === 'account' ? 'Jika pindah perangkat, login dengan akun yang sama, masukkan PIN dan konfirmasi perpindahan. Skor tetap tersimpan.' : 'Gunakan perangkat yang sama untuk tersambung kembali. Jika pindah perangkat, hubungi panitia.'}</p>}
    </main></div>
}

function RecoverParticipant({ name, busy, onRecover }: { name: string; busy: boolean; onRecover: (code: string) => Promise<boolean | undefined> }) {
  const [code, setCode] = useState('')
  const [activated, setActivated] = useState(false)
  return <details><summary>Pulihkan perangkat</summary><label>Kode baru untuk {name}<input value={code} minLength={6} maxLength={40} onChange={e => { setCode(e.target.value.toUpperCase()); setActivated(false) }} autoComplete="off" /></label><button className="ui-button" disabled={busy || activated || !/^[A-Z0-9-]{6,40}$/.test(code)} onClick={() => { void onRecover(code).then(success => { if (success) setActivated(true) }) }}>Aktifkan kode baru</button><small>{activated ? 'Kode aktif. Bagikan kode di atas langsung kepada peserta.' : 'Perangkat lama kehilangan akses setelah pemulihan. Bagikan kode baru langsung ke peserta.'}</small></details>
}
