import { useEffect, useRef, useState } from 'react'
import { GameDialog } from '../shared/GameDialog'
import { Icon } from '../../ui/Icon'
import type { ArcadeAssessmentReview } from './content'
import './arcade-assessment-ready.css'

type ReadyAttempt = { correct_count: number; questions_total: number; score: number }
type ReadyAssessment = {
  passing_score: number
  review_policy?: ArcadeAssessmentReview
  attempts: ReadyAttempt[]
  average: number | null
  used_attempts: number
  max_attempts: number | null
  standalone_remedial?: boolean
  latest_score?: number | null
  is_teacher?: boolean
  preview_identity?: { nisn: string; name: string; class_name: string } | null
}
export type ArcadeAssessmentReadyInfo = {
  title: string
  count: number
  flow?: { seconds?: number | null } | null
  attempt_number?: number | null
  run_kind?: 'main' | 'remedial' | 'mission' | null
  assessment?: ReadyAssessment | null
}

function averageExample(snapshot: ArcadeAssessmentReadyInfo): string | null {
  const access = snapshot.assessment
  if (!access || !access.attempts.length) return null
  const totalCorrect = access.attempts.reduce((sum, attempt) => sum + attempt.correct_count, 0)
  const totalQuestions = access.attempts.reduce((sum, attempt) => sum + attempt.questions_total, 0)
  if (totalQuestions === 0) return null
  const next = Math.round((100 * (totalCorrect + totalQuestions) / (totalQuestions * 2)) * 10) / 10
  return `Kalau percobaan ini mendapat 100, rata-ratamu menjadi ${next.toLocaleString('id-ID')}.`
}

function reviewNote(policy: ArcadeAssessmentReview | undefined): string {
  if (policy === 'after_attempts_exhausted') return 'Pembahasan dibuka setelah jatah percobaanmu habis.'
  if (policy === 'after_all_participants_exhausted') return 'Pembahasan dibuka setelah semua peserta menghabiskan jatah percobaannya.'
  return 'Pembahasan dibuka setelah jadwal utama dan seluruh susulan ditutup.'
}

type RequiredFullscreen = { active: boolean; pending: boolean; error: string; enter: () => Promise<boolean> }

