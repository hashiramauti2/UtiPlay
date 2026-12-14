import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { fetchActivityMonitor, type ActivityFailureKind, type ActivityMonitor, type ActivitySession, type ArcadeActivityProgress, type ActivityStatus } from '../services/presence-api'
import { arcadeReportPath } from '../services/arcade-api'
import { FLOW_LABELS, QUESTION_LABELS } from '../games/arcade/content'
import { Icon } from '../ui/Icon'
import { ConnectionBadge } from '../games/live-arena/LiveDiagnostics'
import { eventLabel, idleLabel } from '../games/live-arena/live-connection-labels'

const GAME_LABEL: Record<string, string> = {
  arcade: 'Arcade',
  'word-search': 'Cari Kata',
  'duel-rasi-word-pull': 'Duel Rasi',
  'pick-a-side-camera-quiz': 'Pick a Side',
  'language-lab': 'Language Lab',
}

const KIND_LABEL: Record<string, string> = {
  network: 'Jaringan putus',
  timeout: 'Timeout',
  server: 'Server error',
  rate_limit: 'Rate limit',
  auth: 'Sesi/login',
  offline: 'Browser offline',
  client: 'Error lain',
}

const PAGE_SIZES = [10, 25, 50]
const SCORE_COLUMNS = [
  { field: 'score', label: 'Nilai', className: 'is-score' },
  { field: 'correct', label: 'Benar', className: 'is-correct' },
  { field: 'incorrect', label: 'Salah', className: 'is-incorrect' },
  { field: 'timed_out', label: 'Waktu habis', className: 'is-timeout' },
] as const

const FILTERS: Array<{ id: 'active' | 'recent' | 'all'; label: string }> = [
  { id: 'active', label: 'Aktif sekarang' },
  { id: 'recent', label: '1 jam' },
  { id: 'all', label: '24 jam' },
]

const compactTableQuery = '(max-width: 1000px)'

function initialMonitorScope() {
  const params = new URLSearchParams(window.location.search)
  return {
    packId: params.get('pack')?.trim() ?? '',
    sessionKey: params.get('session')?.trim() ?? '',
  }
}

function updateMonitorScope(packId: string, sessionKey: string) {
  const url = new URL(window.location.href)
  if (packId) url.searchParams.set('pack', packId)
  else url.searchParams.delete('pack')
  if (sessionKey) url.searchParams.set('session', sessionKey)
  else url.searchParams.delete('session')
  window.history.replaceState(window.history.state, '', url)
}

