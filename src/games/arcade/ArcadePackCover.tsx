import { useEffect, useState, type ReactNode, type Ref } from 'react'
import type { ArcadeCatalogPack } from '../../services/arcade-api'
import { Icon } from '../../ui/Icon'
import { blockedPackLabel, describeAccessQuota, describePackSchedule, formatScheduleDate, openingDate, packIsLocked } from './access-schedule'
import { arenaDuration } from './arena'
import { FLOW_LABELS, QUESTION_LABELS } from './content'
import { ArcadeLaunchCover } from './ArcadeLaunchCover'
import { ArcadeRecordBadge } from './ArcadeLeaderboard'
import { ArcadeFridayPrizeCard } from './ArcadeFridayPrize'
import { ArcadeTargetHint } from './ArcadeTrainingTarget'
import { ACCURACY_RULESET, isAccuracyRuleset } from './ranking-time'
import type { useArcadeRanking } from './use-arcade-ranking'

function ArcadeOpeningCountdown({ opensAt }: { opensAt: string }) {
  const deadline = Date.parse(opensAt)
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (deadline <= Date.now()) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= deadline) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [deadline])

  const remaining = Math.ceil((deadline - now) / 1000)
  if (remaining <= 0) return <span className="am-opening-countdown">Menunggu server…</span>

  const days = Math.floor(remaining / 86400)
  const hours = Math.floor(remaining / 3600) % 24
  const minutes = Math.floor(remaining / 60) % 60
  const seconds = remaining % 60
  const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':')
  return <span className="am-opening-countdown" role="timer" aria-label={`Sisa waktu jadwal ${days ? `${days} hari ` : ''}${hours} jam ${minutes} menit ${seconds} detik`}>
    {days > 0 && `${days} hari `}{clock}
  </span>
}

export function ArcadeOpeningSchedule({ opensAt, manuallyLocked }: { opensAt: string; manuallyLocked: boolean }) {
  const date = formatScheduleDate(opensAt, true)
  return date ? <>
    <span>{manuallyLocked ? 'Jadwal mulai' : 'Dibuka'} <time dateTime={opensAt}>{date}</time></span>
    <ArcadeOpeningCountdown key={opensAt} opensAt={opensAt} />
  </> : <>Terjadwal</>
}

