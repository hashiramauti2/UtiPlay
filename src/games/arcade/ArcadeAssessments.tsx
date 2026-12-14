import { useEffect, useRef, useState } from 'react'
import {
  arcadeApi,
  type ArcadeAssessmentAccess,
  type ArcadeAssessmentSummary,
  type ArcadeAssessmentIdentity,
} from '../../services/arcade-api'
import { PlayApiError, playApi, schoolLoginUrl } from '../../services/play-api'
import { ArcadeStage } from './ArcadeStage'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover } from './covers'
import { ASSESSMENT_STATUS_LABELS, FLOW_LABELS } from './content'
import { arenaDuration } from './arena'
import { describePackSchedule, formatScheduleDate } from './access-schedule'
import { GameDialog } from '../shared/GameDialog'
import { Icon } from '../../ui/Icon'
import { ArcadeAssessmentCover } from './ArcadeAssessmentCover'
import { ArcadeLeaderboard } from './ArcadeLeaderboard'
import { useArcadeRanking } from './use-arcade-ranking'
import './arcade-assessments.css'

function statusClass(status: string): string {
  if (status === 'passed' || status === 'passed_remedial') return 'is-passed'
  if (status === 'failed') return 'is-failed'
  if (status === 'remedial_available') return 'is-remedial'
  if (status === 'in_progress') return 'is-progress'
  return 'is-idle'
}

function reviewPolicyNote(policy: ArcadeAssessmentAccess['review_policy']): string {
  if (policy === 'after_attempts_exhausted') return 'Pembahasan dan kunci jawaban dibuka untukmu setelah jatah percobaanmu habis, tanpa menunggu jadwal tutup.'
  if (policy === 'after_all_participants_exhausted') return 'Pembahasan dan kunci jawaban dibuka setelah semua peserta menghabiskan jatah percobaannya atau jadwal tutup, mana yang lebih dulu.'
  return 'Pembahasan dan kunci jawaban dibuka setelah seluruh jadwal asesmen dan susulan ditutup.'
}

function accessSummary(access: ArcadeAssessmentAccess): string {
  if (access.used_attempts === 0 && access.status === 'not_started') return 'Belum ada percobaan'
  return `${access.used_attempts}${access.max_attempts != null ? `/${access.max_attempts}` : ''} percobaan`
}

function championClassLabel(name?: string | null): string {
  const label = name?.trim()
  if (!label) return ''
  return /^kelas\b/i.test(label) ? label : 'Kelas ' + label
}

