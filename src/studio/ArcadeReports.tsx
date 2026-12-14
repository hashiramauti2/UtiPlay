import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  arcadeApi,
  arcadeReportPath,
  type ArcadeAssessmentAttempt,
  type ArcadeAssessmentReport,
  type ArcadeAssessmentReportStudent,
  type ArcadeHistoryStatus,
  type ArcadeReportPackSummary,
  type ArcadeReportResponse,
  type ArcadeReportRun,
  type ArcadeReportStudent,
  type ArcadeRunDetail,
} from '../services/arcade-api'
import { ASSESSMENT_REVIEW_LABELS, ASSESSMENT_STATUS_LABELS, FLOW_LABELS, QUESTION_LABELS } from '../games/arcade/content'
import { describePackSchedule, formatScheduleDate, fromLocalDateTimeInput, toLocalDateTimeInput } from '../games/arcade/access-schedule'
import { ACCURACY_RULESET, formatActiveTime } from '../games/arcade/ranking-time'
import { StudioArchiveActions } from './StudioArchiveActions'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { GameDialog } from '../games/shared/GameDialog'
import { ArcadePackAccessDialog } from './ArcadePackAccessDialog'
import { reportDate } from './tournament-report-model'
import './tournament-reports.css'
import './arcade-reports.css'

const STATUS_LABELS: Record<ArcadeHistoryStatus, string> = {
  finished: 'Selesai',
  ongoing: 'Belum selesai',
  expired: 'Kedaluwarsa',
  abandoned: 'Dihentikan',
}

const QUESTION_STATUS_LABELS: Record<ArcadeRunDetail['items'][number]['status'], string> = {
  complete: 'Tuntas',
  incorrect: 'Belum tepat',
  timeout: 'Waktu habis',
  unanswered: 'Belum dikerjakan',
}

const VISIBILITY_LABELS: Record<string, string> = {
  public: 'Publik',
  unlisted: 'Tautan saja',
  private: 'Privat',
}

const PACK_STATUS_LABELS: Record<string, string> = {
  published: 'Terbit',
  draft: 'Draf',
  archived: 'Diarsipkan',
}

const SOURCE_LABELS: Record<string, string> = {
  uticlass: 'UtiClass',
  utiverse: 'Utiverse',
  google: 'Google',
  other: 'Akun lain',
}

const RUNS_PAGE_STEP = 50
const ACTIVITY_PAGE_STEP = 25
const WITA_OFFSET_MS = 8 * 60 * 60 * 1000

type ActivityRange = 'today' | '7d' | '30d' | 'all'

const ACTIVITY_RANGE_LABELS: Record<ActivityRange, string> = {
  today: 'Hari ini',
  '7d': '7 hari',
  '30d': '30 hari',
  all: 'Semua',
}

const ASSESSMENT_PHASE_LABELS: Record<string, string> = {
  pending: 'Menunggu',
  ready: 'Siap dikerjakan',
  playing: 'Sedang mengerjakan',
  'round-result': 'Sedang mengerjakan',
  finished: 'Selesai',
  expired: 'Waktu habis',
  abandoned: 'Dihentikan',
}

function witaDayIndex(ms: number): number {
  return Math.floor((ms + WITA_OFFSET_MS) / 86_400_000)
}

function withinActivityRange(iso: string, range: ActivityRange, nowMs: number): boolean {
  const ms = new Date(iso).getTime()
  if (!Number.isFinite(ms)) return false
  if (range === 'all') return true
  if (range === 'today') return witaDayIndex(ms) === witaDayIndex(nowMs)
  const days = range === '7d' ? 7 : 30
  return ms >= nowMs - days * 86_400_000
}

function relativeActivity(iso: string | null | undefined, nowMs: number): string {
  if (!iso) return ''
  const ms = nowMs - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return ''
  if (ms < 60_000) return 'baru saja'
  if (ms < 3_600_000) return `${Math.max(1, Math.floor(ms / 60_000))} menit lalu`
  if (ms < 86_400_000) return `${Math.floor(ms / 3_600_000)} jam lalu`
  const days = Math.floor(ms / 86_400_000)
  return days <= 7 ? `${days} hari lalu` : ''
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

export function ArcadeReports({ canAuthor }: { canAuthor: boolean }) {
  const params = new URLSearchParams(window.location.search)
  const packId = params.get('pack')
  if (!canAuthor) {
    return (
      <section className="studio-panel">
        <h2>Laporan Arcade</h2>
        <p>Laporan riwayat bermain siswa tersedia untuk akun guru di Studio.</p>
      </section>
    )
  }
  return packId ? <ArcadeReportDetail key={packId} packId={packId} /> : <ArcadeReportList />
}

function ArcadeReportList() {
  const [packs, setPacks] = useState<ArcadeReportPackSummary[]>([])
  const [meta, setMeta] = useState({ page: 1, last_page: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [archived, setArchived] = useState(false)
  const [scope, setScope] = useState<'all' | 'mine' | 'public'>('all')
  const [onlyWithRuns, setOnlyWithRuns] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const requestVersion = useRef(0)

  useEffect(() => {
    const version = ++requestVersion.current
    void arcadeApi
      .reports({ page, q: query, scope, onlyWithRuns: !archived && onlyWithRuns, archived })
      .then((result) => {
        if (version !== requestVersion.current) return
        setPacks(result.data)
        setMeta(result.meta)
        setError('')
      })
      .catch((problem) => {
        if (version === requestVersion.current) {
          setError(errorMessage(problem, 'Daftar laporan Arcade belum dapat dimuat.'))
        }
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false)
      })
    return () => {
      requestVersion.current = version + 1
    }
  }, [page, query, scope, onlyWithRuns, archived, attempt])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setPage(1)
    if (query === search.trim()) setAttempt((value) => value + 1)
    else setQuery(search.trim())
  }

  return (
    <div className="tr-page">
      <section className="studio-panel tr-library">
        <div className="tr-section-heading">
          <div>
            <h2>Riwayat siswa di Arcade</h2>
            <p>Lihat seluruh percobaan siswa (tidak dibatasi 50 besar leaderboard), jumlah main, perkembangan skor, dan ekspor Excel.</p>
          </div>
          <a className="studio-button" href="/?view=studio&game=arcade">
            <Icon name="game" />
            Kelola paket Arcade
          </a>
        </div>

        <div className="studio-archive-tabs" role="group" aria-label="Daftar laporan Arcade">
          <button type="button" className="studio-button" aria-pressed={!archived} onClick={() => { if (archived) { setLoading(true); setPage(1); setArchived(false) } }}>Paket aktif</button>
          <button type="button" className="studio-button" aria-pressed={archived} onClick={() => { if (!archived) { setLoading(true); setPage(1); setArchived(true) } }}>Arsip</button>
        </div>
        <form className="ar-list-filters" onSubmit={submit}>
          <label>
            <span>Cari paket atau mata pelajaran</span>
            <input
              type="search"
              maxLength={120}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Misalnya: Informatika, Sumpah Pemuda…"
            />
          </label>
          <label>
            <span id="ar-scope-label">Sumber paket</span>
            <select
              aria-labelledby="ar-scope-label"
              value={archived ? 'mine' : scope}
              disabled={archived}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setScope(event.target.value as 'all' | 'mine' | 'public')
              }}
            >
              <option value="all">Semua (Milik saya & publik)</option>
              <option value="mine">Paket saya saja</option>
              <option value="public">Paket publik saja</option>
            </select>
          </label>
          <label className="ar-checkbox">
            <input
              type="checkbox"
              checked={!archived && onlyWithRuns}
              disabled={archived}
              onChange={(event) => {
                setLoading(true)
                setPage(1)
                setOnlyWithRuns(event.target.checked)
              }}
            />
            <span>Hanya yang sudah dimainkan</span>
          </label>
          <button className="studio-button" type="submit">
            <Icon name="search" />
            Cari
          </button>
        </form>

        {error && (
          <p className="studio-error" role="alert">
            {error}{' '}
            <button
              type="button"
              className="studio-button"
              onClick={() => {
                setLoading(true)
                setAttempt((value) => value + 1)
              }}
            >
              Coba lagi
            </button>
          </p>
        )}

        {!loading && !error && packs.length === 0 && (
          <div className="tr-empty">
            <Icon name="game" />
            <h3>Belum ada paket Arcade yang cocok</h3>
            <p>Terbitkan paket di Studio Arcade atau ubah filter pencarian untuk melihat riwayat siswa.</p>
            <a className="studio-button" href="/?view=studio&game=arcade">
              Buka Studio Arcade
            </a>
          </div>
        )}

        <div className="tr-sessions">
          {packs.map((pack) => (
            <article className="tr-session" key={pack.id}>
              <span className="tr-session-icon">
                <Icon name="game" />
              </span>
              <div>
                <div className="tr-badges">
                  <span className={'tr-badge' + (pack.status === 'published' ? ' is-complete' : '')}>
                    {PACK_STATUS_LABELS[pack.status] ?? pack.status}
                    {pack.published_version != null ? ` · v${pack.published_version}` : ''}
                  </span>
                  <span className="tr-badge">{VISIBILITY_LABELS[pack.visibility] ?? pack.visibility}</span>
                  {pack.is_locked && <span className="tr-badge is-locked">Dikunci</span>}
                  <span className="tr-badge">{FLOW_LABELS[pack.mode] ?? pack.mode}</span>
                  {pack.attempt_limit != null && <span className="tr-badge">Maks {pack.attempt_limit}×</span>}
                  {pack.schedule_status && pack.schedule_status !== 'always' && (
                    <span className="tr-badge">{describePackSchedule(pack)}</span>
                  )}
                </div>
                <h3>
                  <a href={arcadeReportPath(pack.id)}>{pack.title}</a>
                </h3>
                <p>
                  {pack.subject} · {pack.questions_count} soal
                  {!pack.is_mine ? ` · oleh ${pack.owner_name}` : ''}
                </p>
                <small>
                  {pack.last_activity_at
                    ? `Aktivitas terakhir ${reportDate(pack.last_activity_at)}`
                    : 'Belum ada siswa yang memainkan paket ini'}
                </small>
              </div>
              <div className="tr-session-numbers">
                <strong>
                  {pack.students_count}
                  <small>siswa</small>
                </strong>
                <strong>
                  {pack.runs_count}
                  <small>kali main</small>
                </strong>
                <strong>
                  {pack.finished_count}
                  <small>selesai</small>
                </strong>
              </div>
              <div className="studio-archive-actions">
                <a className="studio-button" href={arcadeReportPath(pack.id)}>Buka laporan<Icon name="arrowRight" /></a>
                {pack.is_mine && <StudioArchiveActions title={pack.title} archived={pack.status === 'archived'} disabled={loading}
                  archiveMessage="akan diarsipkan juga dari daftar paket Arcade dan berhenti menerima putaran baru."
                  deleteMessage="beserta soal, riwayat putaran, dan hasil siswa akan dihapus permanen."
                  onArchive={value => value ? arcadeApi.archive(pack.id) : arcadeApi.restore(pack.id)}
                  onDelete={() => arcadeApi.deletePack(pack.id)}
                  onChanged={() => { setPage(1); setLoading(true); setAttempt(value => value + 1) }} />}
              </div>
            </article>
          ))}
        </div>

        {loading && <p role="status">Memuat daftar paket Arcade…</p>}

        {meta.last_page > 1 && (
          <nav className="ar-pagination" aria-label="Halaman daftar paket laporan Arcade">
            <button
              type="button"
              className="studio-button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setLoading(true)
                setPage((current) => current - 1)
              }}
            >
              <Icon name="arrowLeft" />
              Sebelumnya
            </button>
            <span>
              Halaman {meta.page} / {meta.last_page}
            </span>
            <button
              type="button"
              className="studio-button"
              disabled={page >= meta.last_page || loading}
              onClick={() => {
                setLoading(true)
                setPage((current) => current + 1)
              }}
            >
              Berikutnya
              <Icon name="arrowRight" />
            </button>
          </nav>
        )}
      </section>
    </div>
  )
}

