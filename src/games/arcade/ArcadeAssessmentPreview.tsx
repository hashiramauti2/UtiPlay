import { useState } from 'react'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { ArcadeAssessmentReady } from './ArcadeAssessmentReady'
import { ArcadeReview } from './ArcadeReview'
import { ArcadeStage } from './ArcadeStage'
import type { AssessmentPreviewAttempt } from './assessment-preview'
import type { ArcadePack, ArcadeRun } from './engine'

function scoreLabel(score: number) {
  return score.toLocaleString('id-ID')
}

export function AssessmentPreviewReady({ pack, attemptNumber, attempts, maxAttempts, average, onStart, onExit }: {
  pack: ArcadePack
  attemptNumber: number
  attempts: AssessmentPreviewAttempt[]
  maxAttempts: number | null
  average: number | null
  onStart: () => void
  onExit: () => void
}) {
  const [open, setOpen] = useState(true)
  const passing = pack.assessment?.passing_score ?? 75
  const review = pack.assessment?.review ?? 'after_attempt'
  return <ArcadeStage onBack={onExit} backLabel="Kembali ke editor" label="Pratinjau Asesmen">
    <section className="am-finish am-ready">
      <div className="am-finish-emblem" aria-hidden="true"><Icon name="shield" /></div>
      <span className="am-stage-eyebrow">Pratinjau Asesmen · {pack.questions.length} soal</span>
      <h1>{pack.title}</h1>
      <p className="am-stage-caption">Percobaan {attemptNumber}{maxAttempts != null ? ` dari ${maxAttempts}` : ''} · target ketuntasan {passing}</p>
      <p className="am-stage-caption">Nilai akhir adalah rata-rata semua percobaan sah. Waktu hanya menentukan posisi di Papan Rekor.</p>
      {attempts.length > 0 && <p className="am-stage-caption">Rata-rata pratinjau sementara <strong>{average != null ? scoreLabel(average) : '—'}</strong> dari {attempts.length} percobaan.</p>}
      <p className="am-stage-caption">Pembahasan {review === 'after_all_windows_close' ? 'dibuka setelah seluruh jadwal dan susulan ditutup' : 'dibuka setelah setiap percobaan selesai'}.</p>
      <p className="am-stage-caption">Pratinjau guru · nilai tidak disimpan ke laporan atau Papan Rekor.</p>
      <div className="am-finish-actions">
        <button type="button" className="am-launch-play" onClick={() => setOpen(true)}><Icon name="play" />Buka persiapan</button>
        <button type="button" className="am-stage-secondary" onClick={onExit}>Kembali ke editor</button>
      </div>
    </section>
    {open && <ArcadeAssessmentReady
      snapshot={{
        title: pack.title,
        count: pack.questions.length,
        flow: pack.flow,
        attempt_number: attemptNumber,
        run_kind: 'main',
        assessment: {
          passing_score: passing,
          review_policy: review,
          attempts: attempts.map((attempt) => ({ score: attempt.score, correct_count: attempt.correct, questions_total: attempt.total })),
          average,
          used_attempts: attempts.length,
          max_attempts: maxAttempts,
        },
      }}
      busy={false}
      preview
      onStart={() => { setOpen(false); onStart() }}
      onCancel={() => setOpen(false)}
    />}
  </ArcadeStage>
}

export function AssessmentPreviewResult({ pack, attempt, attemptNumber, attempts, maxAttempts, average, results, onReplay, onReset, onExit }: {
  pack: ArcadePack
  attempt: AssessmentPreviewAttempt
  attemptNumber: number
  attempts: AssessmentPreviewAttempt[]
  maxAttempts: number | null
  average: number | null
  results: ArcadeRun['results']
  onReplay: () => void
  onReset: () => void
  onExit: () => void
}) {
  const [reviewOpen, setReviewOpen] = useState(false)
  const passing = pack.assessment?.passing_score ?? 75
  const reviewAvailable = (pack.assessment?.review ?? 'after_attempt') === 'after_attempt'
  const exhausted = maxAttempts != null && attempts.length >= maxAttempts
  const passed = average != null && average >= passing
  return <ArcadeStage onBack={onExit} backLabel="Kembali ke editor" label="Hasil Pratinjau Asesmen">
    <section className="am-finish">
      <div className="am-finish-emblem" aria-hidden="true"><Icon name="shield" /></div>
      <span className="am-stage-eyebrow">Pratinjau Asesmen · Percobaan {attemptNumber}</span>
      <h1>Nilai percobaan pratinjau.</h1>
      <p className="am-stage-caption">{pack.title} · {pack.questions.length} soal</p>
      <div className="am-result-metrics">
        <div className="am-finish-score"><strong>{attempt.score}<small>/100</small></strong><span>NILAI PERCOBAAN</span></div>
        <div className="am-finish-score"><strong>{average != null ? scoreLabel(average) : '—'}</strong><span>RATA-RATA SEMENTARA · {passed ? 'Tuntas' : 'Belum tuntas'}</span></div>
      </div>
      <p className="am-stage-caption">{attempt.correct} benar dari {attempt.total} soal. Target ketuntasan {passing}. Nilai akhir adalah rata-rata seluruh percobaan sah.</p>
      <p className="am-stage-caption">Pratinjau guru · nilai ini tidak disimpan ke laporan atau Papan Rekor.</p>
      <div className="am-finish-actions">
        <button type="button" className="am-launch-play" disabled={exhausted} onClick={onReplay}>
          <Icon name="refresh" />{exhausted ? 'Batas percobaan tercapai' : `Coba percobaan ${attemptNumber + 1}`}
        </button>
        <button type="button" className="am-stage-secondary" onClick={onReset}><Icon name="refresh" />Mulai ulang pratinjau</button>
        {reviewAvailable && <button type="button" className="am-stage-secondary" onClick={() => setReviewOpen(true)}><Icon name="grid" />Lihat pembahasan</button>}
        <button type="button" className="am-stage-secondary" onClick={onExit}>Kembali ke editor</button>
      </div>
      {exhausted && <p className="am-stage-caption">Batas percobaan mengikuti pengaturan paket. Gunakan “Mulai ulang pratinjau” untuk mengosongkan riwayat nilai pratinjau.</p>}
      {!reviewAvailable && <p className="am-stage-caption">Pembahasan baru dibuka setelah semua jendela asesmen ditutup, sesuai pengaturan paket.</p>}
      <h2>Riwayat percobaan pratinjau</h2>
      <ol className="am-round-list" aria-label="Riwayat percobaan pratinjau">
        {attempts.map((item, index) => <li key={index}>
          <span className="am-number">{index + 1}</span>
          <div><strong>Percobaan {index + 1}</strong><p>{item.correct} benar dari {item.total} soal</p></div>
          <strong>{item.score}/100</strong>
        </li>)}
      </ol>
    </section>
    {reviewOpen && <GameDialog title="Pembahasan pratinjau" onClose={() => setReviewOpen(false)}>
      <ArcadeReview questions={pack.questions} results={results} />
      <p className="am-stage-caption">Pembahasan ini hanya untuk pratinjau guru dan tidak mengubah akses pembahasan siswa.</p>
    </GameDialog>}
  </ArcadeStage>
}
