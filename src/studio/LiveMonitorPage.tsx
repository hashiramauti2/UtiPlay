import { useEffect, useState } from 'react'
import { liveApi, type LiveMonitorRoom, type LiveRoomMonitor } from '../services/live-api'
import type { PlaySession } from '../services/play-api'
import { Icon } from '../ui/Icon'
import { useGameFullscreen } from '../games/shared/use-game-fullscreen'
import { ConnectionBadge } from '../games/live-arena/LiveDiagnostics'
import { eventLabel, idleLabel } from '../games/live-arena/live-connection-labels'
import { SoloActivityMonitor } from './SoloActivityMonitor'
import './live-monitor.css'

const MODE_LABEL: Record<string, string> = {
  'live-quiz': 'Live Quiz',
  'battle-private': 'Battle Privat',
  'battle-public': 'Battle Publik',
  'arcade-race': 'Arcade Race',
  'battle-royale': 'Battle Royale',
  'boss-raid': 'Boss Raid',
}

const STATUS_LABEL: Record<string, string> = {
  lobby: 'Lobby',
  countdown: 'Hitung mundur',
  active: 'Berlangsung',
  paused: 'Dijeda',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
  expired: 'Berakhir',
}

const FILTERS: Array<{ id: 'active' | 'recent' | 'all'; label: string }> = [
  { id: 'active', label: 'Aktif sekarang' },
  { id: 'recent', label: '1 jam terakhir' },
  { id: 'all', label: '24 jam' },
]

type MonitorTab = 'arena' | 'activity'
const TAB_STORAGE_KEY = 'utiplay:monitor:tab'

function initialTab(): MonitorTab {
  const param = new URLSearchParams(window.location.search).get('tab')
  if (param === 'arena' || param === 'activity') return param
  try {
    return window.localStorage.getItem(TAB_STORAGE_KEY) === 'activity' ? 'activity' : 'arena'
  } catch {
    return 'arena'
  }
}

function rememberTab(next: MonitorTab) {
  try { window.localStorage.setItem(TAB_STORAGE_KEY, next) } catch { /* storage may be blocked */ }
  const url = new URL(window.location.href)
  if (next === 'activity') url.searchParams.set('tab', next)
  else url.searchParams.delete('tab')
  window.history.replaceState(window.history.state, '', url)
}

function roomUrl(room: LiveMonitorRoom): string {
  const game = room.mode.startsWith('battle') ? 'battle' : 'live-arena'
  return '/?game=' + game + '&room=' + encodeURIComponent(room.id)
}

function timeLabel(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
}

