import { useEffect, useRef } from 'react'
import { competitionMedia, type TournamentSnapshot } from '../../services/tournament-api'
import { useFitText } from '../arcade/use-fit-text'
import { usePhoneLayout } from '../shared/use-phone-layout'
import './tournament-stage.css'

type Props = { snapshot: TournamentSnapshot; remaining: number; busy: boolean; connected: boolean; answer: (choice: number) => Promise<void> }

/** Phone copy reserves readable wrapping; the LCD fits complete copy in fixed slots. */
function TournamentText({ text, prompt = false, readable = false }: { text: string; prompt?: boolean; readable?: boolean }) {
  const ref = useFitText(text, { minimum: readable ? 15 : 8 })
  return <div ref={ref} className={prompt ? 'ts-text-fit ts-prompt-fit' : 'ts-text-fit ts-option-fit'} data-floor-copy={readable ? text : undefined}>
    {prompt ? <h1 data-fit-text>{text}</h1> : <strong data-fit-text>{text}</strong>}
  </div>
}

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
  const phone = usePhoneLayout()
  const readable = phone && participant && !deviceButtons
  const mayAnswer = connected && !busy && s.status === 'active' && s.phase === 'answering' && remaining > 0 && !s.me?.answered && s.me?.can_answer
  const number = s.kind === 'tie' ? s.index + 1 : (s.round - 1) * s.questions_per_round + s.index + 1
  const total = s.kind === 'tie' ? s.count : s.presentation?.total_questions ?? s.count
  const meCorrect = reveal && s.me?.answered && s.me.choice === reveal.answer
  const myRank = s.ranking?.find(r => r.id === s.me?.id)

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
    <section className={'ts-question' + (participant && !deviceButtons ? ' ts-device-question' : '') + (reveal ? ' is-revealed' : '') + (q.prompt.length > 140 || q.options.join('').length > 260 ? ' is-dense' : '')}>
      <div className="ts-question-heading">
        <span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span>

        <div className="ts-live-counter" role="status" aria-label="Jumlah peserta menjawab">
          <span className="ts-counter-icon">👥</span>
          <div className="ts-counter-info">
            <div className="ts-counter-numbers">
              <strong className="ts-counter-current">{s.answered_count}</strong>
              <span className="ts-counter-divider">/</span>
              <span className="ts-counter-total">{s.joined_count}</span>
            </div>
            <span className="ts-counter-label">{reveal ? 'Jawaban Masuk' : 'Sudah Menjawab'}</span>
          </div>
        </div>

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
              {myRank && (
                <div className="ts-phone-standing">
                  <span>Peringkatmu:</span>
                  <strong>#{myRank.rank} ({myRank.score} Poin)</strong>
                </div>
              )}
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
          <TournamentText text={q.prompt} prompt readable={readable} />
          {q.image_url && <img src={competitionMedia(q.image_url)} alt={q.image_alt || 'Ilustrasi pertanyaan'} />}
        </div>
      )}

      {reveal && !deviceButtons && (
        <div className="ts-reveal-chart" aria-label="Statistik pilihan jawaban">
          {q.options.map((option, i) => {
            const count = reveal.counts[i] ?? 0
            const isAnswer = i === reveal.answer && !reveal.void
            const maxCount = Math.max(1, ...reveal.counts)
            const heightPct = Math.round((count / maxCount) * 100)
            const shapes = ['▲', '◆', '●', '■']
            return (
              <div key={i} className={'ts-reveal-bar-col ts-color-' + i + (isAnswer ? ' is-correct' : '')}>
                <div className="ts-bar-pill">
                  <strong>{count}</strong>
                  <span className="ts-bar-unit">siswa</span>
                  {isAnswer && <span className="ts-bar-check">✓</span>}
                </div>
                <div className="ts-bar-stem-wrapper">
                  <div
                    className="ts-bar-stem"
                    style={{ height: `${count > 0 ? Math.max(16, heightPct) : 8}%` }}
                  />
                </div>
                <span className="ts-bar-shape">{shapes[i]}</span>
              </div>
            )
          })}
        </div>
      )}

      {q.options.length > 0 && (!deviceButtons || !s.me?.answered) && (
        <div className="ts-answers" role="group" aria-label="Pilihan jawaban">
          {q.options.map((option, i) => {
            const isSelected = s.me?.choice === i
            const isCorrectReveal = reveal && i === reveal.answer && !reveal.void
            const isWrongDimmed = reveal && !isCorrectReveal && !reveal.void
            const shapes = ['▲', '◆', '●', '■']
            return participant ? (
              <button
                key={i}
                className={
                  'ts-answer ts-color-' + i +
                  (isSelected ? ' is-selected' : '') +
                  (isCorrectReveal ? ' is-correct-reveal ts-anim-glow' : '') +
                  (isWrongDimmed ? ' is-dimmed' : '')
                }
                disabled={!mayAnswer}
                aria-label={'Pilih ' + 'ABCD'[i]}
                aria-pressed={isSelected}
                onClick={() => { handleAnswer(i) }}
              >
                <span className="ts-answer-letter"><span aria-hidden="true">{shapes[i]}</span>{'ABCD'[i]}</span>
                {!deviceButtons && <TournamentText text={option} readable={readable} />}
                {isCorrectReveal && <span className="ts-choice-check">✓</span>}
                {isWrongDimmed && <span className="ts-choice-cross">✕</span>}
              </button>
            ) : (
              <div
                key={i}
                className={
                  'ts-answer ts-color-' + i +
                  (isCorrectReveal ? ' is-correct-reveal ts-anim-glow' : '') +
                  (isWrongDimmed ? ' is-dimmed' : '')
                }
              >
                <span className="ts-answer-letter"><span aria-hidden="true">{shapes[i]}</span>{'ABCD'[i]}</span>
                <TournamentText text={option} />
                {isCorrectReveal && <span className="ts-choice-check">✓ Jawaban Benar</span>}
                {isWrongDimmed && <span className="ts-choice-cross">✕</span>}
              </div>
            )
          })}
        </div>
      )}

      {reveal && (
        <div className="ts-explanation" role="status">
          <div className="ts-explanation-main">
            {reveal.void ? (
              <strong>Soal dibatalkan dari penilaian.</strong>
            ) : (
              <TournamentText text={`Kunci: ${'ABCD'[reveal.answer]}${!deviceButtons && reveal.explanation ? ' — ' + reveal.explanation : ''}`} readable={readable} />
            )}
          </div>
          <small>{reveal.blank} tidak menjawab · {reveal.total} peserta</small>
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
