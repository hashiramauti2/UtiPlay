import { useEffect, useState } from 'react'
import {
  arcadeApi,
  type ArcadeAssessmentAccess,
  type ArcadeAssessmentSummary,
  type ArcadeAssessmentIdentity,
} from '../../services/arcade-api'
import { PlayApiError, playLoginUrl } from '../../services/play-api'
import { ArcadeStage } from './ArcadeStage'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover } from './covers'
import { ASSESSMENT_STATUS_LABELS, FLOW_LABELS } from './content'
import { describePackSchedule, formatScheduleDate } from './access-schedule'
import { Icon } from '../../ui/Icon'
import './arcade-assessments.css'

function statusClass(status: string): string {
  if (status === 'passed' || status === 'passed_remedial') return 'is-passed'
  if (status === 'failed') return 'is-failed'
  if (status === 'remedial_available') return 'is-remedial'
  if (status === 'in_progress') return 'is-progress'
  return 'is-idle'
}

function accessSummary(access: ArcadeAssessmentAccess): string {
  if (access.used_attempts === 0 && access.status === 'not_started') return 'Belum ada percobaan'
  return `${access.used_attempts}${access.max_attempts != null ? `/${access.max_attempts}` : ''} percobaan`
}

export function ArcadeAssessments({ onBack, onHistory, onOpenRun }: { onBack: () => void; onHistory: () => void; onOpenRun: (runId: string, review?: boolean) => void }) {
  const [identity, setIdentity] = useState<ArcadeAssessmentIdentity | null>(null)
  const [assessments, setAssessments] = useState<ArcadeAssessmentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    void arcadeApi
      .assessments()
      .then((payload) => {
        if (!active) return
        setIdentity(payload.identity)
        setAssessments(payload.assessments)
        setError('')
        setLogin(false)
      })
      .catch((problem) => {
        if (!active) return
        if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
        else setError(problem instanceof Error ? problem.message : 'Asesmen belum dapat dimuat.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [attempt])

  const open = async (pack: ArcadeAssessmentSummary) => {
    const access = pack.my_access
    if (access.ongoing_run) { onOpenRun(access.ongoing_run.id); return }
    if (access.ready_run_id) { onOpenRun(access.ready_run_id); return }
    if (!access.can_start_new && !access.can_start_remedial) return
    setBusyId(pack.id)
    setError('')
    try {
      const run = await arcadeApi.createRun(pack.id, crypto.randomUUID(), pack.version)
      onOpenRun(run.id)
    } catch (problem) {
      if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
      else setError(problem instanceof Error ? problem.message : 'Percobaan belum dapat dimulai.')
      setAttempt((value) => value + 1)
    } finally {
      setBusyId(null)
    }
  }

  if (login) {
    return <ArcadeStage onBack={onBack} label="Asesmen Saya">
      <section className="am-assess-gate">
        <Icon name="shield" />
        <h1>Masuk lewat UtiClass</h1>
        <p>Asesmen hanya dapat dibuka oleh siswa yang terdaftar. Masuk dengan akun UtiClass sekolahmu, lalu kembali ke halaman ini.</p>
        <a className="am-launch-play" href={playLoginUrl()}>Masuk UtiClass<Icon name="arrowRight" /></a>
      </section>
    </ArcadeStage>
  }

  return <ArcadeStage onBack={onBack} onHistory={onHistory} backLabel="Semua tantangan" label="Asesmen Saya">
    <section className="am-assess-head">
      <span className="am-assess-eyebrow"><Icon name="shield" />Asesmen Saya</span>
      <h1>Asesmen kelas</h1>
      <p>Paket dari guru untuk kelasmu. Nilai akhir adalah rata-rata semua percobaan sah; waktu hanya menentukan Papan Rekor.</p>
    </section>

    {loading ? <p className="am-assess-state" role="status">Memuat asesmen…</p> : error ? (
      <div className="am-assess-state" role="alert">
        <p>{error}</p>
        <button type="button" className="studio-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button>
      </div>
    ) : identity && (identity.status === 'not_uticlass' || identity.status === 'inactive') ? (
      <section className="am-assess-gate">
        <Icon name="shield" />
        <h2>Masuk lewat UtiClass</h2>
        <p>{identity.message || 'Asesmen hanya dapat dibuka lewat login UtiClass. Masuk kembali dengan akun UtiClass sekolahmu.'}</p>
        <a className="am-launch-play" href={playLoginUrl()}>Masuk UtiClass<Icon name="arrowRight" /></a>
      </section>
    ) : identity && identity.status !== 'verified' ? (
      <section className="am-assess-gate">
        <Icon name="alert" />
        <h2>Identitas belum terpetakan</h2>
        <p>{identity.message || 'Akun UtiClass ini belum cocok dengan satu siswa pada Direktori Utiverse sekolah.'}</p>
        <p className="am-assess-gate-note">Hubungi guru atau admin sekolah untuk menyelesaikan pemetaan identitas sebelum mengerjakan asesmen.</p>
        {identity.name && <p className="am-assess-gate-note">Akun: <strong>{identity.name}</strong>{identity.class_name ? ` · ${identity.class_name}` : ''}</p>}
      </section>
    ) : assessments.length === 0 ? (
      <section className="am-assess-gate">
        <Icon name="calendar" />
        <h2>Belum ada asesmen</h2>
        <p>Guru belum menerbitkan asesmen untuk kelasmu. Halaman ini akan menampilkan paket setelah dijadwalkan.</p>
      </section>
    ) : (
      <ul className="am-assess-list" aria-label="Daftar asesmen">
        {assessments.map((pack) => {
          const access = pack.my_access
          const cover = pack.cover ?? defaultArcadeCover(pack.id)
          const tone = coverStyle(cover).tone
          const reviewable = access.attempts.filter((item) => item.review_available)
          const schedule = access.schedule_status !== 'always'
            ? describePackSchedule({ opens_at: access.opens_at, closes_at: access.closes_at, schedule_status: access.schedule_status, extended_until: access.extended_until })
            : ''
          const canOpen = !!access.ongoing_run || !!access.ready_run_id || access.can_start_new || access.can_start_remedial
          return <li key={pack.id} className={`am-assess-card ${statusClass(access.status)}`}>
            <div className={`am-assess-cover am-challenge-${tone}`}><ArcadeCoverArt cover={cover} /></div>
            <div className="am-assess-body">
              <div className="am-assess-card-head">
                <div>
                  <span className="am-assess-subject">{pack.subject || 'Umum'} · {FLOW_LABELS[pack.flow?.mode ?? 'assessment']}</span>
                  <h2>{pack.title}</h2>
                </div>
                <span className={`am-assess-status ${statusClass(access.status)}`}>{ASSESSMENT_STATUS_LABELS[access.status] ?? access.status}</span>
              </div>
              <p className="am-assess-description">{pack.description || 'Asesmen kelas dengan satu set soal tetap.'}</p>
              <dl className="am-assess-meta">
                <div><dt>Soal</dt><dd>{pack.questions_count}</dd></div>
                <div><dt>Percobaan</dt><dd>{accessSummary(access)}</dd></div>
                <div><dt>Rata-rata</dt><dd>{access.average?.toLocaleString('id-ID') ?? '—'}</dd></div>
                <div><dt>Ketuntasan</dt><dd>{access.passing_score}</dd></div>
              </dl>
              {access.attempts.length > 0 && <ol className="am-assess-attempts" aria-label={`Percobaan ${pack.title}`}>
                {access.attempts.map((item) => <li key={item.id}>
                  <span>{item.kind === 'remedial' ? 'Remedial' : `Percobaan ${item.number}`}</span>
                  <strong>{item.score}/100</strong>
                  <small>{item.correct_count}/{item.questions_total} benar</small>
                  {item.review_available && <button type="button" className="am-assess-review" onClick={() => onOpenRun(item.id, true)}>Pembahasan<Icon name="arrowRight" /></button>}
                </li>)}
              </ol>}
              {access.remedial?.assigned && <p className="am-assess-note"><Icon name="refresh" />Remedial {access.remedial.used ? `sudah dikerjakan${access.remedial.score != null ? ` · nilai ${access.remedial.score}` : ''}` : access.remedial.open ? 'tersedia' : 'belum dibuka'}.</p>}
              {schedule && <p className="am-assess-note"><Icon name="calendar" />{schedule}{access.effective_closes_at ? ` · tutup ${formatScheduleDate(access.effective_closes_at, true)}` : ''}</p>}
              {access.review_policy === 'after_all_windows_close' && !access.review_available && <p className="am-assess-note"><Icon name="lock" />Pembahasan dan kunci dibuka setelah seluruh jadwal asesmen dan susulan ditutup.</p>}
              <div className="am-assess-actions">
                {canOpen ? <button type="button" className="am-launch-play" disabled={busyId === pack.id} onClick={() => { void open(pack) }}>
                  <Icon name="play" />{busyId === pack.id ? 'Menyiapkan…' : access.ongoing_run ? 'Lanjutkan percobaan' : access.ready_run_id ? 'Buka persiapan' : access.can_start_remedial && !access.can_start_new ? 'Mulai remedial' : `Mulai percobaan ${access.used_attempts + 1}`}
                </button> : <button type="button" className="am-launch-play is-blocked" disabled>
                  <Icon name={access.blocked_reason === 'pack_locked' ? 'lock' : access.blocked_reason === 'not_open_yet' ? 'clock' : 'check'} />
                  {access.blocked_reason === 'pack_locked' ? 'Sedang dikunci guru'
                    : access.blocked_reason === 'not_open_yet' ? 'Belum dibuka'
                      : access.blocked_reason === 'schedule_closed' ? 'Waktu pengerjaan ditutup'
                        : access.final ? 'Kesempatan utama selesai' : 'Kesempatan bermain habis'}
                </button>}
                {reviewable.length > 0 && <button type="button" className="am-stage-secondary" onClick={() => onOpenRun(reviewable[reviewable.length - 1].id, true)}><Icon name="grid" />Pembahasan terakhir</button>}
              </div>
            </div>
          </li>
        })}
      </ul>
    )}
  </ArcadeStage>
}
