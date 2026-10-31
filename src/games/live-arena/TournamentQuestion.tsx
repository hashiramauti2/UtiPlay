import { useEffect, useRef } from 'react'
import { competitionMedia, type TournamentSnapshot } from '../../services/tournament-api'
import './tournament-stage.css'

type Props = { snapshot: TournamentSnapshot; remaining: number; busy: boolean; connected: boolean; answer: (choice: number) => Promise<void> }
const percent = (value: number, total: number) => total > 0 ? Math.round(value / total * 100) : 0

function playSound(type: 'click' | 'correct' | 'wrong') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    if (type === 'click') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(440, now)
      gain.gain.setValueAtTime(0.15, now)
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.06)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.06)
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25)
    } else if (type === 'correct') {
      const notes = [523.25, 659.25, 783.99]
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, now + idx * 0.09)
        gain.gain.setValueAtTime(0.2, now + idx * 0.09)
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.25)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now + idx * 0.09)
        osc.stop(now + idx * 0.09 + 0.25)
      })
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([40, 50, 80])
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(220, now)
      osc.frequency.linearRampToValueAtTime(140, now + 0.25)
      gain.gain.setValueAtTime(0.18, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.25)
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([80])
    }
  } catch {
    // Audio autoplay restrictions or unsupported
  }
}

