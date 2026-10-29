import { competitionMedia, type TournamentSnapshot } from '../../services/tournament-api'
import './tournament-stage.css'

type Props = { snapshot: TournamentSnapshot; remaining: number; busy: boolean; connected: boolean; answer: (choice: number) => Promise<void> }
const percent = (value: number, total: number) => total > 0 ? Math.round(value / total * 100) : 0

export function TournamentQuestion({ snapshot: s, remaining, busy, connected, answer }: Props) {
  const q = s.question, reveal = s.reveal
  if (!q) return null
  const participant = s.role === 'participant'
  const deviceButtons = participant && s.presentation?.display_mode === 'projector'
  const mayAnswer = connected && !busy && s.status === 'active' && s.phase === 'answering' && remaining > 0 && !s.me?.answered && s.me?.can_answer
  const number = s.kind === 'tie' ? s.index + 1 : (s.round - 1) * s.questions_per_round + s.index + 1
  const total = s.kind === 'tie' ? s.count : s.presentation?.total_questions ?? s.count
  const meCorrect = reveal && s.me?.answered && s.me.choice === reveal.answer
  return (<section className={'ts-question' + (reveal ? ' is-revealed' : '') + (q.prompt.length > 220 || q.options.join('').length > 380 ? ' is-dense' : '')}>
        <div className="ts-question-heading"><span className="ts-kicker">{s.kind === 'tie' ? 'PEMECAH SERI · ' : ''}SOAL {number} / {total}</span><span>{reveal ? 'Jawaban ditutup' : `${s.answered_count}/${s.joined_count} sudah menjawab`}</span><strong className={'ts-timer' + (remaining <= 5000 && !reveal ? ' is-urgent' : '')} role="timer" aria-label="Sisa waktu">{reveal ? '✓' : s.status === 'paused' ? 'Ⅱ' : Math.ceil(remaining / 1000)}<small>{reveal ? 'hasil' : 'detik'}</small></strong></div>
        {deviceButtons ? <div className="ts-phone-prompt"><h1>{reveal ? reveal.void ? 'Soal dibatalkan' : !s.me?.answered ? 'Waktu habis' : meCorrect ? 'Jawabanmu benar!' : 'Belum tepat' : s.me?.answered ? 'Jawaban terkirim!' : 'Lihat soal di LCD'}</h1><p>{reveal ? reveal.void ? 'Soal ini tidak dihitung dalam skor.' : `Jawaban benar: ${'ABCD'[reveal.answer]}` : s.me?.answered ? 'Tunggu hasil jawaban bersama pemain lain.' : 'Pilih tombol yang sesuai dengan jawabanmu.'}</p></div> : <div className={'ts-prompt' + (q.image_url ? ' has-image' : '')}><h1>{q.prompt}</h1>{q.image_url && <img src={competitionMedia(q.image_url)} alt={q.image_alt || 'Ilustrasi pertanyaan'} />}</div>}
        {reveal && !deviceButtons && <div className="ts-answer-chart" aria-label="Statistik pilihan jawaban">{q.options.map((option, i) => <div key={i} className={'ts-result-option ts-color-' + i + (i === reveal.answer && !reveal.void ? ' is-correct' : '')}><div className="ts-bar-track"><div className="ts-bar" style={{ height: `${Math.max(3, reveal.counts[i] / Math.max(1, reveal.total) * 100)}%` }} /><strong>{reveal.counts[i]}</strong></div><span className="ts-answer-letter">{'ABCD'[i]}</span><p>{option}</p><small>{i === reveal.answer && !reveal.void ? `✓ Jawaban benar · ${percent(reveal.counts[i], reveal.total)}%` : `${percent(reveal.counts[i], reveal.total)}% pemain`}</small></div>)}</div>}
        {(!reveal || deviceButtons) && <div className="ts-answers" role="group" aria-label="Pilihan jawaban">{q.options.map((option, i) => participant ? <button key={i} className={'ts-answer ts-color-' + i + (s.me?.choice === i ? ' is-selected' : '') + (reveal && i === reveal.answer && !reveal.void ? ' is-correct' : '')} disabled={!mayAnswer} aria-label={'Pilih ' + 'ABCD'[i]} aria-pressed={s.me?.choice === i} onClick={() => { void answer(i) }}><span className="ts-answer-letter">{'ABCD'[i]}</span>{!deviceButtons && <strong>{option}</strong>}{reveal && i === reveal.answer && !reveal.void && <span>✓</span>}</button> : <div key={i} className={'ts-answer ts-color-' + i}><span className="ts-answer-letter">{'ABCD'[i]}</span><strong>{option}</strong></div>)}</div>}
        {reveal && <div className="ts-explanation" role="status">{reveal.void ? <strong>Soal dibatalkan dari penilaian.</strong> : <><strong>Jawaban benar: {'ABCD'[reveal.answer]}</strong>{reveal.explanation && <span>{reveal.explanation}</span>}</>}<small>{reveal.blank} tidak menjawab · {reveal.total} pemain</small></div>}
        {participant && !reveal && <p className="ts-answer-status" role="status">{busy ? 'Mengirim jawaban…' : !s.me?.can_answer ? 'Babak ini untuk peserta pemecah seri.' : s.me?.answered ? `Jawaban ${'ABCD'[s.me.choice!]} diterima. Menunggu hasil…` : s.status === 'paused' ? 'Permainan dijeda guru.' : 'Jawaban hanya dapat dikirim satu kali.'}</p>}
      </section>);
}
