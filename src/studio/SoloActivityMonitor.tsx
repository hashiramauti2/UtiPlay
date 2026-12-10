import { useEffect, useState } from 'react'
import { fetchActivityMonitor, type ActivityMonitor, type ActivitySession, type ArcadeActivityProgress, type ActivityStatus } from '../services/presence-api'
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
  client: 'Error lain',
  offline: 'Browser offline',
}

const FILTERS: Array<{ id: 'active' | 'recent' | 'all'; label: string }> = [
  { id: 'active', label: 'Aktif sekarang' },
  { id: 'recent', label: '1 jam terakhir' },
  { id: 'all', label: '24 jam' },
]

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

function SessionProgress({ person }: { person: ActivitySession }) {
  const { progress } = person
  if (!progress) return <div className="live-monitor-session-where">
    <span>{GAME_LABEL[person.game] ?? person.game}{person.context ? ' · ' + person.context : ''}</span>
    {person.mode === 'run' && <small>Progres soal belum tersedia</small>}
  </div>

  const progressLabel = `${progress.settled}/${progress.question_total} soal diproses`
  return <div className="live-monitor-session-where">
    <span>{progress.pack_title}</span>
    <div className="live-monitor-session-progress">
      <strong>{PHASE_LABEL[progress.phase]}</strong>
      {progress.question_number != null && <span>Soal {progress.question_number}/{progress.question_total}</span>}
    </div>
    {progress.question_number != null && progress.question_title && <small className="live-monitor-question-title">{progress.question_title}</small>}
    <small>{[
      person.mode === 'practice' ? 'Latihan mandiri' : progress.flow && FLOW_LABELS[progress.flow],
      progress.question_type && QUESTION_LABELS[progress.question_type],
      person.progress_source === 'server' && 'Progres terakhir di server',
    ].filter(Boolean).join(' · ')}</small>
    {progress.question_total > 0 && <div className="live-monitor-question-progress">
      <progress aria-label={'Progres soal ' + nameOf(person)} aria-valuetext={progressLabel} max={progress.question_total} value={progress.settled} />
      <small aria-hidden="true">{progressLabel}</small>
    </div>}
    {progress.score != null && <div className="live-monitor-session-score">
      <span className="is-score">Nilai <strong>{progress.score}</strong></span>
      <span className="is-correct">{progress.correct ?? 0} benar</span>
      <span className="is-incorrect">{progress.incorrect ?? 0} salah</span>
      {(progress.timed_out ?? 0) > 0 && <span className="is-timeout">{progress.timed_out} waktu habis</span>}
    </div>}
  </div>
}

function SessionTelemetry({ person }: { person: ActivitySession }) {
  return <>
    <SessionProgress person={person} />
    <div className={'live-monitor-session-latency' + latencyClass(person.latency_ms)}>
      <strong>{person.latency_ms == null ? '—' : person.latency_ms + ' ms'}</strong>
      <small>latensi API · {networkLabel(person)}</small>
    </div>
    <div className="live-monitor-session-state">
      {person.status === 'ended'
        ? <span className="live-monitor-ended">Sesi selesai</span>
        : <ConnectionBadge connection={person.status} idleMs={person.idle_ms} />}
      <small>Sinyal terakhir {idleLabel(person.idle_ms)}</small>
      {person.online === false && <small>Browser offline</small>}
      {person.visibility === 'hidden' && <small>Tab tidak terlihat</small>}
      {person.error_count > 0 && <small>{person.error_count} gangguan</small>}
    </div>
  </>
}

