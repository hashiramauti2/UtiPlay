import type { CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeAudioPlayer } from './ArcadeAudioPlayer'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { ArcadePrompt } from './ArcadePrompt'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeAudioQuiz({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const order = run.orders[run.index]
  return <div className={`am-choice-challenge aq-challenge${question.options.some((text) => text.length > 80) ? ' aq-long-answers' : ''}`} style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
    <div className="aq-question">
      <span className="aq-type"><Icon name="volume" />Tebak Audio</span>
      <ArcadePrompt text={question.prompt} className="aq-prompt" />
    </div>
    <ArcadeAudioPlayer source={question.audioUrl ?? ''} />
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options aq-options">
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
  </div>
}
