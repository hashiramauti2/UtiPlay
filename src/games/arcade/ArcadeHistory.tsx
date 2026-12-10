import { useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeHistoryResponse, type ArcadeHistoryStatus } from '../../services/arcade-api'
import { PlayApiError, playLoginUrl } from '../../services/play-api'
import { Icon } from '../../ui/Icon'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { FLOW_LABELS, type ArcadeFlow } from './content'
import './arcade-history.css'
import { ArcadeTrainingTarget } from './ArcadeTrainingTarget'

type Filters = { page: number; mode: '' | ArcadeFlow['mode']; status: '' | ArcadeHistoryStatus; search: string }
const STATUS_LABELS: Record<ArcadeHistoryStatus, string> = {
  finished: 'Selesai',
  ongoing: 'Belum selesai',
  expired: 'Kedaluwarsa',
  abandoned: 'Dihentikan',
}
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
function initialFilters(): Filters {
  const params = new URLSearchParams(window.location.search)
  const mode = params.get('historyMode') ?? ''
  const status = params.get('historyStatus') ?? ''
  const page = Number(params.get('historyPage') ?? 1)
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    mode: Object.hasOwn(FLOW_LABELS, mode) ? mode as ArcadeFlow['mode'] : '',
    status: Object.hasOwn(STATUS_LABELS, status) ? status as ArcadeHistoryStatus : '',
    search: (params.get('historySearch') ?? '').slice(0, 120),
  }
}

