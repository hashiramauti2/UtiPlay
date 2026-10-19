import type { CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { useFitText } from './use-fit-text'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeMultipleChoice({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const prompt = useFitText(question.prompt)
  const order = run.orders[run.index]
  return <div className={`am-choice-challenge mc-challenge${question.prompt.length > 180 ? ' mc-long-prompt' : ''}${question.options.some((text) => text.length > 80) ? ' mc-long-answers' : ''}${order.length === 2 ? ' mc-two-choices' : ''}`} style={{ '--mc-count': order.length } as CSSProperties}>
    <div className="mc-question-panel">
      <div className="mc-question-copy">
        <span className="mc-type"><Icon name="grid" />Multiple Choice</span>
        <div ref={prompt} className="ap-prompt mc-prompt"><p className="am-question-prompt" data-fit-text>{question.prompt}</p></div>
      </div>
      <img className="mc-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" aria-hidden="true" width="256" height="256" />
      {question.prompt.length > 64 && <div className="mc-read-question"><ReadMore title="Pertanyaan" label="Baca soal">{question.prompt}</ReadMore></div>}
    </div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options" style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
  </div>
}