function MonitorRoomCard({ room }: { room: LiveMonitorRoom }) {
  const { summary } = room
  const total = Math.max(1, summary.total)
  const connected = summary.online
  const percent = (value: number) => Math.round((value / total) * 100)
  return <article className={'live-monitor-room' + (room.is_live ? ' is-live' : ' is-history') + (room.problem_count > 0 && room.is_live ? ' has-problems' : '')}>
    <header className="live-monitor-room-head">
      <div>
        <span className={'live-monitor-room-status is-' + room.status}><i aria-hidden="true" />{STATUS_LABEL[room.status] ?? room.status}</span>
        <h2>{room.title}</h2>
      </div>
      <a className="ui-button live-monitor-open" href={roomUrl(room)} target="_blank" rel="noopener">Buka room<Icon name="arrowUpRight" /></a>
    </header>
    <div className="live-monitor-room-meta">
      <span>PIN <strong>{room.pin}</strong></span>
      <span>{MODE_LABEL[room.mode] ?? room.mode}</span>
      <span>{room.is_live ? 'Ronde ' + room.round : 'Selesai ' + timeLabel(room.finished_at)}</span>
      <span>{summary.total}/{room.capacity} peserta</span>
    </div>

    {room.is_live && summary.total > 0 && <div className="live-monitor-track" aria-hidden="true">
      <span className="is-online" style={{ width: percent(connected) + '%' }} />
      <span className="is-idle" style={{ width: percent(summary.idle) + '%' }} />
      <span className="is-disconnected" style={{ width: percent(summary.disconnected) + '%' }} />
      <span className="is-unknown" style={{ width: percent(summary.unknown) + '%' }} />
    </div>}

    {room.is_live && <div className="live-monitor-counts" role="list">
      <span role="listitem" className="is-online"><strong>{summary.online}</strong> terhubung</span>
      <span role="listitem" className="is-idle"><strong>{summary.idle}</strong> lambat</span>
      <span role="listitem" className="is-disconnected"><strong>{summary.disconnected}</strong> terputus</span>
      {summary.unknown > 0 && <span role="listitem" className="is-unknown"><strong>{summary.unknown}</strong> tanpa data</span>}
    </div>}

    {!room.is_live && <p className="live-monitor-history-note">Sesi sudah selesai. Buka room untuk melihat hasil lengkap dan rekap jawaban.</p>}

    {room.is_live && <section className="live-monitor-problems" aria-label={'Peserta bermasalah di ' + room.title}>
      <h3 className={room.problem_count ? 'has-problems' : undefined}>
        <Icon name={room.problem_count ? 'alert' : 'check'} />
        {room.problem_count ? room.problem_count + ' peserta perlu dicek' : 'Semua peserta terhubung'}
      </h3>
      {room.problems.length > 0 && <ul>
        {room.problems.slice(0, 6).map(person => <li key={person.id}>
          <strong>{person.name}</strong>
          <small>{person.class_name ?? 'Tanpa kelas'}</small>
          <ConnectionBadge connection={person.connection} idleMs={person.idle_ms} />
          <span className="live-monitor-problem-score">{person.score.toLocaleString('id-ID')} poin</span>
        </li>)}
        {room.problems.length > 6 && <li className="live-monitor-more">+{room.problems.length - 6} peserta lainnya</li>}
      </ul>}
    </section>}

    {room.events.length > 0 && <ol className="live-monitor-events" aria-label={'Kejadian terakhir ' + room.title}>
      {room.events.slice(0, 4).map(event => <li key={event.id} className={'is-' + event.event}>
        <span>{eventLabel(event.event)}{event.participant && ' · ' + event.participant.name}</span>
        <small>{event.age_ms == null ? '' : idleLabel(event.age_ms)}{event.reason && ' · ' + event.reason}{event.status_code != null && ' · HTTP ' + event.status_code}</small>
      </li>)}
    </ol>}

    <footer className="live-monitor-room-foot">
      <span>{room.is_live ? 'Pemantauan aktif' : 'Arsip sesi'}</span>
      <span>{room.is_live ? summary.online + '/' + summary.total + ' aktif' : 'Tidak dipantau lagi'}</span>
    </footer>
  </article>
}

