import { useState } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeAssessmentReady } from './ArcadeAssessmentReady'
import { ArcadeStage } from './ArcadeStage'
import type { AssessmentPreviewAttempt } from './assessment-preview'
import type { ArcadePack } from './engine'

function scoreLabel(score: number) {
  return score.toLocaleString('id-ID')
}

function previewReviewNote(pack: ArcadePack): string {
  const review = pack.assessment?.review
  if (review === 'after_attempts_exhausted') return 'Pembahasan dibuka untuk tiap siswa setelah jatah percobaannya habis.'
  if (review === 'after_all_participants_exhausted') return 'Pembahasan dibuka setelah semua peserta menghabiskan jatah percobaannya.'
  return 'Pembahasan dibuka setelah jadwal utama dan seluruh susulan ditutup.'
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
  const standalone = pack.assessment?.standalone_remedial === true
  const latestScore = attempts.at(-1)?.score ?? null
  return <ArcadeStage onBack={onExit} backLabel="Kembali ke editor" label="Pratinjau Asesmen">
    <section className="am-finish am-ready">
      <div className="am-finish-emblem" aria-hidden="true"><Icon name="shield" /></div>
      <span className="am-stage-eyebrow">Pratinjau {standalone ? 'Remedial' : 'Asesmen'} · {pack.questions.length} soal</span>
      <h1>{pack.title}</h1>
      <p className="am-stage-caption">Percobaan {attemptNumber}{maxAttempts != null ? ` dari ${maxAttempts}` : ''} · target ketuntasan {passing}</p>
      <p className="am-stage-caption">{standalone ? 'Nilai remedial diambil dari percobaan sah terakhir.' : 'Nilai akhir adalah rata-rata semua percobaan sah. Waktu hanya menentukan posisi di Papan Rekor.'}</p>
      {standalone ? latestScore !== null && <p className="am-stage-caption">Nilai remedial terakhir <strong>{scoreLabel(latestScore)}</strong>.</p> : attempts.length > 0 && <p className="am-stage-caption">Rata-rata pratinjau sementara <strong>{average != null ? scoreLabel(average) : '—'}</strong> dari {attempts.length} percobaan.</p>}
      <p className="am-stage-caption">{previewReviewNote(pack)}</p>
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
          review_policy: pack.assessment?.review,
          attempts: attempts.map((attempt) => ({ score: attempt.score, correct_count: attempt.correct, questions_total: attempt.total })),
          average,
          used_attempts: attempts.length,
          max_attempts: maxAttempts,
          standalone_remedial: standalone,
          latest_score: latestScore,
        },
      }}
      busy={false}
      preview
      onStart={() => { setOpen(false); onStart() }}
      onCancel={() => setOpen(false)}
    />}
  </ArcadeStage>
}

export function AssessmentPreviewResult({ pack, attempt, attemptNumber, attempts, maxAttempts, average, onReplay, onReset, onExit }: {
  pack: ArcadePack
  attempt: AssessmentPreviewAttempt
  attemptNumber: number
  attempts: AssessmentPreviewAttempt[]
  maxAttempts: number | null
  average: number | null
  onReplay: () => void
  onReset: () => void
  onExit: () => void
}) {
  const passing = pack.assessment?.passing_score ?? 75
  const standalone = pack.assessment?.standalone_remedial === true
  const recordedScore = standalone ? attempt.score : average
  const exhausted = maxAttempts != null && attempts.length >= maxAttempts
  const passed = recordedScore != null && recordedScore >= passing
  return <ArcadeStage onBack={onExit} backLabel="Kembali ke editor" label="Hasil Pratinjau Asesmen">
    <section className="am-finish">
      <div className="am-finish-emblem" aria-hidden="true"><Icon name="shield" /></div>
      <span className="am-stage-eyebrow">Pratinjau {standalone ? 'Remedial' : 'Asesmen'} · Percobaan {attemptNumber}</span>
      <h1>Nilai percobaan pratinjau.</h1>
      <p className="am-stage-caption">{pack.title} · {pack.questions.length} soal</p>
      <div className="am-result-metrics">
        <div className="am-finish-score"><strong>{attempt.score}<small>/100</small></strong><span>NILAI PERCOBAAN</span></div>
        <div className="am-finish-score"><strong>{recordedScore != null ? scoreLabel(recordedScore) : '—'}</strong><span>{standalone ? 'NILAI REMEDIAL TERAKHIR' : 'RATA-RATA SEMENTARA'} · {passed ? 'Tuntas' : 'Belum tuntas'}</span></div>
      </div>
      <p className="am-stage-caption">{attempt.correct} benar dari {attempt.total} soal. Target ketuntasan {passing}. {standalone ? 'Nilai remedial diambil dari percobaan sah terakhir.' : 'Nilai akhir adalah rata-rata seluruh percobaan sah.'}</p>
      <p className="am-stage-caption">Pratinjau guru · nilai ini tidak disimpan ke laporan atau Papan Rekor.</p>
      <div className="am-finish-actions">
        <button type="button" className="am-launch-play" disabled={exhausted} onClick={onReplay}>
          <Icon name="refresh" />{exhausted ? 'Batas percobaan tercapai' : `Coba percobaan ${attemptNumber + 1}`}
        </button>
        <button type="button" className="am-stage-secondary" onClick={onReset}><Icon name="refresh" />Mulai ulang pratinjau</button>
        <button type="button" className="am-stage-secondary" onClick={onExit}>Kembali ke editor</button>
      </div>
      {exhausted && <p className="am-stage-caption">Batas percobaan mengikuti pengaturan paket. Gunakan “Mulai ulang pratinjau” untuk mengosongkan riwayat nilai pratinjau.</p>}
      <p className="am-stage-caption">Untuk siswa, {previewReviewNote(pack).replace(/^Pembahasan/, 'pembahasan')}</p>
      <h2>Riwayat percobaan pratinjau</h2>
      <ol className="am-round-list" aria-label="Riwayat percobaan pratinjau">
        {attempts.map((item, index) => <li key={index}>
          <span className="am-number">{index + 1}</span>
          <div><strong>Percobaan {index + 1}</strong><p>{item.correct} benar dari {item.total} soal</p></div>
          <strong>{item.score}/100</strong>
        </li>)}
      </ol>
    </section>
  </ArcadeStage>
}