export function ArcadeHistory({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string, review: boolean) => void }) {
  const [filters, setFilters] = useState(initialFilters)
  const [search, setSearch] = useState(filters.search)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ data: ArcadeHistoryResponse | null; loading: boolean; error: string; login: boolean }>({ data: null, loading: true, error: '', login: false })
  const heading = useRef<HTMLHeadingElement>(null)
  const change = (values: Partial<Filters>) => {
    setFilters(current => ({ ...current, page: 1, ...values }))
    setState(current => ({ ...current, loading: true, error: '' }))
  }
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    let active = true
    void arcadeApi.history(filters.page, filters.mode, filters.status, filters.search)
      .then(data => { if (active) setState({ data, loading: false, error: '', login: false }) })
      .catch(error => { if (active) setState({ data: null, loading: false, login: error instanceof PlayApiError && error.status === 401, error: error instanceof PlayApiError && error.status === 403 ? 'Akunmu belum dapat membuka riwayat belajar.' : 'Riwayat belum dapat dimuat. Periksa koneksi lalu coba lagi.' }) })
    return () => { active = false }
  }, [filters, attempt])
  useEffect(() => {
    if (search === filters.search) return
    const timer = window.setTimeout(() => {
      setFilters(current => ({ ...current, search, page: 1 }))
      setState(current => ({ ...current, loading: true, error: '' }))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [search, filters.search])
  useEffect(() => {
    const url = new URL(window.location.href)
    for (const [key, value] of Object.entries({ historyMode: filters.mode, historyStatus: filters.status, historySearch: filters.search, historyPage: filters.page > 1 ? String(filters.page) : '' })) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }, [filters])
  const summary = state.data?.summary
  return <section className="am-history am-hub-width" aria-labelledby="arcade-history-title">
    <button type="button" className="ui-button am-history-back" onClick={onBack}><Icon name="arrowLeft" />Kembali ke Arcade</button>
    <header className="am-history-heading"><div><span className="ws-eyebrow"><Icon name="spark" />Arcade · Perjalanan belajarmu</span><h1 id="arcade-history-title" ref={heading} tabIndex={-1}>Riwayat belajar</h1><p>Mainnya selesai, belajarnya lanjut!</p><span className="am-history-intro">Skor, jawaban, dan pembahasanmu tersimpan di sini. Pilih putaran selesai untuk belajar lagi.</span></div><div className="am-history-hero-art" aria-hidden="true"><ArcadeCoverArt cover={{ preset: 'controller' }} /><span><Icon name="check" />Progres tersimpan</span></div></header>
    {summary && <dl className="am-history-totals" aria-label="Ringkasan riwayat belajar">{([
      ['Semua putaran', summary.total, 'layers'], ['Selesai', summary.finished, 'trophy'], ['Belum selesai', summary.ongoing, 'play'], ['Kedaluwarsa', summary.expired, 'clock'],
    ] as const).map(([label, value, icon]) => <div key={label}><dt><Icon name={icon} />{label}</dt><dd>{value.toLocaleString('id-ID')}</dd></div>)}</dl>}
    <div className="am-history-filters">
      <div className="studio-field"><label htmlFor="history-search">Cari paket dalam riwayat</label><input id="history-search" type="search" maxLength={120} placeholder="Nama paket…" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <div className="studio-field"><label htmlFor="history-mode">Mode yang dimainkan</label><select id="history-mode" value={filters.mode} onChange={event => change({ mode: event.target.value as Filters['mode'] })}><option value="">Semua mode</option>{Object.entries(FLOW_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
      <div className="studio-field"><label htmlFor="history-status">Status putaran</label><select id="history-status" value={filters.status} onChange={event => change({ status: event.target.value as Filters['status'] })}><option value="">Semua status</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    </div>
    {state.loading ? <p className="am-history-state" role="status">Memuat riwayat belajar…</p> : state.login ? <div className="am-history-state"><h2>Masuk untuk melihat perjalanan belajarmu</h2><p>Riwayat tersimpan pada akun yang kamu gunakan saat bermain.</p><a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk ke UtiPlay</a></div> : state.error ? <div className="am-history-state"><p role="alert">{state.error}</p><button type="button" className="ui-button" onClick={() => { setState(current => ({ ...current, loading: true, error: '' })); setAttempt(value => value + 1) }}>Coba lagi</button></div> : state.data && <>
      <p className="am-history-note">Riwayat ini mencatat putaran Arcade yang dimainkan dengan akunmu. Skor dibandingkan pada paket, versi, dan mode yang sama. Contoh dan pratinjau lokal tidak masuk riwayat.</p>
      {state.data.data.length === 0 ? <div className="am-history-state"><Icon name="clock" /><h2>{summary?.total ? 'Belum ada putaran yang cocok' : 'Perjalananmu dimulai di sini'}</h2><p>{summary?.total ? 'Coba nama paket, mode, atau status yang lain.' : 'Mainkan tantangan Arcade dengan akunmu, lalu hasilnya akan muncul di sini.'}</p></div> : <ol className="am-history-list" aria-label="Riwayat putaran Arcade">{state.data.data.map(entry => <li key={entry.id}>
        <article className={'am-history-card is-' + entry.status} aria-labelledby={'history-' + entry.id}>
          <div className="am-history-card-top"><span className="am-history-mode" data-mode={entry.mode}><Icon name={entry.mode === 'sprint' ? 'bolt' : entry.mode === 'staged' ? 'layers' : 'game'} />{FLOW_LABELS[entry.mode]}</span><div className="am-history-card-badges"><span className={'am-history-status is-' + entry.status}><Icon name={entry.status === 'finished' ? 'check' : entry.status === 'ongoing' ? 'play' : entry.status === 'abandoned' ? 'close' : 'clock'} />{STATUS_LABELS[entry.status]}</span>{entry.quota_excused && <span className="am-history-excused">Kuota dibebaskan</span>}{entry.is_teacher_preview && <span className="am-history-excused">Uji coba guru</span>}</div></div>
          <h2 id={'history-' + entry.id}>{entry.title}</h2><p className="am-history-meta">{entry.subject} · Versi {entry.version} · Mulai <time dateTime={entry.created_at}>{dateFormat.format(new Date(entry.created_at))}</time></p>
          {entry.finished_at && <p className="am-history-meta">Selesai <time dateTime={entry.finished_at}>{dateFormat.format(new Date(entry.finished_at))}</time></p>}
          {!entry.finished_at && entry.abandoned_at && <p className="am-history-meta">Dihentikan <time dateTime={entry.abandoned_at}>{dateFormat.format(new Date(entry.abandoned_at))}</time></p>}
          {(entry.mode !== 'assessment' || entry.status !== 'ongoing') && <dl className="am-history-metrics"><div><dt>{entry.status === 'finished' ? 'Skor putaran' : 'Skor sementara'}</dt><dd>{entry.score.toLocaleString('id-ID')} <small>{entry.mode === 'assessment' ? '/100' : 'poin'}</small></dd></div><div><dt>Soal tuntas</dt><dd>{entry.completed_questions}<small> / {entry.questions_count}</small></dd></div></dl>}
          <div className="am-history-progress"><progress value={entry.settled_questions} max={Math.max(1, entry.questions_count)} aria-label={`Progres putaran ${entry.title}`} /><span>{entry.settled_questions}/{entry.questions_count} soal tercatat</span></div>
          {(entry.mode !== 'assessment' || entry.status !== 'ongoing') && <p className="am-history-breakdown">{entry.incorrect_questions} belum tepat · {entry.timed_out_questions} waktu habis · {Math.max(0, entry.questions_count - entry.settled_questions)} belum dikerjakan</p>}
          {entry.status === 'finished' && <ArcadeTrainingTarget completed={entry.completed_questions} total={entry.questions_count} compact />}
          <button type="button" className="am-history-open" onClick={() => onOpen(entry.id, entry.status === 'finished' && entry.mode !== 'assessment')}><Icon name={entry.status === 'ongoing' ? 'play' : 'grid'} />{entry.status === 'finished' ? (entry.mode === 'assessment' ? 'Lihat hasil' : 'Lihat hasil & pembahasan') : entry.status === 'ongoing' ? 'Lanjutkan putaran' : 'Lihat hasil sementara'}<Icon name="arrowRight" /></button>{entry.status === 'finished' && entry.mode !== 'assessment' && <p className="am-history-revisit">Jawabanmu · Kunci & pembahasan · Poin per soal</p>}
        </article>
      </li>)}</ol>}
      {state.data.meta.last_page > 1 && <nav className="am-history-pagination" aria-label="Halaman riwayat belajar"><button type="button" className="ui-button" disabled={filters.page <= 1} onClick={() => change({ page: filters.page - 1 })}><Icon name="arrowLeft" />Sebelumnya</button><span aria-live="polite">Halaman {state.data.meta.page} / {state.data.meta.last_page}</span><button type="button" className="ui-button" disabled={filters.page >= state.data.meta.last_page} onClick={() => change({ page: filters.page + 1 })}>Berikutnya<Icon name="arrowRight" /></button></nav>}
    </>}
  </section>
}
