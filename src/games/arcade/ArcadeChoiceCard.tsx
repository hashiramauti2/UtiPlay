import { useContext } from 'react'
import { GameReadingContext } from '../shared/game-reading-context'
import { TextButton } from './ArenaContent'

export function ArcadeChoiceCard({ text, letter, position, eliminated, onChoose }: { text: string; letter: string; position: number; eliminated: boolean; onChoose: () => void }) {
  const { inline } = useContext(GameReadingContext)
  return <div className="mc-answer-slot">
    <TextButton text={text} fitText minimum={inline ? 12 : 13} choiceLetter={letter} className={`am-choice am-choice-opt-${position % 4}${eliminated ? ' is-eliminated' : ''}`} disabled={eliminated} aria-label={`${letter}: ${text}${eliminated ? ', dieliminasi oleh 50:50' : ''}`} onClick={onChoose}>
      <span className="ap-choice-letter" aria-hidden="true">{letter}</span>
    </TextButton>
  </div>
}
