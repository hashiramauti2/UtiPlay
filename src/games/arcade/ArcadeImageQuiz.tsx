import { useState, type CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { useFitText } from './use-fit-text'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeImageQuiz({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const [imageError, setImageError] = useState(false)
  const prompt = useFitText(question.prompt)
  const order = run.orders[run.index]
  const longAnswers = question.options.some((text) => text.length > 48)
  const blur = `blur(${run.hintUsed ? 5 : 18}px)`
  return <div className={`am-choice-challenge has-image iq-challenge${longAnswers ? ' iq-long-answers' : ''}${question.prompt.length > 180 ? ' iq-long-prompt' : ''}`} style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
    <div className="ap-picture">
      <div className="am-quiz-image">{imageError ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <>
        <img src={question.imageUrl} alt={question.imageAlt} style={{ filter: blur }} onError={() => setImageError(true)} />
        <div className="ap-image-inspect"><ReadMore title="Amati gambar" label="Lihat gambar"><img src={question.imageUrl} alt={question.imageAlt} style={{ filter: blur }} /></ReadMore></div>
      </>}</div>
      <button type="button" className="ui-button am-image-clue" disabled={run.hintUsed || imageError} onClick={() => onAction({ kind: 'hint' })}><Icon name="bolt" />{run.accuracyScoring ? run.hintUsed ? 'Petunjuk dipakai' : 'Buka petunjuk' : run.hintUsed ? 'Petunjuk dipakai · −50 poin' : 'Buka petunjuk · −50 poin'}</button>
    </div>
    <div className="iq-question"><div ref={prompt} className="ap-prompt iq-prompt"><p className="am-question-prompt" data-fit-text>{question.prompt}</p></div>{question.prompt.length > 64 && <ReadMore title="Pertanyaan" label="Baca soal">{question.prompt}</ReadMore>}</div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options iq-options">
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
    <aside className="iq-help"><Icon name="help" /><div><p>Kenali gambar yang diburamkan, lalu pilih jawaban yang benar.</p><small>{run.accuracyScoring ? 'Petunjuk tersedia. Waktu tetap berjalan.' : 'Petunjuk mengurangi 50 poin dari hasil soal.'}</small></div></aside>
  </div>
}