export function SoloActivityMonitor({ now }: { now: number }) {
  const [filter, setFilter] = useState<'active' | 'recent' | 'all'>('active')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [phaseFilter, setPhaseFilter] = useState('all')
  const [search, setSearch] = useState('')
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
        const value = await fetchActivityMonitor(filter)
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
  }, [filter])

  const healthy = lastOk !== null && now - lastOk < 12_000 && !error
  const students = groupByStudent(data?.sessions ?? [])
  const summary = { online: 0, idle: 0, disconnected: 0, ended: 0 }
  for (const { primary } of students) summary[primary.status]++
  const diagnosis = data?.diagnosis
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
  const hasFilters = statusFilter !== 'all' || phaseFilter !== 'all' || search !== ''
  const stat = (id: StatusFilter, className: string, label: string, value: number | undefined) =>
    <button
      type="button"
      className={'live-monitor-stat ' + className + (statusFilter === id ? ' is-selected' : '')}
      aria-pressed={statusFilter === id}
      aria-label={'Tampilkan ' + label.toLowerCase() + (statusFilter === id ? ' (klik lagi untuk semua)' : '')}
      onClick={() => setStatusFilter(current => current === id ? 'all' : id)}
    >
      <span>{label}</span><strong>{value ?? '—'}</strong>
    </button>
  return <section className="live-monitor-activity" aria-label="Monitor siswa yang bermain mandiri">
    <div className="live-monitor-toolbar">
      <nav className="live-monitor-filters" aria-label="Rentang aktivitas">
        {FILTERS.map(item => <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>)}
      </nav>
      <span className={'live-monitor-api ' + (healthy ? 'is-ok' : 'is-bad')} role="status">
        <i aria-hidden="true" />{healthy ? 'Telemetri terhubung' : lastOk ? 'Menyambung ulang…' : 'Menghubungkan…'}
        {data && <em>{data.health.query_ms} ms</em>}
      </span>
    </div>

    {data?.migration_pending && <p className="live-monitor-banner is-warning" role="alert">
      Tabel telemetri belum dibuat di server. Jalankan <code>php artisan migrate --force</code> agar kehadiran siswa tercatat.
    </p>}
    {error && <p className="live-monitor-banner is-error" role="alert">{error}</p>}

    <div className="live-monitor-summary is-activity" role="group" aria-label="Ringkasan aktivitas — klik kartu untuk memfilter">
      {stat('all', 'is-rooms', 'Akun siswa', data ? students.length : undefined)}
      {stat('online', 'is-online', 'Terhubung', data ? summary.online : undefined)}
      {stat('idle', 'is-idle', 'Lambat', data ? summary.idle : undefined)}
      {stat('disconnected', 'is-disconnected', 'Terputus', data ? summary.disconnected : undefined)}
      {stat('ended', '', 'Sesi berakhir', data ? summary.ended : undefined)}
    </div>

    <div className="live-monitor-diagnosis" role="list" aria-label="Penyebab gangguan 30 menit terakhir">
      {(['network', 'timeout', 'server', 'rate_limit', 'auth', 'offline', 'client'] as const).map(kind =>
        <span key={kind} role="listitem" className={'live-monitor-diagnosis-chip is-' + kind + ((diagnosis?.[kind] ?? 0) > 0 ? ' has-events' : '')}>
          <strong>{diagnosis?.[kind] ?? 0}</strong>{KIND_LABEL[kind]}
        </span>,
      )}
    </div>
    <p className="live-monitor-hint">
      <Icon name="help" />
      <span>Angka gangguan menghitung kejadian selama 30 menit terakhir. <strong>Timeout</strong> berarti browser tidak menerima respons tepat waktu. <strong>Server error</strong> berarti API mengembalikan HTTP 5xx.</span>
    </p>

    {!data && !error && <p className="live-monitor-state" role="status">Memuat aktivitas siswa…</p>}

    {data && data.sessions.length === 0 && <section className="live-monitor-empty">
      <Icon name="game" />
      <h2>Belum ada siswa yang membuka Arcade</h2>
      <p>{filter === 'active' ? 'Minta siswa membuka game Arcade. Kehadiran dan error API mereka akan muncul di sini otomatis.' : 'Belum ada aktivitas pada rentang waktu ini.'}</p>
      <a className="ui-button ui-button-primary" href="/?game=arcade"><Icon name="game" />Buka Arcade</a>
    </section>}

    {data && data.sessions.length > 0 && <div className="live-monitor-session-list">
      <div className="live-monitor-session-heading">
        <strong>Aktivitas siswa</strong>
        <span>{visibleStudents.length} dari {students.length} akun</span>
      </div>
      <div className="live-monitor-session-filters">
        <input type="search" aria-label="Cari nama, kelas, atau paket" placeholder="Cari nama, kelas, atau paket" value={search} onChange={event => setSearch(event.target.value)} />
        <select aria-label="Tahap permainan" value={phaseFilter} onChange={event => setPhaseFilter(event.target.value)}>
          <option value="all">Semua tahap permainan</option>
          {Object.entries(PHASE_LABEL).map(([phase, label]) => <option key={phase} value={phase}>{label}</option>)}
        </select>
        {hasFilters && <button type="button" className="live-monitor-reset" onClick={() => { setStatusFilter('all'); setPhaseFilter('all'); setSearch('') }}>Tampilkan semua</button>}
      </div>
      {visibleStudents.length === 0
        ? <p className="live-monitor-state" role="status">Tidak ada akun yang cocok dengan filter.</p>
        : visibleStudents.map(({ key, primary: person, otherSessions }) => <article key={key} className={'live-monitor-session is-' + person.status}>
          <div className="live-monitor-session-person">
            <strong>{nameOf(person)}</strong>
            <small>{person.class_name ?? 'Tanpa kelas'}</small>
          </div>
          <SessionTelemetry person={person} />
          {otherSessions.length > 0 && <details className="live-monitor-other-sessions">
            <summary>{otherSessions.length} sesi lain</summary>
            {otherSessions.map(session => <div key={session.id} className="live-monitor-other-session">
              <SessionTelemetry person={session} />
            </div>)}
          </details>}
        </article>)}
      <p className="live-monitor-refresh"><Icon name="refresh" />{lastOk ? 'Diperbarui ' + idleLabel(now - lastOk) : 'Memuat data…'}</p>
    </div>}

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