export function ArcadeAssessmentReady({ snapshot, busy, onStart, onCancel, preview = false, fullscreen }: { snapshot: ArcadeAssessmentReadyInfo; busy: boolean; onStart: () => void; onCancel: () => void; preview?: boolean; fullscreen?: RequiredFullscreen }) {
  const [count, setCount] = useState<number | null>(null)
  const start = useRef(onStart)
  const fired = useRef(false)
  const access = snapshot.assessment
  const remedial = snapshot.run_kind === 'remedial'
  const standalone = access?.standalone_remedial === true
  const attemptNumber = snapshot.attempt_number ?? ((access?.used_attempts ?? 0) + 1)
  const maxAttempts = access?.max_attempts ?? null
  const example = averageExample(snapshot)
  const canStart = fullscreen?.active ?? true
  const teacherPreview = access?.is_teacher === true

  useEffect(() => { start.current = onStart }, [onStart])
  useEffect(() => {
    const visibility = () => { if (document.hidden) setCount(null) }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    if (count === null) return
    if (!canStart) { setCount(null); return }
    if (count === 0) {
      if (!fired.current && !document.hidden) { fired.current = true; setCount(null); start.current() }
      return
    }
    const timer = window.setTimeout(() => setCount(count - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [count, canStart])

  return <GameDialog title={standalone ? 'Siap mulai Remedial?' : teacherPreview ? 'Siap mulai Uji Coba?' : 'Siap mulai Asesmen?'} onClose={onCancel} autoFocusClose={false}>
    <div className="am-assessment-ready">
      <span className="am-assessment-chip"><Icon name={remedial ? 'refresh' : 'shield'} />{preview || teacherPreview ? 'Uji coba guru' : remedial ? 'Remedial' : `Main ${attemptNumber}${maxAttempts != null ? ` dari ${maxAttempts}` : ''}`}</span>
      {(preview || teacherPreview) && <p className="am-assessment-note"><Icon name="user" />Tampilan ini meniru pengalaman siswa. Nilai uji coba tidak disimpan ke laporan, Papan Rekor, atau riwayat.</p>}
      {teacherPreview && access?.preview_identity && <p className="am-assessment-note"><Icon name="user" />Uji coba sebagai <strong>{access.preview_identity.name}</strong>{access.preview_identity.class_name ? ` · ${access.preview_identity.class_name}` : ''}{access.preview_identity.nisn ? ` · NISN ${access.preview_identity.nisn}` : ''}.</p>}
      <h3>{snapshot.title}</h3>
      <p className="am-assessment-count"><strong>{snapshot.count} soal</strong> · satu timer {Math.round((snapshot.flow?.seconds ?? 0) / 60)} menit</p>
      <div className="am-assessment-rules">
        {standalone ? (
          <>
            <p><strong>Nilai remedial diambil dari percobaan sah terakhir.</strong> Nilai bisa naik atau turun jika kamu mengulang.</p>
            {access.latest_score != null && <p>Nilai remedial saat ini <strong>{access.latest_score.toLocaleString('id-ID')}</strong>.</p>}
            <p>Target ketuntasanmu <strong>{access.passing_score}</strong>. Kamu boleh berhenti kalau sudah tuntas.</p>
          </>
        ) : remedial ? (
          <p>Nilai remedial <strong>terpisah</strong> dan tidak masuk rata-rata utama maupun Papan Rekor. Target ketuntasan tetap <strong>{access?.passing_score ?? '—'}</strong>.</p>
        ) : (
          <>
            <p>Jawab dengan sungguh-sungguh sejak percobaan pertama. <strong>Nilai akhir adalah rata-rata dari semua percobaan yang kamu kerjakan.</strong></p>
            {access && access.attempts.length > 0 ? <p>Nilai sah sebelumnya: {access.attempts.map((attempt) => attempt.score.toLocaleString('id-ID')).join(', ')} · rata-rata sementara <strong>{access.average?.toLocaleString('id-ID') ?? '—'}</strong>.</p> : <p>Contoh: nilai 40, lalu 100 dan 100 menghasilkan nilai akhir 80.</p>}
            {example && <p>{example}</p>}
            <p>Target ketuntasanmu <strong>{access?.passing_score ?? '—'}</strong>.</p>
          </>
        )}
        <p>{reviewNote(access?.review_policy)}</p>
        <p className="am-assessment-note"><Icon name="clock" />{!standalone && 'Waktu hanya menentukan posisi di Papan Rekor. '}Bonus waktu, petunjuk, dan power-up tidak aktif.</p>
        {!preview && <p className="am-assessment-note"><Icon name="fullscreen" />{fullscreen
          ? 'Soal dibuka dalam layar penuh. Jika keluar, aktifkan kembali untuk melanjutkan. Timer tetap berjalan selama pengerjaan.'
          : 'Browser ini belum mendukung layar penuh. Kamu tetap bisa mengerjakan di tab ini. Timer tetap berjalan jika kamu meninggalkan tab.'}</p>}
      </div>
      {fullscreen?.error && <p role="alert">{fullscreen.error}</p>}
      {count !== null && <p className="am-assessment-countdown" role="status" aria-live="assertive">Mulai dalam <strong>{count}</strong>…</p>}
      <div className="am-assessment-actions">
        <button type="button" className="am-stage-secondary" disabled={busy || fullscreen?.pending || count !== null} onClick={onCancel}>Belum siap</button>
        <button type="button" className="am-launch-play" disabled={busy || fullscreen?.pending || count !== null} onClick={async () => {
          if (fullscreen && !await fullscreen.enter()) return
          if (!document.hidden) { fired.current = false; setCount(3) }
        }} aria-label={remedial ? 'Mulai remedial' : teacherPreview ? 'Mulai Uji Coba' : `Mulai percobaan ${attemptNumber}`}>
          <Icon name="play" />{busy ? 'Menyiapkan…' : remedial ? 'Remedial' : teacherPreview ? 'Uji coba' : `Main ${attemptNumber}`}
        </button>
      </div>
      <p className="am-assessment-footnote">{preview ? 'Tutup dialog ini untuk kembali mengedit. Soal pertama dibuka setelah hitung mundur selesai.' : teacherPreview ? 'Uji coba guru tidak memakai kuota asesmen.' : 'Menutup dialog ini tidak memakai kuota. Soal pertama baru dibuka setelah server mengonfirmasi mulai.'}</p>
    </div>
  </GameDialog>
}
