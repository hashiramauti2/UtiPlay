import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { useFitText } from './use-fit-text'
import type { ChallengeCommand, TrueFalseQuestion } from './engine'

export function ArcadeTrueFalse({ question, onAction }: { question: TrueFalseQuestion; onAction: (command: ChallengeCommand) => void }) {
  const prompt = useFitText(question.prompt)
  return <div className={`tf-challenge${question.prompt.length > 180 ? ' tf-long-prompt' : ''}`}>
    <div className="tf-statement-panel">
      <span className="mc-type"><Icon name="check" />True or False</span>
      <div className="tf-statement-row"><div ref={prompt} className="ap-prompt tf-prompt"><p data-fit-text>{question.prompt}</p></div><img className="tf-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" width="256" height="256" aria-hidden="true" /></div>
      {question.prompt.length > 180 && <ReadMore title="Pernyataan" label="Baca pernyataan">{question.prompt}</ReadMore>}
    </div>
    <div className="tf-options" role="group" aria-label="Benar atau Salah">
      <button type="button" className="tf-card tf-true" aria-label="Benar (True)" onClick={() => onAction({ kind: 'truth', value: true })}><Icon name="check" /><span>Benar<small>True</small></span></button>
      <button type="button" className="tf-card tf-false" aria-label="Salah (False)" onClick={() => onAction({ kind: 'truth', value: false })}><Icon name="close" /><span>Salah<small>False</small></span></button>
    </div>
  </div>
}
