import { TextButton } from './ArenaContent'
import { useFitText } from './use-fit-text'

export function ArcadeChoiceCard({ text, letter, position, eliminated, onChoose }: { text: string; letter: string; position: number; eliminated: boolean; onChoose: () => void }) {
  const ref = useFitText(text)
  return <div ref={ref} className="mc-answer-slot">
    <TextButton text={text} fitText className={`am-choice am-choice-opt-${position % 4}${eliminated ? ' is-eliminated' : ''}`} disabled={eliminated} aria-label={`${letter}: ${text}${eliminated ? ', dieliminasi oleh 50:50' : ''}`} onClick={onChoose}>
      <span className="ap-choice-letter" aria-hidden="true">{letter}</span>
    </TextButton>
  </div>
}