export function ArcadePackCover({ pack, headingRef, ranking, signedIn, actions, onRanking, onInfo, onHistory, animateEntrance, children }: {
  pack: ArcadeCatalogPack
  headingRef: Ref<HTMLHeadingElement>
  ranking: ReturnType<typeof useArcadeRanking>
  signedIn: boolean
  actions: ReactNode
  onRanking: () => void
  onInfo: () => void
  onHistory: () => void
  animateEntrance?: boolean
  children?: ReactNode
}) {
  const access = pack.my_access ?? null
  const needsSchoolLogin = pack.requires_school_login === true && !access?.is_owner_preview
  const scheduleStatus = access?.schedule_status ?? pack.schedule_status ?? 'always'
  const scheduleLabel = describePackSchedule({
    opens_at: pack.opens_at,
    closes_at: pack.closes_at,
    schedule_status: scheduleStatus,
    extended_until: access?.extended_until,
  })
  const isOwnerPreview = !!access?.is_owner_preview
  const isTeacherAccount = !!access?.is_teacher
  const isPackLockedForStudents = packIsLocked(pack)
  const opensAt = openingDate(pack)
  const showSchedule = scheduleStatus !== 'always' && (!isPackLockedForStudents || scheduleStatus === 'scheduled')
  const ongoing = access?.ongoing_run ?? null
  const showLockBadge = isPackLockedForStudents
  const blockedText = blockedPackLabel(pack)
  const showAccessBox =
    isOwnerPreview ||
    isTeacherAccount ||
    showLockBadge ||
    pack.attempt_limit != null ||
    showSchedule ||
    !!ongoing ||
    access?.max_attempts != null
  const openingDateText = opensAt ? formatScheduleDate(opensAt, true) : ''
  return <ArcadeLaunchCover packId={pack.id} cover={pack.cover} title={pack.title} headingRef={headingRef} animateEntrance={animateEntrance}
    eyebrow={<>{pack.subject && <>{pack.subject} <span>·</span> </>}{pack.questions_count} soal{pack.flow ? ' · ' + FLOW_LABELS[pack.flow.mode] : ''}</>}
    status={needsSchoolLogin ? (
        <div className="am-launch-status is-school-gate"><Icon name="lock" /><span>Khusus siswa</span></div>
      ) : opensAt ? (
        <div className={`am-launch-countdown${isPackLockedForStudents ? ' is-locked' : ''}`}>
          <span className="am-launch-countdown-label">{isPackLockedForStudents ? 'Jadwal mulai dalam' : 'Dibuka dalam'}</span>
          <ArcadeOpeningCountdown key={opensAt} opensAt={opensAt} />
        </div>
      ) : scheduleStatus === 'open' ? (
        isPackLockedForStudents && !isOwnerPreview && !ongoing ? (
          <div className="am-launch-status is-locked">
            <Icon name="lock" />
            <span>Menunggu guru membuka kunci</span>
          </div>
        ) : (!blockedText || isOwnerPreview || !!ongoing) ? (
          <div className="am-launch-status is-open">
            <Icon name="spark" />
            <span>Siap Dimulai · Kejar Skor Terbaikmu</span>
          </div>
        ) : null
       ) : null}>
      <ArcadeTargetHint total={pack.questions_count} />
      <ArcadeRecordBadge state={ranking} onClick={onRanking} />
      {pack.friday_prize_date && <ArcadeFridayPrizeCard key={`${pack.id}-${signedIn}`} packId={pack.id} date={pack.friday_prize_date} />}
      {isAccuracyRuleset(pack.ruleset) && <p className="am-stage-caption">Ketepatan menentukan poin. Jika skor sama, waktu aktif tercepat hingga milidetik menentukan peringkat.</p>}
      {needsSchoolLogin && <div className="am-access-panel am-school-access">
        {pack.description && <p>{pack.description}</p>}
        <p id="arcade-school-access-note">Tantangan ini hanya bisa dimainkan dengan login NISN.</p>
      </div>}
      {showAccessBox && (
        <div className="am-access-panel">
          <div className="am-access-badges">
            {isOwnerPreview && (
              <span className="am-access-pill is-preview">
                <Icon name="shield" />
                Uji coba pembuat paket
              </span>
            )}
            {showLockBadge && (
              <span className="am-access-pill is-locked">
                <Icon name="lock" />
                {isOwnerPreview ? 'Dikunci untuk siswa' : 'Dikunci guru'}
              </span>
            )}
            {showSchedule && (
              <span className={`am-access-pill is-${scheduleStatus}`}>
                <Icon name="clock" />
                {opensAt ? (
                  openingDateText ? (
                    <span>{isPackLockedForStudents ? 'Jadwal mulai' : 'Dibuka'} <time dateTime={opensAt}>{openingDateText}</time></span>
                  ) : 'Terjadwal'
                ) : scheduleLabel}
              </span>
            )}
            {access && access.max_attempts != null ? (
              <span className={`am-access-pill${!isOwnerPreview && (access.remaining_attempts ?? 0) === 0 ? ' is-closed' : ''}`}>
                <Icon name="refresh" />
                {describeAccessQuota(access)}
              </span>
            ) : pack.attempt_limit != null ? (
              <span className="am-access-pill">
                <Icon name="refresh" />
                Maks {pack.attempt_limit}× per akun
              </span>
            ) : null}
          </div>
          {opensAt && isPackLockedForStudents && !isOwnerPreview && !ongoing && (
            <p className="am-access-preview-note">Akses dibuka setelah guru melepas kunci.</p>
          )}
          {(isOwnerPreview || isTeacherAccount) && (
            <p className="am-access-preview-note">
              {isOwnerPreview
                ? 'Mode uji coba guru: kamu tetap bisa bermain kapan saja meski dikunci atau melewati kuota. Skor dan percobaanmu tidak masuk leaderboard maupun laporan siswa.'
                : 'Skor dari akun guru tidak masuk leaderboard maupun laporan siswa.'}
            </p>
          )}
          {ongoing && (
            <p className="am-access-ongoing">
              <strong>Ada sesi yang belum selesai</strong> — Soal {ongoing.settled_questions}/{ongoing.questions_count} ·{' '}
              {ongoing.score.toLocaleString('id-ID')} poin sementara. Kamu bisa melanjutkan sesi ini.
            </p>
          )}
        </div>
      )}
      <div className="am-launch-actions">
        {actions}
        <button type="button" className="am-stage-secondary am-launch-ranking" aria-label="Leaderboard" title="Leaderboard" onClick={onRanking} aria-haspopup="dialog"><Icon name="trophy" /><span>Leaderboard</span></button>
        <button type="button" className="am-stage-secondary am-launch-history" aria-label="Riwayat belajar" title="Riwayat belajar" onClick={onHistory}><Icon name="layers" /><span>Riwayat</span></button>
        <button type="button" className="am-stage-help ws-icon-button" aria-label="Info dan cara main" title="Info dan cara main" aria-haspopup="dialog" onClick={onInfo}><Icon name="help" /></button>
      </div>
      {signedIn && ongoing && !access?.can_abandon_and_start && (
        <p className="am-stage-caption">
          {isPackLockedForStudents
            ? 'Paket sedang dikunci untuk percobaan baru; sesi yang sedang berjalan tetap dapat dituntaskan.'
            : scheduleStatus === 'closed'
              ? 'Jadwal sudah tutup untuk percobaan baru; sesi yang sedang berjalan tetap dapat dituntaskan.'
              : 'Sisa kuota kesempatan habis; lanjutkan sesi ini atau hubungi guru bila butuh tambahan kesempatan.'}
        </p>
      )}
      {signedIn && !ongoing && !isPackLockedForStudents && !isOwnerPreview &&
        (access?.blocked_reason === 'schedule_closed' || access?.blocked_reason === 'attempt_limit_reached') && (
        <p className="am-stage-caption">
          {access?.blocked_reason === 'schedule_closed'
            ? 'Hubungi guru jika kamu memerlukan akses susulan.'
            : 'Hubungi guru jika kamu memerlukan tambahan kesempatan.'}
        </p>
      )}
      {children}
    </ArcadeLaunchCover>
}