export function ArcadeAssessments({ onBack, onHistory, onOpenRun }: { onBack: () => void; onHistory: () => void; onOpenRun: (runId: string, review?: boolean) => void }) {
  const [identity, setIdentity] = useState<ArcadeAssessmentIdentity | null>(null)
  const [assessments, setAssessments] = useState<ArcadeAssessmentSummary[]>([])
  const [infoPack, setInfoPack] = useState<ArcadeAssessmentSummary | null>(null)
  const [coverPack, setCoverPack] = useState<ArcadeAssessmentSummary | null>(null)
  const [rankingPack, setRankingPack] = useState<ArcadeAssessmentSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [trialPack, setTrialPack] = useState<ArcadeAssessmentSummary | null>(null)
  const [trialNisn, setTrialNisn] = useState('')
  const [trialError, setTrialError] = useState('')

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

  const startAttempt = async (pack: ArcadeAssessmentSummary, previewNisn?: string) => {
    setBusyId(pack.id)
    setError('')
    try {
      const run = await arcadeApi.createRun(pack.id, crypto.randomUUID(), pack.version, 'start', previewNisn)
      onOpenRun(run.id)
    } catch (problem) {
      if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
      else setError(problem instanceof Error ? problem.message : 'Percobaan belum dapat dimulai.')
      setAttempt((value) => value + 1)
      throw problem
    } finally {
      setBusyId(null)
    }
  }

  const open = async (pack: ArcadeAssessmentSummary) => {
    const access = pack.my_access
    if (access.ongoing_run) { onOpenRun(access.ongoing_run.id); return }
    if (access.ready_run_id) { onOpenRun(access.ready_run_id); return }
    if (!access.can_start_new && !access.can_start_remedial) return
    if (access.is_teacher) {
      setTrialPack(pack)
      setTrialNisn('')
      setTrialError('')
      return
    }
    try {
      await startAttempt(pack)
    } catch {
      // The error is already shown in the catalog state.
    }
  }

  const startTrial = async () => {
    if (!trialPack) return
    const nisn = trialNisn.trim()
    if (!nisn) {
      setTrialError('Masukkan NISN atau NIS siswa yang ingin diuji coba.')
      return
    }
    setTrialError('')
    try {
      await startAttempt(trialPack, nisn)
      setTrialPack(null)
    } catch (problem) {
      if (problem instanceof PlayApiError && problem.status === 401) {
        setTrialPack(null)
        return
      }
      setTrialError(problem instanceof Error ? problem.message : 'Uji coba belum dapat dimulai.')
    }
  }

  async function switchToSchool() {
    try {
      const destination = schoolLoginUrl()
      window.location.assign((await playApi.logout(destination)) ?? destination)
    } catch {
      setError('Sesi sebelumnya belum dapat diakhiri. Coba lagi.')
    }
  }

  const infoDialog = infoPack ? (
    <GameDialog title="Info asesmen" onClose={() => setInfoPack(null)}>
      <ArcadeAssessmentInfo pack={infoPack} />
    </GameDialog>
  ) : null

  const rankingDialog = rankingPack ? (
    <GameDialog title="Papan Rekor" onClose={() => setRankingPack(null)}>
      <AssessmentRanking pack={rankingPack} />
    </GameDialog>
  ) : null

  const trialDialog = trialPack ? (
    <GameDialog title="Uji Coba Asesmen" onClose={() => { if (busyId !== trialPack.id) setTrialPack(null) }}>
      <form className="am-assess-trial" onSubmit={(event) => { event.preventDefault(); void startTrial() }}>
        <p>Masukkan NISN atau NIS siswa untuk mencoba asesmen ini seperti yang dilihat siswa. Nilai uji coba tidak masuk laporan, Papan Rekor, atau riwayat.</p>
        <label htmlFor="am-assess-trial-nisn">NISN / NIS siswa</label>
        <input
          id="am-assess-trial-nisn"
          inputMode="numeric"
          autoComplete="off"
          value={trialNisn}
          placeholder="Contoh: 0012345678"
          disabled={busyId === trialPack.id}
          onChange={(event) => setTrialNisn(event.target.value)}
        />
        {trialError && <p className="am-assess-trial-error" role="alert">{trialError}</p>}
        <div className="am-assess-trial-actions">
          <button type="button" className="am-stage-secondary" disabled={busyId === trialPack.id} onClick={() => setTrialPack(null)}>Batal</button>
          <button type="submit" className="am-launch-play" disabled={busyId === trialPack.id}>
            <Icon name="play" />{busyId === trialPack.id ? 'Menyiapkan…' : 'Mulai Uji Coba'}
          </button>
        </div>
        <button type="button" className="am-assess-trial-login" disabled={busyId === trialPack.id} onClick={() => { setTrialPack(null); void switchToSchool() }}>
          <Icon name="shield" />Masuk dengan NISN
        </button>
        <p className="am-assess-trial-note">Guru dapat memakai NISN/NIS siswa dari daftar peserta asesmen ini. Setelah selesai, tutup uji coba untuk kembali ke daftar. Tombol masuk akan mengakhiri sesi guru dan membuka login UtiClass.</p>
      </form>
    </GameDialog>
  ) : null

  if (login) {
    return <ArcadeStage onBack={onBack} label="Asesmen Saya">
      <div className="am-assess-page">
        <section className="am-assess-gate">
          <Icon name="shield" />
          <h1>Masuk dengan NISN kamu</h1>
          <p>Asesmen hanya dapat dibuka oleh siswa yang terdaftar. Masuk memakai NISN dan kata sandi UtiClass-mu, lalu kembali ke halaman ini.</p>
          <a className="am-launch-play" href={schoolLoginUrl()}>Masuk dengan NISN kamu<Icon name="arrowRight" /></a>
        </section>
      </div>
    </ArcadeStage>
  }

  if (coverPack) {
    return <ArcadeStage onBack={() => setCoverPack(null)} onHistory={onHistory} backLabel="Asesmen Saya" label="Asesmen Saya" sharePack={coverPack}>
      <ArcadeAssessmentPackCover
        pack={coverPack}
        onHistory={onHistory}
        onInfo={() => setInfoPack(coverPack)}
        onOpenReview={(runId) => {
          setCoverPack(null)
          onOpenRun(runId, true)
        }}
      />
      {infoDialog}
    </ArcadeStage>
  }

  return <ArcadeStage onBack={onBack} onHistory={onHistory} backLabel="Semua tantangan" label="Asesmen Saya">
    <div className="am-assess-page">
      <section className="am-assess-head">
        <span className="am-assess-eyebrow"><Icon name="shield" />Asesmen Saya</span>
        <h1>Asesmen kelas</h1>
        <p>Paket Asesmen dan Remedial dari guru. Lihat aturan nilai di setiap paket.</p>
      </section>

      {loading ? <p className="am-assess-state" role="status">Memuat asesmen…</p> : error ? (
        <div className="am-assess-state" role="alert">
          <p>{error}</p>
          <button type="button" className="studio-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button>
        </div>
      ) : identity && (identity.status === 'not_uticlass' || identity.status === 'inactive') && !identity.is_teacher ? (
        <section className="am-assess-gate">
          <Icon name="shield" />
          <h2>Masuk lewat UtiClass</h2>
          <p>{identity.message || 'Asesmen hanya dapat dibuka lewat login UtiClass. Masuk kembali dengan akun UtiClass sekolahmu.'}</p>
          <button type="button" className="am-launch-play" onClick={() => void switchToSchool()}>Ganti ke akun sekolah<Icon name="arrowRight" /></button>
        </section>
      ) : identity && identity.status !== 'verified' && !identity.is_teacher ? (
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
        <ul className="am-catalog am-assess-list" aria-label="Daftar asesmen">
          {assessments.map((pack) => {
            const access = pack.my_access
            const cover = pack.cover ?? defaultArcadeCover(pack.id)
            const tone = coverStyle(cover).tone
            const schedule = access.schedule_status !== 'always'
              ? describePackSchedule({ opens_at: access.opens_at, closes_at: access.closes_at, schedule_status: access.schedule_status, extended_until: access.extended_until })
              : ''
            const canOpen = !!access.ongoing_run || !!access.ready_run_id || access.can_start_new || access.can_start_remedial
            const teacherTrial = access.is_teacher === true
            const actionLabel = busyId === pack.id
              ? 'Menyiapkan…'
              : canOpen
                ? access.ongoing_run
                  ? teacherTrial ? 'Lanjutkan uji coba' : 'Lanjutkan percobaan'
                  : access.ready_run_id
                    ? teacherTrial ? 'Lihat uji coba' : 'Lihat paket'
                    : teacherTrial
                      ? 'Uji Coba'
                      : access.can_start_remedial && !access.can_start_new
                        ? 'Remedial'
                        : `Main ${access.used_attempts + 1}`
                : access.blocked_reason === 'pack_locked'
                  ? 'Sedang dikunci guru'
                  : access.blocked_reason === 'not_open_yet'
                    ? 'Belum dibuka'
                    : access.blocked_reason === 'schedule_closed'
                      ? 'Ditutup'
                      : access.final
                        ? 'Kesempatan utama selesai'
                        : 'Kesempatan bermain habis'
            const actionAriaLabel = /^Main \d+$/.test(actionLabel) ? `Mulai percobaan ${actionLabel.slice(5)}` : undefined
            return <li key={pack.id} className={`am-challenge-card am-challenge-${tone} am-assess-card ${statusClass(access.status)}`}>
              <div className="am-challenge-art am-pack-cover">
                <ArcadeCoverArt cover={cover} />
              </div>
              <div className="am-challenge-body am-assess-body">
                <span className="am-card-subject">{pack.subject || 'Umum'}</span>
                <h2>{pack.title}</h2>
                {pack.flow && <span className="am-card-duration">{arenaDuration(pack.flow)}</span>}
                <p className="am-card-meta">{pack.questions_count} soal <span>·</span> {accessSummary(access)}</p>
                <dl className="am-assess-meta">
                  <div>
                    <dt>{access.standalone_remedial ? 'Nilai' : 'Re-rata'}</dt>
                    <dd>{(access.standalone_remedial ? access.latest_score : access.average)?.toLocaleString('id-ID') ?? '—'}</dd>
                    <small className={`am-assess-value-status ${statusClass(access.status)}`}>{ASSESSMENT_STATUS_LABELS[access.status] ?? access.status}</small>
                  </div>
                  <div><dt>KKM</dt><dd>{access.passing_score}</dd></div>
                </dl>
                {schedule && (
                  <p className="am-card-access-note">
                    {schedule}{access.schedule_status === 'scheduled' && access.effective_closes_at ? ` · tutup ${formatScheduleDate(access.effective_closes_at, true)}` : ''}
                  </p>
                )}
                {access.remedial?.assigned && (
                  <p className="am-card-access-note">
                    Remedial {access.remedial.used ? `selesai${access.remedial.score != null ? ` · nilai ${access.remedial.score}` : ''}` : access.remedial.open ? 'tersedia' : 'belum dibuka'}
                  </p>
                )}
                {access.attempts.length > 0 && (
                  <ol className="am-assess-attempts" aria-label={`Percobaan ${pack.title}`}>
                    {access.attempts.map((item) => (
                      <li key={item.id}>
                        <span>{item.kind === 'remedial' ? 'Remedial' : `Main ${item.number}`}</span>
                        <strong>{item.score}/100</strong>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="am-assess-card-footer">
                  {!access.standalone_remedial && (
                    <button
                      type="button"
                      className={`am-card-champion${pack.champion ? '' : ' is-empty'}`}
                      aria-label={pack.champion ? `Juara ${pack.title}: ${pack.champion.name}. Lihat Papan Rekor` : `Lihat Papan Rekor ${pack.title}`}
                      title={`Papan Rekor ${pack.title}`}
                      aria-haspopup="dialog"
                      onClick={() => setRankingPack(pack)}
                    >
                      <span className="am-champion-crown"><Icon name="crown" /></span>
                      <span className="am-champion-copy">
                        <small>{pack.champion ? <>Juara 1{pack.champion.class_name && <> · {championClassLabel(pack.champion.class_name)}</>}</> : 'Papan Rekor'}</small>
                        <strong>{pack.champion ? pack.champion.name : pack.champion === null ? 'Belum ada juara' : 'Lihat peringkat'}</strong>
                      </span>
                      {pack.champion && <span className="am-champion-points"><strong>{pack.champion.score.toLocaleString('id-ID')}</strong><small>nilai</small></span>}
                      <Icon name="chevronRight" />
                    </button>
                  )}
                  <div className="am-card-actions am-assess-actions">
                    {canOpen ? (
                      <button type="button" className="am-play-button" aria-label={actionAriaLabel} disabled={busyId === pack.id} onClick={() => { void open(pack) }}>
                        <Icon name="play" />
                        <span>{actionLabel}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="am-play-button is-blocked"
                        title={access.standalone_remedial ? 'Buka rincian remedial' : 'Buka cover dan Papan Rekor'}
                        aria-label={`${actionLabel}: ${access.standalone_remedial ? 'buka rincian remedial' : 'buka cover dan Papan Rekor'} ${pack.title}`}
                        onClick={() => setCoverPack(pack)}
                      >
                        <Icon name={access.blocked_reason === 'pack_locked' ? 'lock' : access.blocked_reason === 'not_open_yet' ? 'clock' : 'check'} />
                        <span>{actionLabel}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="am-card-info"
                      aria-label={`Info asesmen ${pack.title}`}
                      title="Info dan rincian asesmen"
                      aria-haspopup="dialog"
                      onClick={() => setInfoPack(pack)}
                    >
                      <Icon name="help" />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          })}
        </ul>
      )}
    </div>
    {infoDialog}
    {trialDialog}
    {rankingDialog}
  </ArcadeStage>
}

function AssessmentRanking({ pack }: { pack: ArcadeAssessmentSummary }) {
  const ranking = useArcadeRanking(pack.id, pack.version)
  return <ArcadeLeaderboard state={ranking} title={pack.title} />
}

function ArcadeAssessmentPackCover({ pack, onHistory, onInfo, onOpenReview }: { pack: ArcadeAssessmentSummary; onHistory: () => void; onInfo: () => void; onOpenReview: (runId: string) => void }) {
  const ranking = useArcadeRanking(pack.my_access.standalone_remedial ? undefined : pack.id, pack.version)
  const heading = useRef<HTMLHeadingElement>(null)
  const [rankingOpen, setRankingOpen] = useState(false)
  const access = pack.my_access
  const latestReview = access.attempts.filter((item) => item.review_available).at(-1)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])

  return <>
    <ArcadeAssessmentCover
      snapshot={{ pack_id: pack.id, title: pack.title, count: pack.questions_count, assessment: access }}
      detail={pack}
      ranking={ranking}
      headingRef={heading}
      busy={false}
      canStart={false}
      onStart={() => {}}
      onRanking={() => setRankingOpen(true)}
      onHistory={onHistory}
      onInfo={onInfo}
    >
      <p className="am-stage-caption">
        {access.used_attempts > 0
          ? `Kamu sudah memakai ${access.used_attempts}${access.max_attempts != null ? `/${access.max_attempts}` : ''} kesempatan. `
          : ''}{access.standalone_remedial ? 'Rincian percobaan remedial masih bisa dilihat.' : 'Kamu tetap bisa melihat Papan Rekor dan rincian paket ini meski tidak dapat memulai percobaan baru.'}
      </p>
      {latestReview && (
        <button type="button" className="am-assess-cover-review" onClick={() => onOpenReview(latestReview.id)}>
          <Icon name="grid" />Pembahasan
        </button>
      )}
    </ArcadeAssessmentCover>
    {rankingOpen && <GameDialog title="Papan Rekor" onClose={() => setRankingOpen(false)}><ArcadeLeaderboard state={ranking} title={pack.title} /></GameDialog>}
  </>
}

function ArcadeAssessmentInfo({ pack }: { pack: ArcadeAssessmentSummary }) {
  const access = pack.my_access
  const schedule = access.schedule_status !== 'always'
    ? describePackSchedule({ opens_at: access.opens_at, closes_at: access.closes_at, schedule_status: access.schedule_status, extended_until: access.extended_until })
    : ''
  return <section className="am-pack-info am-assess-info-dialog">
    <h3>{pack.title}</h3>
    <p>{pack.description || 'Asesmen kelas dengan satu set soal tetap.'}</p>
    <div className="am-tags">
      <span>{pack.subject || 'Umum'}</span>
      <span>{pack.questions_count} soal · {access.standalone_remedial ? 'Remedial mandiri' : FLOW_LABELS[pack.flow?.mode ?? 'assessment']}</span>
      {pack.flow && <span>{arenaDuration(pack.flow)}</span>}
      <span>KKM {access.passing_score}</span>
      <span>{accessSummary(access)}</span>
    </div>
    <p>{access.standalone_remedial ? 'Nilai remedial diambil dari percobaan sah terakhir. Kamu boleh berhenti kalau sudah tuntas.' : 'Nilai akhir adalah rata-rata dari semua percobaan sah yang dikerjakan. Waktu aktif hanya menentukan posisi di Papan Rekor.'}</p>
    <p>
      {reviewPolicyNote(access.review_policy)}
    </p>
    {schedule && (
      <p>
        Jadwal: {schedule}{access.schedule_status === 'scheduled' && access.effective_closes_at ? ` · tutup ${formatScheduleDate(access.effective_closes_at, true)}` : ''}.
      </p>
    )}
    {access.remedial?.assigned && (
      <p>
        Remedial: {access.remedial.used
          ? `sudah dikerjakan${access.remedial.score != null ? ` (nilai ${access.remedial.score})` : ''}`
          : access.remedial.open
            ? 'tersedia untuk dikerjakan'
            : 'belum dibuka'}.
      </p>
    )}
    {access.attempts.length > 0 && (
      <ol className="am-assess-attempts" aria-label={`Rincian percobaan ${pack.title}`}>
        {access.attempts.map((item) => (
          <li key={item.id}>
            <span>{item.kind === 'remedial' ? 'Remedial' : `Main ${item.number}`}</span>
            <strong>{item.score}/100</strong>
            <small>{item.correct_count}/{item.questions_total} benar</small>
          </li>
        ))}
      </ol>
    )}
  </section>
}