function ArcadeReportDetail({ packId }: { packId: string }) {
  const [report, setReport] = useState<ArcadeReportResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [versionFilter, setVersionFilter] = useState<number | null>(null)
  const [classFilter, setClassFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sort, setSort] = useState<'attempts' | 'best_score' | 'latest' | 'name'>('attempts')
  const [runStatusFilter, setRunStatusFilter] = useState<'all' | ArcadeHistoryStatus>('all')
  const [hideNoiseRuns, setHideNoiseRuns] = useState(false)
  const [tab, setTab] = useState<'students' | 'runs'>('students')
  const [runsVisibleCount, setRunsVisibleCount] = useState(RUNS_PAGE_STEP)

  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [accessDialogOpen, setAccessDialogOpen] = useState(false)
  const [actionNotice, setActionNotice] = useState('')

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null)
  const [overrideBusy, setOverrideBusy] = useState(false)
  const [overrideError, setOverrideError] = useState('')
  const [overrideNotice, setOverrideNotice] = useState('')
  const [confirmExcuseRunId, setConfirmExcuseRunId] = useState<string | null>(null)
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null)
  const [runDetails, setRunDetails] = useState<Record<string, ArcadeRunDetail>>({})
  const [runDetailLoading, setRunDetailLoading] = useState<Record<string, boolean>>({})
  const [runDetailError, setRunDetailError] = useState<Record<string, string>>({})

  const studentDialog = useRef<HTMLDialogElement>(null)
  const runDialog = useRef<HTMLDialogElement>(null)
  const requestVersion = useRef(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== searchQuery) {
        setLoading(true)
        setSearchQuery(searchInput.trim())
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput, searchQuery])

  useEffect(() => {
    const version = ++requestVersion.current
    setLoading(true)
    void arcadeApi
      .report(packId, {
        version: versionFilter,
        className: classFilter || null,
        q: searchQuery,
        sort,
      })
      .then((data) => {
        if (version !== requestVersion.current) return
        setReport(data)
        setRunsVisibleCount(RUNS_PAGE_STEP)
        setError('')
      })
      .catch((problem) => {
        if (version === requestVersion.current) {
          setError(errorMessage(problem, 'Laporan Arcade belum dapat dimuat.'))
        }
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false)
      })
    return () => {
      requestVersion.current = version + 1
    }
  }, [packId, versionFilter, classFilter, searchQuery, sort, attempt])

  const selectedStudent = useMemo(() => {
    if (!report || 'config' in report || !selectedStudentId) return null
    return report.students.find((student) => student.user_id === selectedStudentId) ?? null
  }, [report, selectedStudentId])

  const studentRuns = useMemo(() => {
    if (!report || 'config' in report || !selectedStudent) return []
    return report.runs
      .filter((run) => run.user_id === selectedStudent.user_id)
      .sort((a, b) => a.attempt_number - b.attempt_number)
  }, [report, selectedStudent])

  const filteredRuns = useMemo(() => {
    if (!report || 'config' in report) return []
    return report.runs.filter((run) => {
      if (runStatusFilter !== 'all' && run.status !== runStatusFilter) return false
      if (hideNoiseRuns && (run.is_empty_ready || run.status === 'abandoned' || run.quota_excused)) return false
      return true
    })
  }, [report, runStatusFilter, hideNoiseRuns])

  const loadRunDetail = async (runId: string) => {
    if (runDetails[runId] || runDetailLoading[runId]) return
    setRunDetailLoading((current) => ({ ...current, [runId]: true }))
    setRunDetailError((current) => ({ ...current, [runId]: '' }))
    try {
      const detail = await arcadeApi.runReport(packId, runId)
      setRunDetails((current) => ({ ...current, [runId]: detail }))
    } catch (problem) {
      setRunDetailError((current) => ({
        ...current,
        [runId]: errorMessage(problem, 'Rincian soal belum dapat dimuat.'),
      }))
    } finally {
      setRunDetailLoading((current) => ({ ...current, [runId]: false }))
    }
  }

  const openStudentModal = (student: ArcadeReportStudent) => {
    setSelectedStudentId(student.user_id)
    setOverrideError('')
    setOverrideNotice('')
    setConfirmExcuseRunId(null)
    studentDialog.current?.showModal()
  }

  const runStudentOverride = async (
    student: ArcadeReportStudent,
    input: Parameters<typeof arcadeApi.overrideStudent>[2],
    successText: string,
  ) => {
    if (overrideBusy) return
    setOverrideBusy(true)
    setOverrideError('')
    setOverrideNotice('')
    try {
      await arcadeApi.overrideStudent(packId, student.user_id, input)
      setOverrideNotice(successText)
      setAttempt((value) => value + 1)
    } catch (problem) {
      setOverrideError(errorMessage(problem, 'Perubahan akses siswa belum dapat disimpan.'))
    } finally {
      setOverrideBusy(false)
    }
  }

  const excuseStudentRun = async (runId: string) => {
    if (overrideBusy) return
    setOverrideBusy(true)
    setOverrideError('')
    setOverrideNotice('')
    try {
      await arcadeApi.excuseRun(packId, runId, 'Dibebaskan guru dari laporan')
      setConfirmExcuseRunId(null)
      setOverrideNotice('Kuota sesi berhasil dibebaskan.')
      setAttempt((value) => value + 1)
    } catch (problem) {
      setOverrideError(errorMessage(problem, 'Sesi belum dapat dibebaskan dari kuota.'))
    } finally {
      setOverrideBusy(false)
    }
  }

  const openRunModal = (run: ArcadeReportRun) => {
    setSelectedRunId(run.id)
    runDialog.current?.showModal()
    void loadRunDetail(run.id)
  }

  const downloadExcel = async () => {
    if (!report || exporting) return
    setExporting(true)
    setExportError('')
    try {
      const { downloadArcadeWorkbook } = await import('./arcade-report-download')
      await downloadArcadeWorkbook(report)
    } catch (problem) {
      setExportError(errorMessage(problem, 'File Excel belum dapat disiapkan.'))
    } finally {
      setExporting(false)
    }
  }

  if (!report) {
    return (
      <section className="studio-panel tr-page">
        <a className="tr-back" href={arcadeReportPath()}>
          <Icon name="arrowLeft" />
          Semua paket Arcade
        </a>
        <h2>Laporan Arcade</h2>
        <p role={error ? 'alert' : 'status'}>{error || 'Memuat riwayat siswa…'}</p>
        {error && (
          <button
            type="button"
            className="studio-button"
            onClick={() => {
              setError('')
              setAttempt((value) => value + 1)
            }}
          >
            Coba lagi
          </button>
        )}
      </section>
    )
  }

  if (!report) return null

  if ('config' in report) {
    return <ArcadeAssessmentReportDetail report={report} packId={packId} exporting={exporting} exportError={exportError} actionNotice={actionNotice} onExport={() => { void downloadExcel() }} onRefresh={() => setAttempt((value) => value + 1)} onNotice={setActionNotice} />
  }

  const accuracyScoring = report.pack.ruleset === ACCURACY_RULESET
  const activeRunDetail = selectedRunId ? runDetails[selectedRunId] : undefined
  const activeRunLoading = selectedRunId ? !!runDetailLoading[selectedRunId] : false
  const activeRunError = selectedRunId ? runDetailError[selectedRunId] ?? '' : ''

  return (
    <div className="tr-page">
      <a className="tr-back" href={arcadeReportPath()}>
        <Icon name="arrowLeft" />
        Semua paket Arcade
      </a>

      <header className="tr-report-heading">
        <div>
          <div className="tr-badges">
            <span className="tr-badge">Arcade</span>
            <span className={'tr-badge' + (report.pack.status === 'published' ? ' is-complete' : '')}>
              {PACK_STATUS_LABELS[report.pack.status] ?? report.pack.status}
              {report.pack.published_version != null ? ` · v${report.pack.published_version}` : ''}
            </span>
            <span className="tr-badge">{FLOW_LABELS[report.pack.mode] ?? report.pack.mode}</span>
          </div>
          <h2>{report.pack.title}</h2>
          <p>
            {report.pack.subject}
            {!report.pack.is_mine ? ` · oleh ${report.pack.owner_name}` : ''}
          </p>
        </div>
        <div className="tr-heading-actions">
          <button
            type="button"
            className="studio-button studio-button-primary"
            disabled={exporting || loading}
            onClick={() => {
              void downloadExcel()
            }}
          >
            <Icon name="layers" />
            {exporting ? 'Menyiapkan Excel…' : 'Unduh Excel (.xlsx)'}
          </button>
          <button
            type="button"
            className="studio-button"
            disabled={loading}
            onClick={() => setAttempt((value) => value + 1)}
          >
            <Icon name="refresh" />
            Perbarui data
          </button>
          {report.pack.is_mine && (
            <a className="studio-button" href={`/?view=studio&game=arcade&pack=cloud:${encodeURIComponent(report.pack.id)}`}>
              Edit paket
            </a>
          )}
        </div>
      </header>

      {(report.pack.can_manage_access ||
        report.pack.attempt_limit != null ||
        (report.pack.schedule_status && report.pack.schedule_status !== 'always')) && (
        <div className="ar-report-access-bar">
          <div className="ar-report-access-pills">
            <span className="tr-badge">
              {report.pack.attempt_limit != null
                ? `Batas: ${report.pack.attempt_limit}× per akun`
                : 'Batas: Tidak dibatasi'}
            </span>
            <span className="tr-badge">Jadwal: {describePackSchedule(report.pack)}</span>
            <span className="tr-badge">{VISIBILITY_LABELS[report.pack.visibility] ?? report.pack.visibility}</span>
            {report.pack.is_locked && <span className="tr-badge is-locked">Dikunci sementara</span>}
          </div>
          {report.pack.can_manage_access && (
            <button type="button" className="studio-button" onClick={() => setAccessDialogOpen(true)}>
              <Icon name="clock" />
              Atur jadwal, kuota &amp; umum
            </button>
          )}
        </div>
      )}

      {actionNotice && (
        <p className="studio-notice" role="status">
          {actionNotice}
        </p>
      )}

      {error && (
        <p className="studio-error" role="alert">
          {error}
        </p>
      )}
      {exportError && (
        <p className="studio-error" role="alert">
          {exportError}
        </p>
      )}

      <section className="studio-panel">
        <div className="ar-filters">
          <label>
            <span>Cari siswa atau kelas</span>
            <input
              type="search"
              maxLength={120}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Nama siswa atau kelas…"
            />
          </label>
          <label>
            <span id="ar-class-label">Kelas</span>
            <select
              aria-labelledby="ar-class-label"
              value={classFilter}
              onChange={(event) => setClassFilter(event.target.value)}
            >
              <option value="">Semua kelas</option>
              {report.filters.classes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
              {report.filters.has_unassigned_class && <option value="__none__">Tanpa kelas</option>}
            </select>
          </label>
          <label>
            <span id="ar-version-label">Versi paket</span>
            <select
              aria-labelledby="ar-version-label"
              value={versionFilter ?? ''}
              onChange={(event) => setVersionFilter(event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">Semua versi ({report.pack.versions.reduce((sum, item) => sum + item.runs_count, 0)} main)</option>
              {report.pack.versions.map((item) => (
                <option key={item.number} value={item.number}>
                  Versi {item.number} ({item.runs_count} main · {item.students_count} siswa)
                </option>
              ))}
            </select>
          </label>
          <label>
            <span id="ar-sort-label">Urutkan siswa</span>
            <select
              aria-labelledby="ar-sort-label"
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
            >
              <option value="attempts">Terbanyak mencoba</option>
              <option value="best_score">Skor tertinggi</option>
              <option value="latest">Terbaru bermain</option>
              <option value="name">Nama A–Z</option>
            </select>
          </label>
        </div>
      </section>

      <section className="tr-metrics ar-metrics" aria-label="Ringkasan aktivitas Arcade">
        <article className="tr-accuracy">
          <span>Total bermain</span>
          <strong>{report.summary.total_runs.toLocaleString('id-ID')}</strong>
          <p>
            {report.summary.finished_runs} selesai · {report.summary.ongoing_runs} belum selesai ·{' '}
            {report.summary.expired_runs} kedaluwarsa
            {(report.summary.abandoned_runs ?? 0) > 0 ? ` · ${report.summary.abandoned_runs} dihentikan` : ''}
            {(report.summary.excused_runs ?? 0) > 0 ? ` · ${report.summary.excused_runs} bebas kuota` : ''}
          </p>
        </article>
        <article>
          <Icon name="users" />
          <strong>{report.summary.students_count.toLocaleString('id-ID')}</strong>
          <span>Siswa bermain ({report.summary.students_finished_count} selesai)</span>
        </article>
        <article>
          <Icon name="refresh" />
          <strong>{report.summary.avg_runs_per_student.toLocaleString('id-ID')}×</strong>
          <span>Rata-rata percobaan per siswa</span>
        </article>
        <article>
          <Icon name="trophy" />
          <strong>{report.summary.top_score != null ? report.summary.top_score.toLocaleString('id-ID') : '—'}</strong>
          <span>
            Skor tertinggi
            {report.summary.avg_best_score != null
              ? ` · Rata-rata terbaik ${report.summary.avg_best_score.toLocaleString('id-ID')}`
              : ''}
          </span>
        </article>
      </section>

      <nav className="tr-tabs" aria-label="Bagian laporan Arcade">
        <button
          type="button"
          className={tab === 'students' ? 'is-active' : ''}
          aria-pressed={tab === 'students'}
          onClick={() => setTab('students')}
        >
          Rekap Siswa ({report.students.length})
        </button>
        <button
          type="button"
          className={tab === 'runs' ? 'is-active' : ''}
          aria-pressed={tab === 'runs'}
          onClick={() => setTab('runs')}
        >
          Semua Riwayat Main ({report.runs.length})
        </button>
      </nav>

      {loading && <p role="status">Memperbarui data laporan…</p>}

      {tab === 'students' && (
        <section className="studio-panel">
          <div className="tr-section-heading">
            <div>
              <h2>Rekap percobaan per siswa</h2>
              <p>Menampilkan seluruh siswa tanpa batas 50 besar. Klik “Riwayat” untuk melihat setiap percobaan siswa dari awal hingga akhir.</p>
            </div>
          </div>

          {report.students.length === 0 ? (
            <div className="tr-empty">
              <Icon name="users" />
              <h3>Belum ada riwayat siswa yang cocok</h3>
              <p>Siswa yang bermain sambil login UtiClass/akun pada paket ini akan tercatat otomatis di sini.</p>
            </div>
          ) : (
            <div className="tr-table-scroll" tabIndex={0} role="region" aria-label="Tabel rekap bermain per siswa">
              <table className="tr-table">
                <thead>
                  <tr>
                    <th scope="col">Peringkat</th>
                    <th scope="col">Siswa &amp; Kelas</th>
                    <th scope="col">Total Main</th>
                    <th scope="col">Skor Terbaik</th>
                    <th scope="col">Perkembangan Skor</th>
                    <th scope="col">Terakhir Main</th>
                    <th scope="col">Rincian</th>
                  </tr>
                </thead>
                <tbody>
                  {report.students.map((student) => (
                    <tr key={student.user_id}>
                      <td>
                        <span className="tr-rank">{student.rank != null ? `#${student.rank}` : '—'}</span>
                      </td>
                      <th scope="row">
                        <strong>{student.name}</strong>
                        <small>
                          {student.class_name ?? 'Tanpa kelas'}
                          {student.account_source !== 'uticlass'
                            ? ` · ${SOURCE_LABELS[student.account_source] ?? student.account_source}`
                            : student.account_role !== 'student'
                              ? ` · ${student.account_role}`
                              : ''}
                        </small>
                      </th>
                      <td>
                        <span className="ar-attempts-pill">{student.total_runs}×</span>
                        <small className="ar-cell-sub">
                          {student.finished_runs} selesai · {student.ongoing_runs} proses
                          {(student.abandoned_runs ?? 0) > 0 ? ` · ${student.abandoned_runs} henti` : ''} ·{' '}
                          {student.expired_runs} habis
                        </small>
                        {(student.max_attempts != null || (student.extra_attempts ?? 0) > 0 || student.extended_until) && (
                          <small className="ar-cell-sub">
                            {student.max_attempts != null
                              ? `Kuota: ${student.used_attempts ?? student.total_runs}/${student.max_attempts}`
                              : ''}
                            {(student.extra_attempts ?? 0) > 0 ? ` (+${student.extra_attempts} ekstra)` : ''}
                            {student.extended_until
                              ? `${student.max_attempts != null || (student.extra_attempts ?? 0) > 0 ? ' · ' : ''}Susulan s/d ${formatScheduleDate(student.extended_until, true)}`
                              : ''}
                          </small>
                        )}
                      </td>
                      <td>
                        <strong>{student.best_score != null ? student.best_score.toLocaleString('id-ID') : '—'}</strong>
                        <small className="ar-cell-sub">
                          {student.best_completed_questions != null && student.best_questions_count != null
                            ? `${student.best_completed_questions}/${student.best_questions_count} tuntas`
                            : 'Belum ada yang selesai'}
                          {accuracyScoring && student.best_active_ms != null
                            ? ` · ${formatActiveTime(student.best_active_ms, true)}`
                            : ''}
                        </small>
                      </td>
                      <td>
                        {student.first_score != null && student.latest_score != null ? (
                          <>
                            <strong>
                              {student.first_score.toLocaleString('id-ID')} → {student.latest_score.toLocaleString('id-ID')}
                            </strong>
                            <small className="ar-cell-sub">
                              Rata-rata {student.avg_score != null ? student.avg_score.toLocaleString('id-ID') : '—'}
                            </small>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{reportDate(student.last_played_at)}</td>
                      <td>
                        <button
                          type="button"
                          className="studio-button"
                          aria-label={`Lihat riwayat ${student.name}`}
                          onClick={() => openStudentModal(student)}
                        >
                          Riwayat ({student.total_runs})
                          <Icon name="arrowUpRight" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'runs' && (
        <section className="studio-panel">
          <div className="tr-section-heading">
            <div>
              <h2>Log seluruh putaran bermain</h2>
              <p>Urutan terbaru di atas. Setiap baris adalah satu kali siswa menekan Mainkan pada paket ini.</p>
            </div>
            <div className="ar-runs-filter-tools">
              <label className="ar-checkbox">
                <input
                  type="checkbox"
                  checked={hideNoiseRuns}
                  onChange={(event) => {
                    setHideNoiseRuns(event.target.checked)
                    setRunsVisibleCount(RUNS_PAGE_STEP)
                  }}
                />
                <span>Sembunyikan sesi kosong / dibatalkan</span>
              </label>
              <label className="tr-inline-search">
                <span>Filter status</span>
                <select
                  value={runStatusFilter}
                  onChange={(event) => {
                    setRunStatusFilter(event.target.value as typeof runStatusFilter)
                    setRunsVisibleCount(RUNS_PAGE_STEP)
                  }}
                >
                  <option value="all">Semua status ({report.runs.length})</option>
                  <option value="finished">Selesai</option>
                  <option value="ongoing">Belum selesai</option>
                  <option value="abandoned">Dihentikan</option>
                  <option value="expired">Kedaluwarsa</option>
                </select>
              </label>
            </div>
          </div>

          {report.runs_truncated && (
            <p className="studio-notice">
              Menampilkan {report.runs.length.toLocaleString('id-ID')} dari {report.runs_total.toLocaleString('id-ID')} putaran terbaru. Gunakan filter kelas atau versi untuk melihat lebih spesifik.
            </p>
          )}

          {filteredRuns.length === 0 ? (
            <p className="studio-state">Tidak ada putaran yang sesuai dengan filter status ini.</p>
          ) : (
            <>
              <div className="tr-table-scroll" tabIndex={0} role="region" aria-label="Tabel riwayat putaran Arcade">
                <table className="tr-table">
                  <thead>
                    <tr>
                      <th scope="col">Waktu Mulai</th>
                      <th scope="col">Siswa &amp; Kelas</th>
                      <th scope="col">Percobaan</th>
                      <th scope="col">Status</th>
                      <th scope="col">Skor</th>
                      <th scope="col">Soal Tuntas</th>
                      <th scope="col">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRuns.slice(0, runsVisibleCount).map((run) => (
                      <tr key={run.id}>
                        <td>
                          <strong>{reportDate(run.created_at)}</strong>
                          <small className="ar-cell-sub">
                            v{run.version} · {FLOW_LABELS[run.mode] ?? run.mode}
                          </small>
                        </td>
                        <th scope="row">
                          <strong>{run.student_name}</strong>
                          <small>{run.class_name ?? 'Tanpa kelas'}</small>
                        </th>
                        <td>
                          #{run.attempt_number} <small className="ar-sub">dari {run.attempts_total}</small>
                        </td>
                        <td>
                          <span className={`ar-status-pill is-${run.status}`}>{STATUS_LABELS[run.status]}</span>
                          {run.quota_excused && (
                            <span className="ar-status-pill is-excused" title={run.quota_excuse_note ?? ''}>
                              Bebas kuota
                            </span>
                          )}
                          {run.is_empty_ready && (
                            <small className="ar-cell-sub">Belum mulai soal (tidak pakai kuota)</small>
                          )}
                        </td>
                        <td>
                          <strong>{run.score.toLocaleString('id-ID')}</strong>
                          {run.active_ms != null && (
                            <small className="ar-cell-sub">{formatActiveTime(run.active_ms, true)}</small>
                          )}
                        </td>
                        <td>
                          {run.completed_questions}/{run.questions_count}
                          <small className="ar-cell-sub">
                            {run.incorrect_questions} salah · {run.timed_out_questions} habis
                          </small>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="studio-button"
                            aria-label={`Rincian putaran ${run.student_name} ke-${run.attempt_number}`}
                            onClick={() => openRunModal(run)}
                          >
                            Rincian
                            <Icon name="arrowUpRight" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filteredRuns.length > runsVisibleCount && (
                <button
                  type="button"
                  className="studio-button tr-more"
                  onClick={() => setRunsVisibleCount((count) => count + RUNS_PAGE_STEP)}
                >
                  Tampilkan {Math.min(RUNS_PAGE_STEP, filteredRuns.length - runsVisibleCount)} riwayat berikutnya
                </button>
              )}
            </>
          )}
        </section>
      )}

      <dialog
        ref={studentDialog}
        className="tr-participant-dialog arcade-scrollbar"
        aria-labelledby="ar-student-modal-title"
        onClose={() => {
          setSelectedStudentId(null)
          setConfirmExcuseRunId(null)
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) studentDialog.current?.close()
        }}
      >
        <header>
          <div>
            <span className="section-kicker">Riwayat percobaan siswa</span>
            <h2 id="ar-student-modal-title">{selectedStudent?.name ?? 'Siswa'}</h2>
            <p>
              {selectedStudent?.class_name ?? 'Tanpa kelas'} · {selectedStudent?.total_runs ?? 0}× bermain (
              {selectedStudent?.finished_runs ?? 0} selesai)
            </p>
          </div>
          <button
            type="button"
            className="studio-button"
            aria-label="Tutup riwayat siswa"
            onClick={() => studentDialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>

        {selectedStudent && (
          <>
            <div className="ar-student-summary">
              <span>
                Peringkat paket: <strong>{selectedStudent.rank != null ? `#${selectedStudent.rank}` : '—'}</strong>
              </span>
              <span>
                Skor terbaik:{' '}
                <strong>{selectedStudent.best_score != null ? selectedStudent.best_score.toLocaleString('id-ID') : '—'}</strong>
              </span>
              <span>
                Awal → Akhir:{' '}
                <strong>
                  {selectedStudent.first_score != null && selectedStudent.latest_score != null
                    ? `${selectedStudent.first_score.toLocaleString('id-ID')} → ${selectedStudent.latest_score.toLocaleString('id-ID')}`
                    : '—'}
                </strong>
              </span>
              <span>
                Rata-rata:{' '}
                <strong>{selectedStudent.avg_score != null ? selectedStudent.avg_score.toLocaleString('id-ID') : '—'}</strong>
              </span>
              {selectedStudent.max_attempts != null && (
                <span>
                  Kuota kesempatan:{' '}
                  <strong>
                    {selectedStudent.used_attempts ?? selectedStudent.total_runs}/{selectedStudent.max_attempts}×
                  </strong>
                  {' '}(sisa {selectedStudent.remaining_attempts ?? 0})
                </span>
              )}
            </div>

            {report.pack.can_manage_access &&
              (report.pack.attempt_limit != null ||
                report.pack.closes_at != null ||
                (selectedStudent.extra_attempts ?? 0) > 0 ||
                selectedStudent.extended_until != null) && (
                <div className="ar-override-controls">
                  {report.pack.attempt_limit != null && (
                    <button
                      type="button"
                      className="studio-button"
                      disabled={overrideBusy}
                      onClick={() => {
                        void runStudentOverride(
                          selectedStudent,
                          { extra_attempts_delta: 1 },
                          `+1 kesempatan ditambahkan untuk ${selectedStudent.name}.`,
                        )
                      }}
                    >
                      <Icon name="plus" />
                      +1 Kesempatan
                    </button>
                  )}
                  {(selectedStudent.extra_attempts ?? 0) > 0 && (
                    <button
                      type="button"
                      className="studio-button"
                      disabled={overrideBusy}
                      onClick={() => {
                        void runStudentOverride(
                          selectedStudent,
                          { extra_attempts_delta: -1 },
                          `1 kesempatan ekstra dikurangi dari ${selectedStudent.name}.`,
                        )
                      }}
                    >
                      -1 Ekstra (saat ini +{selectedStudent.extra_attempts})
                    </button>
                  )}
                  {(report.pack.closes_at != null || selectedStudent.extended_until != null) && (
                    <button
                      type="button"
                      className="studio-button"
                      disabled={overrideBusy}
                      onClick={() => {
                        void runStudentOverride(
                          selectedStudent,
                          { extend_hours: 24 },
                          `Akses susulan +24 jam dibuka untuk ${selectedStudent.name}.`,
                        )
                      }}
                    >
                      <Icon name="clock" />
                      Buka susulan +24 jam
                    </button>
                  )}
                  {selectedStudent.extended_until && (
                    <button
                      type="button"
                      className="studio-button"
                      disabled={overrideBusy}
                      onClick={() => {
                        void runStudentOverride(
                          selectedStudent,
                          { clear_extension: true },
                          `Perpanjangan susulan ${selectedStudent.name} ditutup.`,
                        )
                      }}
                    >
                      Tutup susulan ({formatScheduleDate(selectedStudent.extended_until, true)})
                    </button>
                  )}
                  {(selectedStudent.extra_attempts ?? 0) > 0 || selectedStudent.extended_until ? (
                    <p className="ar-override-note">
                      {(selectedStudent.extra_attempts ?? 0) > 0
                        ? `Ekstra guru: +${selectedStudent.extra_attempts}×`
                        : ''}
                      {(selectedStudent.extra_attempts ?? 0) > 0 && selectedStudent.extended_until ? ' · ' : ''}
                      {selectedStudent.extended_until
                        ? `Susulan aktif sampai ${formatScheduleDate(selectedStudent.extended_until)}`
                        : ''}
                    </p>
                  ) : null}
                </div>
              )}

            {overrideNotice && (
              <p className="studio-notice" role="status">
                {overrideNotice}
              </p>
            )}
            {overrideError && (
              <p className="studio-error" role="alert">
                {overrideError}
              </p>
            )}

            {studentRuns.map((run) => {
              const detail = runDetails[run.id]
              const detailBusy = !!runDetailLoading[run.id]
              const detailProblem = runDetailError[run.id]
              const canExcuse =
                !!report.pack.can_manage_access &&
                run.status !== 'finished' &&
                !run.quota_excused &&
                !run.is_empty_ready
              const confirmingExcuse = confirmExcuseRunId === run.id
              return (
                <article className="ar-attempt-card" key={run.id}>
                  <div className="ar-attempt-head">
                    <div>
                      <span className={`ar-status-pill is-${run.status}`}>{STATUS_LABELS[run.status]}</span>
                      {run.quota_excused && (
                        <span className="ar-status-pill is-excused">
                          Bebas kuota{run.quota_excuse_note ? ` · ${run.quota_excuse_note}` : ''}
                        </span>
                      )}
                      <h3>
                        Percobaan ke-{run.attempt_number} · v{run.version} ({FLOW_LABELS[run.mode] ?? run.mode})
                      </h3>
                      <p>
                        Mulai {reportDate(run.created_at)}
                        {run.finished_at ? ` · Selesai ${reportDate(run.finished_at)}` : ''}
                        {!run.finished_at && run.abandoned_at ? ` · Dihentikan ${reportDate(run.abandoned_at)}` : ''}
                      </p>
                    </div>
                    <div className="ar-attempt-score">
                      <strong>{run.score.toLocaleString('id-ID')} poin</strong>
                      {run.active_ms != null && <small>{formatActiveTime(run.active_ms, true)}</small>}
                    </div>
                  </div>
                  <div className="ar-attempt-meta">
                    <span>
                      {run.completed_questions}/{run.questions_count} tuntas · {run.incorrect_questions} belum tepat ·{' '}
                      {run.timed_out_questions} waktu habis
                    </span>
                    <div className="ar-attempt-actions">
                      {canExcuse && !confirmingExcuse && (
                        <button
                          type="button"
                          className="studio-button"
                          disabled={overrideBusy}
                          onClick={() => setConfirmExcuseRunId(run.id)}
                        >
                          Bebaskan sesi
                        </button>
                      )}
                      {confirmingExcuse && (
                        <>
                          <button
                            type="button"
                            className="studio-button studio-button-primary"
                            disabled={overrideBusy}
                            onClick={() => {
                              void excuseStudentRun(run.id)
                            }}
                          >
                            {overrideBusy ? 'Memproses…' : 'Ya, bebaskan kuota'}
                          </button>
                          <button
                            type="button"
                            className="studio-button"
                            disabled={overrideBusy}
                            onClick={() => setConfirmExcuseRunId(null)}
                          >
                            Batal
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="studio-button"
                        disabled={detailBusy}
                        onClick={() => {
                          if (detail) {
                            setRunDetails((current) => {
                              const copy = { ...current }
                              delete copy[run.id]
                              return copy
                            })
                          } else {
                            void loadRunDetail(run.id)
                          }
                        }}
                      >
                        {detailBusy ? 'Memuat soal…' : detail ? 'Sembunyikan soal' : 'Lihat rincian soal'}
                      </button>
                    </div>
                  </div>
                  {detailProblem && (
                    <p className="studio-error" role="alert">
                      {detailProblem}
                    </p>
                  )}
                  {detail && <RunQuestionsList detail={detail} />}
                </article>
              )
            })}
          </>
        )}
      </dialog>

      <dialog
        ref={runDialog}
        className="tr-participant-dialog arcade-scrollbar"
        aria-labelledby="ar-run-modal-title"
        onClose={() => setSelectedRunId(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) runDialog.current?.close()
        }}
      >
        <header>
          <div>
            <span className="section-kicker">Rincian jawaban putaran</span>
            <h2 id="ar-run-modal-title">
              {activeRunDetail ? `${activeRunDetail.student.name} · ${activeRunDetail.run.score} poin` : 'Memuat rincian…'}
            </h2>
            {activeRunDetail && (
              <p>
                {activeRunDetail.student.class_name ?? 'Tanpa kelas'} · Versi {activeRunDetail.run.version} ·{' '}
                {STATUS_LABELS[activeRunDetail.run.status]}
              </p>
            )}
          </div>
          <button
            type="button"
            className="studio-button"
            aria-label="Tutup rincian putaran"
            onClick={() => runDialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </header>

        {activeRunLoading && <p role="status">Memuat jawaban tiap soal…</p>}
        {activeRunError && (
          <p className="studio-error" role="alert">
            {activeRunError}
          </p>
        )}
        {activeRunDetail && <RunQuestionsList detail={activeRunDetail} />}
      </dialog>

      <ArcadePackAccessDialog
        pack={accessDialogOpen ? report.pack : null}
        onClose={() => setAccessDialogOpen(false)}
        onSaved={(updated) => {
          setAccessDialogOpen(false)
          setActionNotice(`Pengaturan akses “${updated.title}” diperbarui.`)
          setAttempt((value) => value + 1)
        }}
        onDuplicated={(copy) => {
          setAccessDialogOpen(false)
          window.location.href = `/?view=studio&game=arcade&pack=cloud:${encodeURIComponent(copy.id)}`
        }}
      />
    </div>
  )
}

function ArcadeAssessmentReportDetail({
  report,
  packId,
  exporting,
  exportError,
  actionNotice,
  onExport,
  onRefresh,
  onNotice,
}: {
  report: ArcadeAssessmentReport
  packId: string
  exporting: boolean
  exportError: string
  actionNotice: string
  onExport: () => void
  onRefresh: () => void
  onNotice: (notice: string) => void
}) {
  const { confirm } = useUi()
  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [attemptFilter, setAttemptFilter] = useState('all')
  const [activityRange, setActivityRange] = useState<ActivityRange>('all')
  const [logRange, setLogRange] = useState<ActivityRange>('today')
  const [studentSort, setStudentSort] = useState<'class' | 'latest'>('class')
  const [logVisibleCount, setLogVisibleCount] = useState(ACTIVITY_PAGE_STEP)
  const [selected, setSelected] = useState<ArcadeAssessmentReportStudent | null>(null)
  const [remedialTarget, setRemedialTarget] = useState<ArcadeAssessmentReportStudent | null>(null)
  const [extensionTarget, setExtensionTarget] = useState<ArcadeAssessmentReportStudent | null>(null)
  const [excuseTarget, setExcuseTarget] = useState<{ student: ArcadeAssessmentReportStudent; attempt: ArcadeAssessmentAttempt } | null>(null)
  const [excuseNote, setExcuseNote] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [remedialVersion, setRemedialVersion] = useState(report.pack.published_version ?? report.pack.versions?.[0]?.number ?? 1)
  const [remedialPack, setRemedialPack] = useState('')
  const [remedialOpens, setRemedialOpens] = useState(() => toLocalDateTimeInput(new Date().toISOString()) ?? '')
  const [remedialCloses, setRemedialCloses] = useState(() => toLocalDateTimeInput(new Date(Date.now() + 7 * 86400000).toISOString()) ?? '')
  const [remedialNote, setRemedialNote] = useState('')
  const [extraAttempts, setExtraAttempts] = useState(0)
  const [extendHours, setExtendHours] = useState(24)
  const [clearExtension, setClearExtension] = useState(false)

  const nowMs = Date.now()
  const students = useMemo(() => {
    const query = search.trim().toLowerCase()
    const filtered = report.students.filter((student) => {
      if (query && !student.name.toLowerCase().includes(query) && !student.class_name.toLowerCase().includes(query)) return false
      if (classFilter && student.class_name !== classFilter) return false
      if (statusFilter !== 'all' && student.status !== statusFilter) return false
      if (attemptFilter === 'none' && student.used_attempts !== 0) return false
      if (attemptFilter === 'used' && student.used_attempts === 0) return false
      if (attemptFilter === 'full' && (student.max_attempts == null || student.used_attempts < student.max_attempts)) return false
      if (activityRange !== 'all' && !withinActivityRange(student.last_activity_at ?? '', activityRange, nowMs)) return false
      return true
    })
    if (studentSort === 'latest') {
      return [...filtered].sort((a, b) => {
        const left = a.last_activity_at ? new Date(a.last_activity_at).getTime() : 0
        const right = b.last_activity_at ? new Date(b.last_activity_at).getTime() : 0
        return right - left
      })
    }
    return filtered
  }, [report.students, search, classFilter, statusFilter, attemptFilter, activityRange, studentSort, nowMs])

  const activityLog = useMemo(() => {
    const runs = report.runs ?? []
    return runs.filter((run) => withinActivityRange(run.started_at, logRange, nowMs))
  }, [report.runs, logRange, nowMs])

  const studentForRun = (participantId: string) => report.students.find((student) => student.participant_id === participantId)

  const openRemedial = (student: ArcadeAssessmentReportStudent) => {
    setError('')
    setRemedialPack('')
    setRemedialVersion(report.pack.published_version ?? report.pack.versions?.[0]?.number ?? 1)
    setRemedialOpens(toLocalDateTimeInput(new Date().toISOString()) ?? '')
    setRemedialCloses(toLocalDateTimeInput(new Date(Date.now() + 7 * 86400000).toISOString()) ?? '')
    setRemedialNote('')
    setRemedialTarget(student)
  }

  const submitRemedial = async () => {
    if (!remedialTarget || busy) return
    setBusy(true)
    setError('')
    try {
      await arcadeApi.assignRemedial(packId, remedialTarget.participant_id, {
        ...(remedialPack ? { source_pack_id: remedialPack } : {}),
        ...(remedialPack ? {} : { version: remedialVersion }),
        opens_at: fromLocalDateTimeInput(remedialOpens),
        closes_at: fromLocalDateTimeInput(remedialCloses),
        note: remedialNote.trim() || null,
      })
      setRemedialTarget(null)
      onNotice(`Remedial dibuka untuk ${remedialTarget.name}.`)
      onRefresh()
    } catch (problem) {
      setError(errorMessage(problem, 'Remedial belum dapat dibuka.'))
    } finally {
      setBusy(false)
    }
  }

  const submitExtension = async () => {
    if (!extensionTarget || busy) return
    const currentExtra = extensionTarget.extra_attempts ?? 0
    const nextExtra = Number.isFinite(extraAttempts)
      ? Math.max(0, Math.min(20, Math.trunc(extraAttempts)))
      : currentExtra
    const extraDelta = nextExtra - currentExtra
    setBusy(true)
    setError('')
    try {
      await arcadeApi.extendAssessmentParticipant(packId, extensionTarget.participant_id, {
        ...(extraDelta !== 0 ? { extra_attempts_delta: extraDelta } : {}),
        ...(clearExtension ? { clear_extension: true } : extendHours ? { extend_hours: extendHours } : {}),
      })
      setExtensionTarget(null)
      onNotice(`Susulan ${extensionTarget.name} diperbarui.`)
      onRefresh()
    } catch (problem) {
      setError(errorMessage(problem, 'Susulan belum dapat disimpan.'))
    } finally {
      setBusy(false)
    }
  }

  const submitExcuse = async () => {
    if (!excuseTarget || busy) return
    const note = excuseNote.trim()
    if (!note) {
      setError('Tulis alasan pemulihan sebelum membatalkan percobaan.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await arcadeApi.excuseRun(packId, excuseTarget.attempt.id, note)
      setExcuseTarget(null)
      setExcuseNote('')
      onNotice(`Percobaan ${excuseTarget.student.name} dibatalkan dan satu kuota dikembalikan.`)
      onRefresh()
    } catch (problem) {
      setError(errorMessage(problem, 'Percobaan belum dapat dibatalkan.'))
    } finally {
      setBusy(false)
    }
  }

  const attemptsOf = (student: ArcadeAssessmentReportStudent): ArcadeAssessmentAttempt[] => [...student.attempts, ...student.remedial.attempts]

  const deleteResults = async (student: ArcadeAssessmentReportStudent) => {
    const revision = student.results_revision
    if (!revision || busy || !await confirm({
      title: `Hapus hasil ${student.name}?`,
      message: report.config.standalone_remedial
        ? `Semua jawaban dan nilai remedial siswa ini di paket “${report.pack.title}” akan dihapus permanen. Kuota percobaan dikembalikan.`
        : `Semua jawaban dan nilai asesmen siswa ini di paket “${report.pack.title}”, termasuk susulan dan remedial, akan dihapus permanen. Hasilnya hilang dari Papan Rekor dan kuota percobaan dikembalikan.`,
      confirmLabel: 'Hapus permanen',
      danger: true,
    })) return

    setBusy(true)
    setError('')
    onNotice('')
    try {
      await arcadeApi.deleteAssessmentResults(packId, student.participant_id, revision)
      onNotice(`Hasil ${student.name} di paket ini sudah dihapus.`)
      onRefresh()
    } catch (problem) {
      setError(errorMessage(problem, 'Hasil siswa belum dapat dihapus.'))
    } finally {
      setBusy(false)
    }
  }

  const releaseSession = async (student: ArcadeAssessmentReportStudent) => {
    const session = student.ongoing_session
    if (!session || busy || !await confirm({
      title: `Lepaskan sesi ${student.name}?`,
      message: 'Siswa dapat melanjutkan percobaan dari perangkat lain. Jawaban tersimpan dan timer tetap berjalan.',
      confirmLabel: 'Lepaskan sesi',
    })) return
    setBusy(true)
    setSessionError('')
    try {
      await arcadeApi.releaseAssessmentSession(packId, session.run_id, session.revision)
      onNotice(`Sesi ${student.name} dilepas. Siswa dapat melanjutkan dari perangkat lain.`)
      onRefresh()
    } catch (problem) {
      setSessionError(errorMessage(problem, 'Sesi belum dapat dilepas.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="tr-page">
      <a className="tr-back" href={arcadeReportPath()}>
        <Icon name="arrowLeft" />
        Semua paket Arcade
      </a>

      <header className="tr-report-heading">
        <div>
          <div className="tr-badges">
            <span className="tr-badge">Arcade</span>
            <span className="tr-badge">Asesmen</span>
            <span className="tr-badge is-complete">v{report.pack.published_version ?? '—'}</span>
          </div>
          <h2>{report.pack.title}</h2>
          <p>{report.config.standalone_remedial ? 'Laporan Remedial Mandiri' : 'Laporan Asesmen'} · target ketuntasan {report.config.passing_score} · {ASSESSMENT_REVIEW_LABELS[report.config.review]}</p>
        </div>
        <div className="tr-heading-actions">
          <button type="button" className="studio-button studio-button-primary" disabled={exporting} onClick={onExport}>
            <Icon name="layers" />
            {exporting ? 'Menyiapkan Excel…' : 'Unduh Excel (.xlsx)'}
          </button>
          <button type="button" className="studio-button" onClick={onRefresh}>
            <Icon name="refresh" />
            Perbarui data
          </button>
          <a className="studio-button" href={`/?view=studio&game=arcade&pack=cloud:${encodeURIComponent(report.pack.id)}`}>
            Edit paket
          </a>
        </div>
      </header>

      {actionNotice && <p className="studio-notice" role="status">{actionNotice}</p>}
      {sessionError && <p className="studio-notice is-error" role="alert">{sessionError}</p>}
      {(error || exportError) && <p className="studio-error" role="alert">{error || exportError}</p>}

      <section className="tr-metrics ar-metrics" aria-label="Ringkasan Asesmen">
        <article className="tr-accuracy">
          <span>Total peserta</span>
          <strong>{report.summary.participants.toLocaleString('id-ID')}</strong>
          <p>{report.summary.not_started} belum mengerjakan · {report.summary.in_progress} berjalan</p>
        </article>
        <article>
          <Icon name="check" />
          <strong>{report.summary.passed.toLocaleString('id-ID')}</strong>
          <span>Tuntas</span>
        </article>
        <article>
          <Icon name="alert" />
          <strong>{report.summary.failed.toLocaleString('id-ID')}</strong>
          <span>Belum tuntas</span>
        </article>
        <article>
          <Icon name="refresh" />
          <strong>{report.summary.passed_remedial.toLocaleString('id-ID')}</strong>
          <span>Tuntas lewat remedial</span>
        </article>
      </section>

      <section className="studio-panel">
        <div className="ar-filters">
          <label>
            <span>Cari siswa</span>
            <input type="search" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nama atau kelas…" />
          </label>
          <label>
            <span>Kelas</span>
            <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
              <option value="">Semua kelas</option>
              {report.classes.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label>
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">Semua status</option>
              {['not_started', 'in_progress', 'passed', 'failed', 'remedial_available', 'passed_remedial'].map((status) => <option key={status} value={status}>{ASSESSMENT_STATUS_LABELS[status] ?? status}</option>)}
            </select>
          </label>
          <label>
            <span>Percobaan</span>
            <select value={attemptFilter} onChange={(event) => setAttemptFilter(event.target.value)}>
              <option value="all">Semua</option>
              <option value="none">Belum ada</option>
              <option value="used">Sudah ada</option>
              <option value="full">Kuota habis</option>
            </select>
          </label>
          <label>
            <span>Aktivitas</span>
            <select value={activityRange} onChange={(event) => setActivityRange(event.target.value as ActivityRange)}>
              {(['all', 'today', '7d', '30d'] as ActivityRange[]).map((range) => <option key={range} value={range}>{range === 'all' ? 'Semua waktu' : ACTIVITY_RANGE_LABELS[range]}</option>)}
            </select>
          </label>
          <label>
            <span>Urutkan</span>
            <select value={studentSort} onChange={(event) => setStudentSort(event.target.value as typeof studentSort)}>
              <option value="class">Kelas &amp; nama</option>
              <option value="latest">Aktivitas terbaru</option>
            </select>
          </label>
        </div>
      </section>

      <section className="studio-panel ar-activity">
        <div className="tr-section-heading">
          <div>
            <h2>Aktivitas terbaru ({activityLog.length})</h2>
            <p>Semua percobaan asesmen, termasuk remedial dan susulan, urut dari yang paling baru. Cocok untuk mengecek siapa yang baru mengerjakan hari ini.</p>
          </div>
          <div className="ar-activity-range" role="group" aria-label="Rentang aktivitas">
            {(['today', '7d', '30d', 'all'] as ActivityRange[]).map((range) => (
              <button
                key={range}
                type="button"
                className={logRange === range ? 'is-active' : ''}
                aria-pressed={logRange === range}
                onClick={() => {
                  setLogRange(range)
                  setLogVisibleCount(ACTIVITY_PAGE_STEP)
                }}
              >
                {ACTIVITY_RANGE_LABELS[range]}
              </button>
            ))}
          </div>
        </div>
        {report.runs == null ? (
          <p className="studio-notice">Log aktivitas belum tersedia. Perbarui data untuk memuat log terbaru.</p>
        ) : activityLog.length === 0 ? (
          <div className="tr-empty"><Icon name="clock" /><h3>Belum ada aktivitas</h3><p>Tidak ada percobaan asesmen pada rentang {ACTIVITY_RANGE_LABELS[logRange].toLowerCase()}.</p></div>
        ) : (
          <>
            <div className="tr-table-scroll" tabIndex={0} role="region" aria-label="Tabel aktivitas terbaru Asesmen">
              <table className="tr-table ar-log-table">
                <thead>
                  <tr><th scope="col">Waktu</th><th scope="col">Siswa &amp; Kelas</th><th scope="col">Percobaan</th><th scope="col">Status</th><th scope="col">Nilai</th></tr>
                </thead>
                <tbody>
                  {activityLog.slice(0, logVisibleCount).map((run) => (
                    <tr key={run.id}>
                      <td data-label="Waktu">
                        <strong>{reportDate(run.started_at)}</strong>
                        {relativeActivity(run.started_at, nowMs) && <small className="ar-cell-sub">{relativeActivity(run.started_at, nowMs)}</small>}
                      </td>
                      <th scope="row" data-label="Siswa">
                        {studentForRun(run.participant_id) ? (
                          <button
                            type="button"
                            className="ar-log-student"
                            aria-label={`Buka rincian ${run.name}`}
                            onClick={() => {
                              const student = studentForRun(run.participant_id)
                              if (student) {
                                setError('')
                                setSelected(student)
                              }
                            }}
                          >
                            <strong>{run.name}</strong>
                            <small>{run.class_name || 'Tanpa kelas'}</small>
                          </button>
                        ) : (
                          <>
                            <strong>{run.name}</strong>
                            <small>{run.class_name || 'Tanpa kelas'}</small>
                          </>
                        )}
                      </th>
                      <td data-label="Percobaan">
                        <span className={`ar-kind-pill${run.kind === 'remedial' ? ' is-remedial' : ''}`}>{run.kind === 'remedial' ? 'Remedial' : 'Utama'}</span>
                        <small className="ar-cell-sub">ke-{run.attempt_number}</small>
                      </td>
                      <td data-label="Status">
                        <span className={`ar-status-pill is-${run.phase === 'playing' || run.phase === 'round-result' ? 'ongoing' : run.phase}`}>{ASSESSMENT_PHASE_LABELS[run.phase] ?? run.phase}</span>
                        {run.excused && <span className="ar-status-pill is-excused">Bebas kuota</span>}
                      </td>
                      <td data-label="Nilai">
                        <strong>{run.score.toLocaleString('id-ID')}</strong>
                        <small className="ar-cell-sub">
                          {run.correct_count}/{run.questions_total} benar{run.active_ms != null ? ` · ${formatActiveTime(run.active_ms, true)}` : ''}
                        </small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {report.runs_truncated && <p className="studio-notice">Log dipotong pada 5.000 percobaan terbaru.</p>}
            {activityLog.length > logVisibleCount && (
              <button type="button" className="studio-button tr-more" onClick={() => setLogVisibleCount((count) => count + ACTIVITY_PAGE_STEP)}>
                Tampilkan {Math.min(ACTIVITY_PAGE_STEP, activityLog.length - logVisibleCount)} aktivitas berikutnya
              </button>
            )}
          </>
        )}
      </section>

      <section className="studio-panel">
        <div className="tr-section-heading">
          <div>
            <h2>Rekap peserta ({students.length}/{report.students.length})</h2>
            <p>{report.config.standalone_remedial ? 'Nilai ujian asal dan nilai remedial terakhir dicatat untuk siswa yang dipilih.' : 'Seluruh roster kelas terpilih, termasuk siswa yang belum mengerjakan. Nilai utama adalah rata-rata semua percobaan sah.'}</p>
          </div>
        </div>
        {students.length === 0 ? (
          <div className="tr-empty"><Icon name="users" /><h3>Tidak ada peserta yang cocok</h3><p>Ubah filter kelas atau status untuk melihat peserta lain.</p></div>
        ) : (
          <div className="tr-table-scroll" tabIndex={0} role="region" aria-label="Tabel rekap Asesmen">
            <table className="tr-table">
              <thead><tr><th scope="col">Nama &amp; Kelas</th><th scope="col">Status</th><th scope="col">{report.config.standalone_remedial ? 'Nilai Ujian Asal' : 'Nilai Akhir'}</th><th scope="col">Percobaan</th><th scope="col">Terakhir aktif</th><th scope="col">{report.config.standalone_remedial ? 'Nilai Remedial Terakhir' : 'Remedial'}</th><th scope="col">Tindakan</th></tr></thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.participant_id}>
                    <th scope="row"><strong>{student.name}</strong><small>{student.class_name || 'Tanpa kelas'}</small></th>
                    <td><span className={`am-assess-status ${student.status === 'passed' || student.status === 'passed_remedial' ? 'is-passed' : student.status === 'failed' ? 'is-failed' : student.status === 'remedial_available' ? 'is-remedial' : 'is-progress'}`}>{ASSESSMENT_STATUS_LABELS[student.status] ?? student.status}</span></td>
                    <td><strong>{(report.config.standalone_remedial ? student.external_exam_score : student.average)?.toLocaleString('id-ID') ?? '—'}</strong>{!report.config.standalone_remedial && <small className="ar-cell-sub">Target {student.passing_score} · awal {student.first_score ?? '—'}</small>}</td>
                    <td><span className="ar-attempts-pill">{student.used_attempts}{student.max_attempts != null ? `/${student.max_attempts}` : ''}×</span>{student.extended_until && <small className="ar-cell-sub">Susulan s.d. {formatScheduleDate(student.extended_until, true)}</small>}</td>
                    <td>
                      {student.last_activity_at ? (
                        <>
                          <strong>{reportDate(student.last_activity_at)}</strong>
                          <small className="ar-cell-sub">
                            {student.last_remedial_at && student.last_main_at && student.last_remedial_at > student.last_main_at
                              ? 'Remedial terakhir'
                              : 'Percobaan utama terakhir'}
                            {relativeActivity(student.last_activity_at, nowMs) ? ` · ${relativeActivity(student.last_activity_at, nowMs)}` : ''}
                          </small>
                        </>
                      ) : <span className="ar-cell-sub">Belum pernah</span>}
                    </td>
                    <td>{report.config.standalone_remedial ? <strong>{student.latest_score?.toLocaleString('id-ID') ?? '—'}</strong> : student.remedial.assigned ? <><strong>{student.remedial.score ?? '—'}</strong><small className="ar-cell-sub">{student.remedial.attempts.length ? 'Sudah dikerjakan' : 'Ditugaskan'}</small></> : <span className="ar-cell-sub">Belum</span>}</td>
                    <td>
                      <div className="ar-row-actions">
                        <button type="button" className="studio-button" onClick={() => setSelected(student)}>Rincian</button>
                        {student.ongoing_session && <button type="button" className="studio-button" disabled={busy} onClick={() => void releaseSession(student)}>Lepaskan sesi</button>}
                        {student.can_assign_remedial && <button type="button" className="studio-button studio-button-primary" onClick={() => openRemedial(student)}>Buka Remedial</button>}
                        {student.can_extend && <button type="button" className="studio-button" onClick={() => { setError(''); setExtraAttempts(student.extra_attempts ?? 0); setExtendHours(24); setClearExtension(false); setExtensionTarget(student) }}>Susulan</button>}
                        {student.results_revision && <button type="button" className="studio-button studio-button-danger" disabled={busy} onClick={() => void deleteResults(student)}>Hapus hasil</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && <GameDialog title={`Rincian ${selected.name}`} onClose={() => setSelected(null)}>
        <div className="am-assess-detail">
          <p><strong>{selected.class_name || 'Tanpa kelas'}</strong> · {ASSESSMENT_STATUS_LABELS[selected.status] ?? selected.status} · {report.config.standalone_remedial ? `ujian asal ${selected.external_exam_score?.toLocaleString('id-ID') ?? '—'} · remedial terakhir ${selected.latest_score?.toLocaleString('id-ID') ?? '—'}` : `nilai akhir ${selected.average?.toLocaleString('id-ID') ?? '—'}`} / target {selected.passing_score}</p>
          <p>{report.config.standalone_remedial ? 'Percobaan remedial' : 'Percobaan utama'} {selected.used_attempts}{selected.max_attempts != null ? `/${selected.max_attempts}` : ''} · sisa {selected.remaining_attempts ?? 'tanpa batas'}{selected.extended_until ? ` · susulan sampai ${formatScheduleDate(selected.extended_until, true)}` : ''}</p>
          {attemptsOf(selected).length === 0 ? <p>Belum ada percobaan.</p> : <ol className="am-round-list">{attemptsOf(selected).map((attempt) => {
            const canExcuse = !attempt.excused && ['finished', 'expired', 'abandoned'].includes(attempt.phase)
            return <li key={attempt.id}>
              <span className="am-number">{attempt.kind === 'remedial' ? 'R' : attempt.number}</span>
              <div>
                <strong>{attempt.score}/100 · {attempt.correct_count}/{attempt.questions_total} benar</strong>
                <p>{attempt.phase} · {attempt.active_ms ? formatActiveTime(attempt.active_ms, true) : '—'}{attempt.excused ? ' · bebas kuota' : ''}</p>
              </div>
              {attempt.excused ? <strong>Bebas kuota</strong> : canExcuse ? <button type="button" className="studio-button" disabled={busy} onClick={() => { setExcuseTarget({ student: selected, attempt }); setExcuseNote(''); setError(''); setSelected(null) }}>Batalkan</button> : <strong>{attempt.review_available ? 'Pembahasan tersedia' : 'Terkunci'}</strong>}
            </li>
          })}</ol>}
          {selected.remedial.assigned && <p>Remedial: {selected.remedial.attempts.length ? `nilai ${selected.remedial.score ?? '—'}` : 'ditugaskan'} · {selected.remedial.opens_at ? formatScheduleDate(selected.remedial.opens_at, true) : 'segera'} – {selected.remedial.closes_at ? formatScheduleDate(selected.remedial.closes_at, true) : 'tanpa tenggat'}{selected.remedial.note ? ` · ${selected.remedial.note}` : ''}</p>}
        </div>
      </GameDialog>}

      {remedialTarget && <GameDialog title={`Buka remedial · ${remedialTarget.name}`} onClose={() => setRemedialTarget(null)}>
        <div className="am-assess-dialog">
          <p>Nilai utama {remedialTarget.average?.toLocaleString('id-ID') ?? '—'} di bawah target {remedialTarget.passing_score}. Pilih set soal remedial yang berbeda dari set utama.</p>
          <div className="studio-field"><label htmlFor="assessment-remedial-pack">Set soal remedial</label>
            <select id="assessment-remedial-pack" value={remedialPack} onChange={(event) => setRemedialPack(event.target.value)}>
              <option value="">Paket ini</option>
              {(report.remedial_packs ?? []).map((pack) => <option key={pack.id} value={pack.id}>{pack.title}</option>)}
            </select>
          </div>
          <div className="studio-field"><label htmlFor="assessment-remedial-version">Versi soal remedial</label>{remedialPack ? <input id="assessment-remedial-version" value={report.remedial_packs?.find((pack) => pack.id === remedialPack)?.published_version ?? ''} readOnly /> : report.pack.versions?.length ? <select id="assessment-remedial-version" value={remedialVersion} onChange={(event) => setRemedialVersion(Number(event.target.value))}>{report.pack.versions.map((version) => <option key={version.number} value={version.number}>Versi {version.number} · {version.questions_count} soal{version.number === report.pack.published_version ? ' (terbit)' : ''}</option>)}</select> : <input id="assessment-remedial-version" type="number" min={1} value={remedialVersion} onChange={(event) => setRemedialVersion(event.target.valueAsNumber)} />}</div>
          <div className="studio-field-row">
            <div className="studio-field"><label htmlFor="assessment-remedial-opens">Dibuka</label><input id="assessment-remedial-opens" type="datetime-local" value={remedialOpens} onChange={(event) => setRemedialOpens(event.target.value)} /></div>
            <div className="studio-field"><label htmlFor="assessment-remedial-closes">Ditutup</label><input id="assessment-remedial-closes" type="datetime-local" value={remedialCloses} onChange={(event) => setRemedialCloses(event.target.value)} /></div>
          </div>
          <div className="studio-field"><label htmlFor="assessment-remedial-note">Catatan untuk siswa (opsional)</label><input id="assessment-remedial-note" maxLength={240} value={remedialNote} onChange={(event) => setRemedialNote(event.target.value)} /></div>
          <div className="ar-row-actions">
            <button type="button" className="studio-button" disabled={busy} onClick={() => setRemedialTarget(null)}>Batal</button>
            <button type="button" className="studio-button studio-button-primary" disabled={busy} onClick={() => { void submitRemedial() }}>{busy ? 'Menyimpan…' : 'Buka remedial'}</button>
          </div>
        </div>
      </GameDialog>}

      {extensionTarget && <GameDialog title={`Susulan · ${extensionTarget.name}`} onClose={() => setExtensionTarget(null)}>
        <div className="am-assess-dialog">
          <p>Atur total tambahan kesempatan dan perpanjangan waktu akses. Hasil sah sebelumnya tetap masuk rata-rata.</p>
          <p className="ar-override-note">
            Tambahan kesempatan saat ini: +{extensionTarget.extra_attempts ?? 0}× · batas dasar {extensionTarget.attempt_limit ?? 'tanpa batas'}× · maksimal percobaan {extensionTarget.max_attempts ?? 'tanpa batas'}×
          </p>
          <div className="studio-field">
            <label htmlFor="assessment-extension-attempts">Total tambahan kesempatan</label>
            <input id="assessment-extension-attempts" type="number" min={0} max={20} value={extraAttempts} onChange={(event) => setExtraAttempts(event.target.valueAsNumber)} />
            <p className="studio-help">Isi 0 untuk menghapus semua tambahan kesempatan. Nilai ini adalah total tambahan, bukan tambahan baru, sehingga menyimpan ulang tidak menambah kuota.</p>
            {(extensionTarget.extra_attempts ?? 0) > 0 && <button type="button" className="studio-button" disabled={busy} onClick={() => setExtraAttempts(0)}>Hapus semua tambahan kesempatan</button>}
          </div>
          <div className="studio-field"><label htmlFor="assessment-extension-hours">Perpanjang akses (jam)</label><input id="assessment-extension-hours" type="number" min={1} max={720} disabled={clearExtension} value={extendHours} onChange={(event) => setExtendHours(event.target.valueAsNumber)} /></div>
          <label><input type="checkbox" checked={clearExtension} onChange={(event) => setClearExtension(event.target.checked)} />Hapus perpanjangan waktu akses (tidak mengurangi kesempatan)</label>
          <div className="ar-row-actions">
            <button type="button" className="studio-button" disabled={busy} onClick={() => setExtensionTarget(null)}>Batal</button>
            <button type="button" className="studio-button studio-button-primary" disabled={busy} onClick={() => { void submitExtension() }}>{busy ? 'Menyimpan…' : 'Simpan susulan'}</button>
          </div>
        </div>
      </GameDialog>}

      {excuseTarget && <GameDialog title={`Batalkan percobaan · ${excuseTarget.student.name}`} onClose={() => setExcuseTarget(null)}>
        <div className="am-assess-dialog">
          <p>Percobaan {excuseTarget.attempt.kind === 'remedial' ? 'remedial' : `utama ${excuseTarget.attempt.number}`} bernilai <strong>{excuseTarget.attempt.score}/100</strong> akan dibatalkan. Satu kuota dikembalikan, {report.config.standalone_remedial ? 'nilai diambil dari percobaan sah terakhir yang tersisa,' : 'kontribusinya dihapus dari rata-rata dan Papan Rekor,'} dan siswa dapat mencoba lagi.</p>
          <div className="studio-field">
            <label htmlFor="assessment-excuse-note">Alasan pemulihan (wajib)</label>
            <textarea id="assessment-excuse-note" rows={3} maxLength={240} value={excuseNote} onChange={(event) => setExcuseNote(event.target.value)} placeholder="Contoh: koneksi terputus di lab sekolah" />
          </div>
          <div className="ar-row-actions">
            <button type="button" className="studio-button" disabled={busy} onClick={() => setExcuseTarget(null)}>Batal</button>
            <button type="button" className="studio-button studio-button-primary" disabled={busy || !excuseNote.trim()} onClick={() => { void submitExcuse() }}>{busy ? 'Menyimpan…' : 'Batalkan & kembalikan kuota'}</button>
          </div>
        </div>
      </GameDialog>}
    </div>
  )
}

function RunQuestionsList({ detail }: { detail: ArcadeRunDetail }) {
  return (
    <div className="ar-attempt-questions">
      {detail.items.map((item) => (
        <article className="ar-question-row" key={item.id}>
          <div className="ar-question-row-top">
            <span>
              Soal {item.index} · {QUESTION_LABELS[item.type] ?? item.type}
            </span>
            <strong
              className={
                'tr-answer-state ' +
                (item.status === 'complete' ? 'is-benar' : item.status === 'incorrect' ? 'is-salah' : '')
              }
            >
              {QUESTION_STATUS_LABELS[item.status]} · +{item.score} poin
            </strong>
          </div>
          <h4>{item.title}</h4>
          {item.prompt && <p>{item.prompt}</p>}
          {item.submitted && (
            <p>
              Jawaban siswa: <strong>{item.submitted}</strong>
            </p>
          )}
          {item.correct_answer && (
            <p>
              Kunci: <strong>{item.correct_answer}</strong>
            </p>
          )}
          {item.explanation && <p>{item.explanation}</p>}
        </article>
      ))}
    </div>
  )
}