export function ArcadePackInfo({ pack }: { pack: ArcadeCatalogPack }) {
  const timedFlow = pack.flow && pack.flow.mode !== 'learn' ? pack.flow : null
  const isLocked = packIsLocked(pack)
  const scheduleStatus = pack.my_access?.schedule_status ?? pack.schedule_status ?? 'always'
  const scheduledDate = isLocked ? formatScheduleDate(openingDate(pack), true) : ''
  return <section className="am-pack-info">
    <h3>{pack.title}</h3>
    {pack.description && <p>{pack.description}</p>}
    <ArcadeTargetHint total={pack.questions_count} />
    <div className="am-tags"><span>{pack.subject}</span><span>{pack.questions_count} soal · {FLOW_LABELS[pack.flow?.mode ?? 'learn']}</span>{pack.types.map((type) => <span key={type}>{QUESTION_LABELS[type]}</span>)}</div>
    <p>{pack.requires_school_login ? 'Masuk dengan NISN untuk bermain.' : pack.flow?.mode === 'sprint' || pack.flow?.mode === 'learn' ? 'Tekan Mainkan, konfirmasi kesiapan, lalu ikuti hitung mundur 3–2–1.' : 'Tekan Mainkan dan konfirmasi kesiapan untuk memulai.'} Waktu berjalan selama soal aktif, termasuk saat pindah tab atau koneksi terputus. Progres putaran tersimpan dan bisa dilanjutkan setelah memuat ulang.</p>
    <p>{timedFlow ? <>{FLOW_LABELS[timedFlow.mode]}: {arenaDuration(timedFlow)}. {timedFlow.bonusSeconds > 0 && timedFlow.bonusCapSeconds > 0 ? `Setiap 3 soal tuntas memberi +${timedFlow.bonusSeconds} detik, maksimal +${timedFlow.bonusCapSeconds} detik.` : 'Tanpa bonus waktu.'} Pembahasan dibuka setelah selesai.</> : 'Jawaban dan pembahasan tampil setiap selesai soal.'}</p>
    {isAccuracyRuleset(pack.ruleset) && <p>Ketepatan didahulukan: soal tuntas bernilai 100 poin; progres parsial pada tipe yang mendukung tetap dinilai. Skor sama diurutkan berdasarkan total waktu soal aktif hingga milidetik. Waktu persiapan dan pembahasan tidak dihitung. Jika skor dan waktu identik, rekor yang tercatat lebih dulu unggul.{pack.ruleset === ACCURACY_RULESET && ' Pada soal Memory, setiap salah pasangan mengurangi 10 poin dan 2 detik.'}</p>}
    {(pack.attempt_limit != null || scheduleStatus !== 'always' || isLocked) && (
      <p>
        {pack.attempt_limit != null ? `Batas percobaan: maksimal ${pack.attempt_limit} kali per akun. ` : ''}
        {scheduledDate ? `Jadwal mulai ${scheduledDate}. ` : !isLocked && scheduleStatus !== 'always'
          ? `Jadwal: ${describePackSchedule({
              opens_at: pack.opens_at,
              closes_at: pack.closes_at,
              schedule_status: scheduleStatus,
              extended_until: pack.my_access?.extended_until,
            })}. `
          : ''}
        {isLocked && 'Guru perlu membuka kunci untuk percobaan baru.'}
      </p>
    )}
    <p>Kejar poin tertinggi dan rebut posisi di leaderboard paket ini.</p>
  </section>
}