export function TournamentQuestion({ snapshot: s, remaining, busy, connected, answer }: Props) {
  const q = s.question, reveal = s.reveal
  const participant = s.role === 'participant'
  const deviceButtons = participant && s.presentation?.display_mode === 'projector'
  const mayAnswer = connected && !busy && s.status === 'active' && s.phase === 'answering' && remaining > 0 && !s.me?.answered && s.me?.can_answer
  const number = s.kind === 'tie' ? s.index + 1 : (s.round - 1) * s.questions_per_round + s.index + 1
  const total = s.kind === 'tie' ? s.count : s.presentation?.total_questions ?? s.count
  const meCorrect = reveal && s.me?.answered && s.me.choice === reveal.answer

  const lastReveal = useRef<number | null>(null)
  useEffect(() => {
    if (!reveal || lastReveal.current === s.index) return
    lastReveal.current = s.index
    if (participant && s.me?.answered) {
      if (s.me.choice === reveal.answer && !reveal.void) {
        playSound('correct')
      } else if (!reveal.void) {
        playSound('wrong')
      }
    }
  }, [reveal, s.index, participant, s.me?.answered, s.me?.choice])

  if (!q) return null

  const handleAnswer = (choice: number) => {
    playSound('click')
    void answer(choice)
  }

  return (
    <section className={'ts-question' + (reveal ? ' is-revealed' : '') + (q.prompt.length > 220 || q.options.join('').length > 380 ? ' is-dense' : '')}>
      <div className="ts-question-heading">
        <span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span>
        <span>
          {reveal ? 'Jawaban ditutup' : `${s.answered_count}/${s.joined_count} sudah menjawab`}
        </span>
        <strong className={'ts-timer' + (remaining <= 5000 && !reveal ? ' is-urgent' : '')} role="timer" aria-label="Sisa waktu">
          {reveal ? '✓' : s.status === 'paused' ? 'Ⅱ' : Math.ceil(remaining / 1000)}
          <small>{reveal ? 'hasil' : 'detik'}</small>
        </strong>
      </div>

      {deviceButtons ? (
        <div className="ts-phone-prompt">
          {reveal ? (
            <div className={'ts-phone-feedback ' + (reveal.void ? 'is-void' : !s.me?.answered ? 'is-timeout' : meCorrect ? 'is-correct ts-anim-celebrate' : 'is-wrong ts-anim-shake')}>
              <div className="ts-feedback-icon">
                {reveal.void ? '⚠️' : !s.me?.answered ? '⏱' : meCorrect ? '🎉' : '❌'}
              </div>
              <h1>
                {reveal.void ? 'Soal dibatalkan' : !s.me?.answered ? 'Waktu habis' : meCorrect ? 'Jawabanmu benar!' : 'Belum tepat'}
              </h1>
              {meCorrect && <div className="ts-score-chip">+100 Poin</div>}
              <p>
                {reveal.void ? 'Soal ini tidak dihitung dalam penilaian.' : `Jawaban benar: ${'ABCD'[reveal.answer]}`}
              </p>
            </div>
          ) : s.me?.answered ? (
            <div className="ts-phone-locked ts-anim-pop">
              <div className="ts-locked-circle">
                <span>🔒</span>
                <strong>{'ABCD'[s.me.choice!]}</strong>
              </div>
              <h1>Jawaban Terkunci!</h1>
              <p>Pilihan <strong>{'ABCD'[s.me.choice!]}</strong> sudah diterima server. Tunggu pembahasan di layar proyektor.</p>
            </div>
          ) : (
            <div className="ts-phone-guide">
              <h1>Pilih Jawabanmu</h1>
              <p>Lihat soal di proyektor LCD, lalu tekan tombol A, B, C, atau D.</p>
            </div>
          )}
        </div>
      ) : (
        <div className={'ts-prompt' + (q.image_url ? ' has-image' : '')}>
          <h1>{q.prompt}</h1>
          {q.image_url && <img src={competitionMedia(q.image_url)} alt={q.image_alt || 'Ilustrasi pertanyaan'} />}
        </div>
      )}

      {reveal && !deviceButtons && (
        <div className="ts-answer-chart" aria-label="Statistik pilihan jawaban">
          {q.options.map((option, i) => {
            const isAnswer = i === reveal.answer && !reveal.void
            return (
              <div key={i} className={'ts-result-option ts-color-' + i + (isAnswer ? ' is-correct ts-anim-glow' : '')}>
                <div className="ts-bar-track">
                  <div className="ts-bar" style={{ height: `${Math.max(3, reveal.counts[i] / Math.max(1, reveal.total) * 100)}%` }} />
                  <strong>{reveal.counts[i]}</strong>
                </div>
                <span className="ts-answer-letter">{'ABCD'[i]}</span>
                <p>{option}</p>
                <small>{isAnswer ? `✓ Jawaban benar · ${percent(reveal.counts[i], reveal.total)}%` : `${percent(reveal.counts[i], reveal.total)}% pemain`}</small>
              </div>
            )
          })}
        </div>
      )}

      {(!reveal || deviceButtons) && (!deviceButtons || !s.me?.answered) && (
        <div className="ts-answers" role="group" aria-label="Pilihan jawaban">
          {q.options.map((option, i) => {
            const isSelected = s.me?.choice === i
            const isCorrectReveal = reveal && i === reveal.answer && !reveal.void
            const isWrongReveal = reveal && isSelected && !isCorrectReveal && !reveal.void
            return participant ? (
              <button
                key={i}
                className={
                  'ts-answer ts-color-' + i +
                  (isSelected ? ' is-selected' : '') +
                  (isCorrectReveal ? ' is-correct ts-anim-glow' : '') +
                  (isWrongReveal ? ' is-wrong ts-anim-shake' : '')
                }
                disabled={!mayAnswer}
                aria-label={'Pilih ' + 'ABCD'[i]}
                aria-pressed={isSelected}
                onClick={() => { handleAnswer(i) }}
              >
                <span className="ts-answer-letter">{'ABCD'[i]}</span>
                {!deviceButtons && <strong>{option}</strong>}
                {isCorrectReveal && <span className="ts-choice-check">✓</span>}
                {isWrongReveal && <span className="ts-choice-cross">✕</span>}
              </button>
            ) : (
              <div key={i} className={'ts-answer ts-color-' + i + (isCorrectReveal ? ' is-correct ts-anim-glow' : '')}>
                <span className="ts-answer-letter">{'ABCD'[i]}</span>
                <strong>{option}</strong>
                {isCorrectReveal && <span className="ts-choice-check">✓ Kunci</span>}
              </div>
            )
          })}
        </div>
      )}

      {reveal && (
        <div className="ts-explanation" role="status">
          {reveal.void ? (
            <strong>Soal dibatalkan dari penilaian.</strong>
          ) : (
            <>
              <strong>Jawaban benar: {'ABCD'[reveal.answer]}</strong>
              {reveal.explanation && <span>{reveal.explanation}</span>}
            </>
          )}
          <small>{reveal.blank} tidak menjawab · {reveal.total} pemain</small>
        </div>
      )}

      {participant && !reveal && (
        <p className="ts-answer-status" role="status">
          {busy ? 'Mengirim jawaban…' : !s.me?.can_answer ? 'Babak ini untuk peserta pemecah seri.' : s.me?.answered ? `Jawaban ${'ABCD'[s.me.choice!]} diterima. Menunggu pembahasan…` : s.status === 'paused' ? 'Permainan dijeda guru.' : 'Sentuh tombol jawaban yang kamu pilih (1x kirim).'}
        </p>
      )}
    </section>
  )
}
