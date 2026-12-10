import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { mysteryBoardApi, mysteryBoardError, type MysteryBoardMatchSummary } from '../services/mystery-board-api'
import { Icon } from '../ui/Icon'
import './mystery-board-studio.css'

const ReportModal = lazy(async () => {
  const [module] = await Promise.all([
    import('../games/papan-kuis/MysteryBoardReportModal'),
    import('../games/papan-kuis/quiz-board.css'),
  ])
  return { default: module.MysteryBoardReportModal }
})

const STATUS_LABELS: Record<MysteryBoardMatchSummary['status'], string> = {
  ready: 'Siap dimainkan',
  active: 'Berjalan',
  paused: 'Dijeda',
  finished: 'Selesai',
  cancelled: 'Dibatalkan',
}

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function MysteryBoardReports() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [rows, setRows] = useState<MysteryBoardMatchSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [reportId, setReportId] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let current = true
    setError('')
    setLoading(true)
    const timer = window.setTimeout(() => {
      mysteryBoardApi.matches({ q: search, status })
        .then((data) => { if (current) setRows(data.filter((row) => row.turns_played > 0 || row.status === 'finished')) })
        .catch((err) => { if (current) setError(mysteryBoardError(err)) })
        .finally(() => { if (current) setLoading(false) })
    }, search ? 250 : 0)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [search, status, retry])

  const closeReport = () => {
    dialog.current?.close()
    setReportId(null)
    trigger.current?.focus()
  }

  return <section className="studio-panel" aria-labelledby="mb-reports-title">
    <div className="studio-panel-heading">
      <h2 id="mb-reports-title">Hasil sesi Mystery Board</h2>
      <a href="/?view=studio&game=mystery-board" className="studio-button"><Icon name="grid" />Preset Mystery Board</a>
    </div>
    <div className="studio-field-row">
      <div className="studio-field">
        <label htmlFor="mb-report-search">Cari sesi</label>
        <input id="mb-report-search" type="search" maxLength={120} placeholder="Nama sesi atau kelas" value={search} onChange={(event) => setSearch(event.target.value)} />
      </div>
      <div className="studio-field">
        <label htmlFor="mb-report-status">Status sesi</label>
        <select id="mb-report-status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">Semua hasil</option>
          <option value="finished">Selesai</option>
          <option value="active">Berjalan</option>
          <option value="paused">Dijeda</option>
        </select>
      </div>
    </div>
    {loading && <p className="studio-state" role="status">Memuat hasil sesi…</p>}
    {error && <div className="studio-state"><p role="alert">{error}</p><button className="studio-button" onClick={() => setRetry(retry + 1)}>Coba lagi</button></div>}
    {!loading && !error && (rows.length === 0 ? <p className="studio-state">Belum ada hasil sesi yang cocok.</p> : (
      <ul className="studio-pack-list">
        {rows.map((row) => <li className="studio-pack-card" key={row.id}>
          <div className="studio-pack-main">
            <h3>{row.title}</h3>
            <p className="studio-pack-meta">{[row.class_name, row.bank?.title, STATUS_LABELS[row.status], row.finished_at ? dateFormat.format(new Date(row.finished_at)) : null].filter(Boolean).join(' · ')}</p>
            <p className="studio-pack-meta">{row.team_count} tim · {row.turns_played} giliran</p>
          </div>
          <button type="button" className="studio-button" aria-label={`Buka hasil ${row.title}`} onClick={(event) => {
            trigger.current = event.currentTarget
            setReportId(row.id)
            dialog.current?.showModal()
          }}><Icon name="trophy" />Buka hasil</button>
        </li>)}
      </ul>
    ))}
    <dialog ref={dialog} className="mb-studio-report" aria-label="Laporan Mystery Board" onCancel={(event) => { event.preventDefault(); closeReport() }}>
      {reportId && <Suspense fallback={<p className="mb-studio-report-loading" role="status">Memuat laporan…</p>}>
        <ReportModal matchId={reportId} onClose={closeReport} embedded />
      </Suspense>}
    </dialog>
  </section>
}