function subscribeTableWidth(onChange: () => void) {
  const media = window.matchMedia(compactTableQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function isCompactTable() {
  return window.matchMedia(compactTableQuery).matches
}

type StatusFilter = 'all' | ActivityStatus
const studentOrder = new Intl.Collator('id', { sensitivity: 'base', numeric: true })
const statusOrder: Record<ActivityStatus, number> = { online: 0, idle: 1, disconnected: 2, ended: 3 }

const PHASE_LABEL: Record<ArcadeActivityProgress['phase'], string> = {
  ready: 'Siap mulai',
  playing: 'Mengerjakan',
  paused: 'Dijeda',
  'round-result': 'Hasil soal',
  finished: 'Permainan selesai',
  expired: 'Waktu habis',
  abandoned: 'Sesi dihentikan',
}

function nameOf(person: ActivitySession) {
  return person.name ?? 'Tanpa nama'
}

function isInGame(session: ActivitySession) {
  const phase = session.progress?.phase
  return phase == null
    ? session.mode === 'run' && session.context === 'Sesi permainan'
    : ['ready', 'playing', 'paused', 'round-result'].includes(phase)
}

function compareSessions(left: ActivitySession, right: ActivitySession) {
  return statusOrder[left.status] - statusOrder[right.status]
    || Number(isInGame(right)) - Number(isInGame(left))
    || Number(right.visibility === 'visible') - Number(left.visibility === 'visible')
    || left.idle_ms - right.idle_ms
    || left.id.localeCompare(right.id)
}

function groupByStudent(sessions: ActivitySession[]) {
  const accounts = new Map<string, ActivitySession[]>()
  for (const session of sessions) {
    const key = session.user_public_id ? 'account:' + session.user_public_id : 'session:' + session.id
    const account = accounts.get(key)
    if (account) account.push(session)
    else accounts.set(key, [session])
  }
  return Array.from(accounts, ([key, sessions]) => {
    const [primary, ...otherSessions] = sessions.sort(compareSessions)
    return { key, primary, otherSessions }
  })
}

function networkLabel(person: ActivitySession) {
  const parts: string[] = []
  if (person.connection_type && person.connection_type !== 'unknown') parts.push(person.connection_type)
  else if (person.effective_type) parts.push(person.effective_type)
  if (person.rtt_ms != null) parts.push(person.rtt_ms + ' ms RTT')
  return parts.join(' · ') || 'Tidak diketahui'
}

function latencyClass(latency: number | null) {
  if (latency == null) return ''
  if (latency >= 4_000) return ' is-bad'
  if (latency >= 1_500) return ' is-slow'
  return ' is-good'
}

function QuestionProgress({ person }: { person: ActivitySession }) {
  const { progress } = person
  if (!progress || progress.question_total <= 0) return <span className="live-monitor-muted">—</span>
  const count = `${progress.settled}/${progress.question_total}`
  const percent = Math.round(progress.settled / progress.question_total * 100)
  return <div className="live-monitor-question-progress">
    <span aria-hidden="true">{count}</span>
    <progress aria-label={'Progres soal ' + nameOf(person)} aria-valuetext={count + ' soal diproses'} max={progress.question_total} value={progress.settled} />
    <span className="live-monitor-progress-percent" aria-hidden="true">{percent}%</span>
  </div>
}

function SessionProgress({ person, detailed = false }: { person: ActivitySession; detailed?: boolean }) {
  const { progress } = person
  if (!progress) return <div className="live-monitor-session-where">
    <span>{GAME_LABEL[person.game] ?? person.game}{person.context ? ' · ' + person.context : ''}</span>
    {detailed && person.mode === 'run' && <small>Progres soal belum tersedia</small>}
  </div>

  return <div className="live-monitor-session-where">
    <span title={detailed ? undefined : progress.pack_title}>{progress.pack_title}</span>
    <div className="live-monitor-session-progress">
      <strong>{PHASE_LABEL[progress.phase]}</strong>
      {progress.question_number != null && <span>Soal {progress.question_number}/{progress.question_total}</span>}
    </div>
    {detailed && progress.question_number != null && progress.question_title && <small className="live-monitor-question-title">{progress.question_title}</small>}
    {detailed && <small>{[
      person.mode === 'practice' ? 'Latihan mandiri' : progress.flow && FLOW_LABELS[progress.flow],
      progress.question_type && QUESTION_LABELS[progress.question_type],
      person.progress_source === 'server' && 'Progres terakhir di server',
    ].filter(Boolean).join(' · ')}</small>}
  </div>
}

function SessionLatency({ person, detailed = false }: { person: ActivitySession; detailed?: boolean }) {
  const roundTrip = person.rtt_ms == null ? 'RTT —' : 'RTT ' + person.rtt_ms + ' ms'
  return <div className={'live-monitor-session-latency' + latencyClass(person.latency_ms)}>
    <strong>{person.latency_ms == null ? '—' : person.latency_ms + ' ms'}</strong>
    <small>{detailed ? networkLabel(person) : roundTrip}</small>
  </div>
}

function SessionConnection({ person }: { person: ActivitySession }) {
  return person.status === 'ended'
    ? <span className="live-monitor-ended">Sesi selesai</span>
    : <ConnectionBadge connection={person.status} idleMs={person.idle_ms} />
}

function SessionTelemetry({ person }: { person: ActivitySession }) {
  const { progress } = person
  return <div className="live-monitor-session-detail">
    <div>
      <SessionProgress person={person} detailed />
      {progress && <div className="live-monitor-detail-scores">
        <small>{progress.settled}/{progress.question_total} soal diproses</small>
        {SCORE_COLUMNS.map(({ field, label, className }) => {
          const value = progress[field]
          return value == null ? null : <span key={field} className={'live-monitor-score ' + className}>{label} {value}</span>
        })}
      </div>}
    </div>
    <div><small>Latensi API</small><SessionLatency person={person} detailed /></div>
    <div className="live-monitor-session-state">
      <SessionConnection person={person} />
      <small>Sinyal terakhir {idleLabel(person.idle_ms)}</small>
      {person.online === false && <small>Browser offline</small>}
      {person.visibility === 'hidden' && <small>Tab tidak terlihat</small>}
      {person.error_count > 0 && <small>{person.error_count} gangguan</small>}
    </div>
  </div>
}

function StudentActivityRow({ person, otherSessions, columnCount }: { person: ActivitySession; otherSessions: ActivitySession[]; columnCount: number }) {
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  return <>
    <tr className="live-monitor-student-row">
      <th scope="row" className="live-monitor-session-person">
        <strong>{nameOf(person)}</strong>
        <small>{person.class_name ?? 'Tanpa kelas'}</small>
      </th>
      <td className="is-wide"><SessionProgress person={person} /></td>
      <td><QuestionProgress person={person} /></td>
      {SCORE_COLUMNS.map(({ field, className }) => {
        const value = person.progress?.[field]
        return <td key={field} className="is-wide live-monitor-score-cell">
          {value == null || (field === 'timed_out' && value === 0)
            ? <span className="live-monitor-muted">—</span>
            : <span className={'live-monitor-score ' + className}>{value}</span>}
        </td>
      })}
      <td className="is-wide"><SessionLatency person={person} /></td>
      <td><SessionConnection person={person} /></td>
      <td className="is-wide live-monitor-signal">{idleLabel(person.idle_ms)}</td>
      <td className="live-monitor-detail-cell">
        <button type="button" className="live-monitor-table-button" aria-label={'Detail ' + nameOf(person)} aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpanded(current => !current)}>
          <Icon name="chevronDown" />
        </button>
      </td>
    </tr>
    <tr id={detailsId} className="live-monitor-detail-row" hidden={!expanded}>
      <td colSpan={columnCount}>
        {expanded && <>
          <SessionTelemetry person={person} />
          {otherSessions.length > 0 && <details className="live-monitor-other-sessions">
            <summary>{otherSessions.length} sesi lain</summary>
            {otherSessions.map(session => <SessionTelemetry key={session.id} person={session} />)}
          </details>}
        </>}
      </td>
    </tr>
  </>
}

function compactClock(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function RecentCompletions({ runs, now }: { runs: ActivityMonitor['recent_runs']; now: number }) {
  // Older API deployments do not return the log yet; hide the panel instead of claiming it is empty.
  if (runs === undefined) return null
  const list = runs
  return <section className="live-monitor-completions" aria-labelledby="recent-completions-heading">
    <header className="live-monitor-completions-head">
      <div>
        <h2 id="recent-completions-heading"><Icon name="check" />Selesai terbaru</h2>
        <p>Percobaan yang selesai dalam 24 jam terakhir, termasuk remedial dan susulan. Klik nama paket untuk membuka laporannya langsung.</p>
      </div>
      <a className="ui-button" href={arcadeReportPath()}><Icon name="layers" />Buka laporan Arcade</a>
    </header>
    {list.length === 0
      ? <p className="live-monitor-completions-empty">Belum ada percobaan yang selesai dalam 24 jam terakhir.</p>
      : <ol className="live-monitor-completions-list">
        {list.map(run => {
          const ageMs = run.finished_at ? Math.max(0, now - new Date(run.finished_at).getTime()) : null
          return <li key={run.id}>
            <div className="live-monitor-completions-person">
              <strong>{run.name ?? 'Tanpa nama'}</strong>
              <small>{run.class_name ?? 'Tanpa kelas'}</small>
            </div>
            <div className="live-monitor-completions-pack">
              <a href={arcadeReportPath(run.pack_id)} title={`Buka laporan ${run.pack_title}`}>{run.pack_title}</a>
              <small>
                {run.kind === 'remedial' ? <span className="is-remedial">Remedial</span> : 'Utama'}
                {' · '}{run.correct_count}/{run.questions_total} benar
              </small>
            </div>
            <div className="live-monitor-completions-score">
              <strong>{run.score.toLocaleString('id-ID')}</strong>
              <small>{ageMs == null ? '—' : idleLabel(ageMs)}</small>
              <time dateTime={run.finished_at ?? undefined}>{compactClock(run.finished_at)}</time>
            </div>
          </li>
        })}
      </ol>}
  </section>
}

export function SoloActivityMonitor({ now }: { now: number }) {
  const compactTable = useSyncExternalStore(subscribeTableWidth, isCompactTable)
  const initialScope = initialMonitorScope()
  const [filter, setFilter] = useState<'active' | 'recent' | 'all'>('active')
  const [packId, setPackId] = useState(initialScope.packId)
  const [sessionKey, setSessionKey] = useState(initialScope.sessionKey)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [phaseFilter, setPhaseFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [data, setData] = useState<ActivityMonitor | null>(null)
  const [error, setError] = useState('')
  const [lastOk, setLastOk] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    let running = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      if (running) return
      running = true
      if (document.hidden) {
        running = false
        timer = setTimeout(() => { void load() }, 4_000)
        return
      }
      try {
        const value = await fetchActivityMonitor(filter, {
          packId: packId || undefined,
          sessionKey: sessionKey || undefined,
        })
        if (!alive) return
        setData(value)
        setError('')
        setLastOk(Date.now())
      } catch {
        if (alive) setError('API aktivitas tidak merespons. Data terakhir tetap ditampilkan; periksa jaringan atau server.')
      } finally {
        running = false
        if (alive) timer = setTimeout(() => { void load() }, 4_000)
      }
    }
    setData(null)
    setError('')
    void load()
    const visible = () => { if (!document.hidden) { clearTimeout(timer); void load() } }
    document.addEventListener('visibilitychange', visible)
    return () => {
      alive = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [filter, packId, sessionKey])

  const healthy = lastOk !== null && now - lastOk < 12_000 && !error
  const students = groupByStudent(data?.sessions ?? [])
  const summary = { online: 0, idle: 0, disconnected: 0, ended: 0 }
  for (const { primary } of students) summary[primary.status]++
  const diagnosis = data?.diagnosis
  const incidentCount = Object.values(diagnosis ?? {}).reduce((total, count) => total + count, 0)
  const scoped = packId !== '' || sessionKey !== ''
  const scopePackTitle = data?.sessions.find(person => person.progress?.pack_title)?.progress?.pack_title
  const scopeLabel = packId ? scopePackTitle ?? 'Paket terpilih' : 'Sesi siswa terpilih'
  const searchTerm = search.trim().toLowerCase()
  // Keep roster order independent of the API's newest-heartbeat-first order.
  const visibleStudents = students.filter(({ primary: person }) =>
    (statusFilter === 'all' || person.status === statusFilter)
    && (phaseFilter === 'all' || person.progress?.phase === phaseFilter)
    && (!searchTerm || [person.name, person.class_name, person.progress?.pack_title ?? person.context]
      .some(value => value?.toLowerCase().includes(searchTerm))),
  ).sort((left, right) =>
    studentOrder.compare(nameOf(left.primary), nameOf(right.primary))
    || studentOrder.compare(left.primary.class_name ?? '', right.primary.class_name ?? '')
    || left.key.localeCompare(right.key),
  )
  const pageCount = Math.max(1, Math.ceil(visibleStudents.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  if (page !== currentPage) setPage(currentPage)
  const offset = (currentPage - 1) * pageSize
  const pageStudents = visibleStudents.slice(offset, offset + pageSize)
  const accountCountLabel = pageCount > 1
    ? `${offset + 1}–${offset + pageStudents.length} dari ${visibleStudents.length} akun`
    : `${visibleStudents.length} dari ${students.length} akun`
  const firstPageButton = Math.max(1, Math.min(currentPage - 2, pageCount - 4))
  const hasFilters = statusFilter !== 'all' || phaseFilter !== 'all' || search !== ''
  const stat = (id: StatusFilter, className: string, label: string, value: number | undefined) =>
    <button
      type="button"
      className={'live-monitor-stat ' + className + (statusFilter === id ? ' is-selected' : '')}
      aria-pressed={statusFilter === id}
      aria-label={'Tampilkan ' + label.toLowerCase() + (statusFilter === id ? ' (klik lagi untuk semua)' : '')}
      onClick={() => { setStatusFilter(current => current === id ? 'all' : id); setPage(1) }}
    >
      <span>{label}</span><strong>{value ?? '—'}</strong>
    </button>
  return <section className="live-monitor-activity" aria-label="Monitor siswa yang bermain mandiri">
    <div className="live-monitor-toolbar">
      <nav className="live-monitor-filters" aria-label="Rentang aktivitas">
        {FILTERS.map(item => <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => { setFilter(item.id); setPage(1) }}>{item.label}</button>)}
      </nav>
      <span className={'live-monitor-api ' + (healthy ? 'is-ok' : 'is-bad')} role="status">
        <i aria-hidden="true" />{healthy ? 'Telemetri aktif' : lastOk ? 'Menyambung ulang…' : 'Menghubungkan…'}
        {data && <em>{data.health.query_ms} ms</em>}
      </span>
    </div>

    {scoped && <div className="live-monitor-scope" role="status">
      <Icon name="filter" />
      <span>Fokus {scopeLabel}</span>
      <button type="button" onClick={() => {
        setPackId('')
        setSessionKey('')
        updateMonitorScope('', '')
        setPage(1)
      }}>Hapus fokus</button>
    </div>}

    {data?.migration_pending && <p className="live-monitor-banner is-warning" role="alert">
      Tabel telemetri belum dibuat di server. Jalankan <code>php artisan migrate --force</code> agar kehadiran siswa tercatat.
    </p>}
    {error && <p className="live-monitor-banner is-error" role="alert">{error}</p>}

    <div className="live-monitor-summary" role="group" aria-label="Ringkasan aktivitas — klik kartu untuk memfilter">
      {stat('all', 'is-rooms', 'Akun siswa', data ? students.length : undefined)}
      {stat('online', 'is-online', 'Terhubung', data ? summary.online : undefined)}
      {stat('idle', 'is-idle', 'Lambat', data ? summary.idle : undefined)}
      {stat('disconnected', 'is-disconnected', 'Terputus', data ? summary.disconnected : undefined)}
      {stat('ended', '', 'Sesi berakhir', data ? summary.ended : undefined)}
    </div>

    <details className="live-monitor-diagnosis-panel">
      <summary>
        <Icon name="alert" /><span>Gangguan 30 menit terakhir</span>
        <strong className={incidentCount > 0 ? 'has-events' : undefined}>{data ? incidentCount : '—'}</strong>
        <Icon name="chevronDown" />
      </summary>
      <div className="live-monitor-diagnosis" role="list" aria-label="Penyebab gangguan 30 menit terakhir">
        {Object.entries(KIND_LABEL).map(([kind, label]) => {
          const count = diagnosis?.[kind as ActivityFailureKind] ?? 0
          return <span key={kind} role="listitem" className={'live-monitor-diagnosis-chip is-' + kind + (count > 0 ? ' has-events' : '')}>
            <strong>{count}</strong>{label}
          </span>
        })}
      </div>
      <p className="live-monitor-hint">
        <Icon name="help" />
        <span><strong>Timeout</strong> berarti browser tidak menerima respons tepat waktu. <strong>Server error</strong> berarti API mengembalikan HTTP 5xx.</span>
      </p>
    </details>

    {!data && !error && <p className="live-monitor-state" role="status">Memuat aktivitas siswa…</p>}

    {data && <RecentCompletions runs={data.recent_runs} now={now} />}

    {data && data.sessions.length === 0 && <section className="live-monitor-empty">
      <Icon name="game" />
      <h2>{scoped ? 'Belum ada aktivitas pada fokus ini' : 'Tidak ada siswa yang sedang membuka Arcade'}</h2>
      <p>{scoped ? 'Coba pilih rentang waktu lain atau hapus fokus ini.' : filter === 'active' ? 'Minta siswa membuka game Arcade. Kehadiran dan error API mereka akan muncul di sini otomatis. Peserta yang baru selesai tetap tampil di “Selesai terbaru” di atas.' : 'Belum ada aktivitas pada rentang waktu ini.'}</p>
      <a className="ui-button ui-button-primary" href="/?game=arcade"><Icon name="game" />Buka Arcade</a>
    </section>}

    {data && data.sessions.length > 0 && <section className="live-monitor-session-list" aria-labelledby="activity-monitor-heading">
      <header className="live-monitor-session-header">
        <div className="live-monitor-session-heading">
          <Icon name="users" />
          <h2 id="activity-monitor-heading">Aktivitas siswa{scoped ? ' · ' + scopeLabel : ''}</h2>
          <span>{accountCountLabel}</span>
        </div>
        <div className="live-monitor-session-filters">
          <div className="live-monitor-search">
            <Icon name="search" />
            <input type="search" aria-label="Cari nama, kelas, atau paket" placeholder="Cari siswa…" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} />
          </div>
          <select aria-label="Tahap permainan" value={phaseFilter} onChange={event => { setPhaseFilter(event.target.value); setPage(1) }}>
            <option value="all">Semua tahap</option>
            {Object.entries(PHASE_LABEL).map(([phase, label]) => <option key={phase} value={phase}>{label}</option>)}
          </select>
          {hasFilters && <button type="button" className="live-monitor-reset" onClick={() => { setStatusFilter('all'); setPhaseFilter('all'); setSearch(''); setPage(1) }}>Tampilkan semua</button>}
        </div>
      </header>
      {visibleStudents.length === 0
        ? <p className="live-monitor-state" role="status">Tidak ada akun yang cocok dengan filter.</p>
        : <div className="live-monitor-table-wrap">
          <table className="live-monitor-table" data-compact={compactTable ? '' : undefined} aria-labelledby="activity-monitor-heading">
            <thead><tr>
              <th scope="col" className="live-monitor-name-column">Nama siswa</th>
              <th scope="col" className="is-wide">Paket / Aktivitas</th>
              <th scope="col" className="live-monitor-progress-column">Progres</th>
              {SCORE_COLUMNS.map(({ field, label, className }) => <th key={field} scope="col" className={'is-wide live-monitor-score-column ' + className}>{label}</th>)}
              <th scope="col" className="is-wide live-monitor-latency-column">API / RTT</th>
              <th scope="col" className="live-monitor-connection-column">Koneksi</th>
              <th scope="col" className="is-wide live-monitor-signal-column">Sinyal terakhir</th>
              <th scope="col" className="live-monitor-detail-cell" aria-label="Detail" />
            </tr></thead>
            <tbody>{pageStudents.map(({ key, primary, otherSessions }) =>
              <StudentActivityRow key={key} person={primary} otherSessions={otherSessions} columnCount={compactTable ? 4 : 7 + SCORE_COLUMNS.length} />,
            )}</tbody>
          </table>
        </div>}
      <footer className="live-monitor-session-footer">
        <span className="live-monitor-refresh"><Icon name="refresh" />{lastOk ? 'Diperbarui ' + idleLabel(now - lastOk) : 'Memuat data…'}</span>
        {visibleStudents.length > 0 && <div className="live-monitor-page-controls">
          <select aria-label="Jumlah akun per halaman" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}>
            {PAGE_SIZES.map(size => <option key={size} value={size}>{size} per halaman</option>)}
          </select>
          {pageCount > 1 && <nav className="live-monitor-pagination" aria-label="Halaman aktivitas siswa">
            <button type="button" className="live-monitor-table-button" aria-label="Halaman sebelumnya" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><Icon name="chevronLeft" /></button>
            {Array.from({ length: Math.min(5, pageCount) }, (_, index) => {
              const number = firstPageButton + index
              return <button key={number} type="button" className="live-monitor-table-button" aria-label={'Halaman ' + number} aria-current={number === currentPage ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>
            })}
            <button type="button" className="live-monitor-table-button" aria-label="Halaman berikutnya" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><Icon name="chevronRight" /></button>
          </nav>}
        </div>}
      </footer>
    </section>}

    {data && data.events.length > 0 && <section className="live-monitor-activity-events" aria-label="Log error terbaru">
      <h2><Icon name="alert" />Log gangguan terbaru <small>30 menit terakhir</small></h2>
      <ol>
        {data.events.slice(0, 16).map(event => <li key={event.id} className={'is-' + (event.kind ?? event.event)}>
          <span>
            <strong>{event.kind ? KIND_LABEL[event.kind] ?? event.kind : eventLabel(event.event)}</strong>
            {' · '}{event.name ?? 'Tanpa nama'}{event.class_name ? ' (' + event.class_name + ')' : ''}
            {event.endpoint && <code>{event.endpoint}</code>}
          </span>
          <small>
            {event.age_ms == null ? '' : idleLabel(event.age_ms)}
            {event.status_code != null && ' · HTTP ' + event.status_code}
            {event.latency_ms != null && ' · ' + event.latency_ms + ' ms'}
            {event.retry_count != null && event.retry_count > 0 && ' · retry ' + event.retry_count}
          </small>
        </li>)}
      </ol>
    </section>}
  </section>
}