export function LiveMonitorPage({ session }: { session: PlaySession }) {
  const [tab, setTab] = useState<MonitorTab>(initialTab)
  const changeTab = (next: MonitorTab) => {
    setTab(next)
    rememberTab(next)
  }
  const [filter, setFilter] = useState<'active' | 'recent' | 'all'>('active')
  const [data, setData] = useState<LiveRoomMonitor | null>(null)
  const [error, setError] = useState('')
  const [lastOk, setLastOk] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const fullscreen = useGameFullscreen()

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (tab !== 'arena') return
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
        const value = await liveApi.monitor(filter)
        if (!alive) return
        setData(value)
        setError('')
        setLastOk(Date.now())
      } catch {
        if (alive) setError('API monitor tidak merespons. Data terakhir tetap ditampilkan; periksa jaringan atau server.')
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
  }, [filter, tab])

  const apiHealthy = lastOk !== null && now - lastOk < 12_000 && !error
  const summary = data?.summary
  return <div className="live-monitor arcade-scrollbar">
    <header className="live-monitor-top">
      <div className="live-monitor-brand">
        <span aria-hidden="true"><Icon name="monitor" /></span>
        <div><h1>Monitor Kelas</h1><small>{session.name}</small></div>
      </div>
      <div className="live-monitor-clock"><strong>{new Date(now).toLocaleTimeString('id-ID')}</strong><span>{new Date(now).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      <div className="live-monitor-actions">
        <button className="ui-button" type="button" aria-label={fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'} onClick={() => { void fullscreen.toggle() }} disabled={fullscreen.pending}>
          <Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} /><span>{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</span>
        </button>
        <a className="ui-button" href="/?view=studio" aria-label="Studio"><Icon name="studio" /><span>Studio</span></a>
      </div>
    </header>

    <nav className="live-monitor-tabs" aria-label="Jenis monitor">
      <button type="button" className={tab === 'arena' ? 'is-active' : ''} aria-pressed={tab === 'arena'} onClick={() => changeTab('arena')}><Icon name="play" />Live Arena</button>
      <button type="button" className={tab === 'activity' ? 'is-active' : ''} aria-pressed={tab === 'activity'} onClick={() => changeTab('activity')}><Icon name="game" />Solo Arcade</button>
    </nav>

    {fullscreen.error && <p className="live-monitor-banner is-warning" role="alert">{fullscreen.error}</p>}

    {tab === 'activity' && <SoloActivityMonitor now={now} />}

    {tab === 'arena' && <>
    <section className="live-monitor-summary" aria-label="Ringkasan kelas">
      <div className="live-monitor-stat is-rooms"><span>Room dipantau</span><strong>{summary?.rooms ?? '—'}</strong></div>
      <div className="live-monitor-stat"><span>Peserta</span><strong>{summary?.total ?? '—'}</strong></div>
      <div className="live-monitor-stat is-online"><span>Terhubung</span><strong>{summary?.online ?? '—'}</strong></div>
      <div className="live-monitor-stat is-idle"><span>Lambat</span><strong>{summary?.idle ?? '—'}</strong></div>
      <div className="live-monitor-stat is-disconnected"><span>Terputus</span><strong>{summary?.disconnected ?? '—'}</strong></div>
    </section>

    <div className="live-monitor-toolbar">
      <nav className="live-monitor-filters" aria-label="Rentang monitor">
        {FILTERS.map(item => <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>)}
      </nav>
      <span className={'live-monitor-api ' + (apiHealthy ? 'is-ok' : 'is-bad')} role="status">
        <i aria-hidden="true" />{apiHealthy ? 'API terhubung' : lastOk ? 'Menyambung ulang…' : 'Menghubungkan…'}
        {data && <em>{data.health.query_ms} ms</em>}
      </span>
      <span className="live-monitor-refresh"><Icon name="refresh" />{lastOk ? 'Diperbarui ' + idleLabel(now - lastOk) : 'Memuat data…'}</span>
    </div>

    {error && <p className="live-monitor-banner is-error" role="alert">{error}</p>}

    {!data && !error && <p className="live-monitor-state" role="status">Memuat monitor kelas…</p>}
    {data && data.rooms.length === 0 && <section className="live-monitor-empty">
      <Icon name="monitor" />
      <h2>Belum ada room yang dipantau</h2>
      <p>{filter === 'active' ? 'Mulai sesi Live Arena dari layar guru. Room akan muncul di sini secara otomatis.' : 'Belum ada room pada rentang waktu ini.'}</p>
      <a className="ui-button ui-button-primary" href="/?game=live-arena"><Icon name="game" />Buka Live Arena</a>
    </section>}

    {data && data.rooms.length > 0 && <div className="live-monitor-grid">
      {data.rooms.map(room => <MonitorRoomCard key={room.id} room={room} />)}
    </div>}
    </>}
  </div>
}
