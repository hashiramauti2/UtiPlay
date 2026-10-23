import type { CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeAudioPlayer } from './ArcadeAudioPlayer'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { ReadMore } from './ArenaContent'
import { useFitText } from './use-fit-text'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeAudioQuiz({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const prompt = useFitText(question.prompt)
  const order = run.orders[run.index]
  return <div className={`am-choice-challenge aq-challenge${question.options.some((text) => text.length > 80) ? ' aq-long-answers' : ''}`} style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
    <div className="aq-question">
      <span className="aq-type"><Icon name="volume" />Tebak Audio</span>
      <div ref={prompt} className="ap-prompt aq-prompt"><p className="am-question-prompt" data-fit-text>{question.prompt}</p></div>
      {question.prompt.length > 64 && <ReadMore title="Pertanyaan" label="Baca soal">{question.prompt}</ReadMore>}
    </div>
    <ArcadeAudioPlayer source={question.audioUrl ?? ''} />
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options aq-options">
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
  </div>
}
