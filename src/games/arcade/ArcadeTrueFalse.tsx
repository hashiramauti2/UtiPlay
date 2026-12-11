import { Icon } from '../../ui/Icon'
import { ArcadeQuestionImage } from './ArcadeQuestionImage'
import { ArcadePrompt } from './ArcadePrompt'
import type { ChallengeCommand, TrueFalseQuestion } from './engine'

export function ArcadeTrueFalse({ question, onAction }: { question: TrueFalseQuestion; onAction: (command: ChallengeCommand) => void }) {
  const imageSource = question.imageUrl ?? ''
  const hasImage = Boolean(imageSource)
  const imageAlt = question.imageAlt || 'Ilustrasi pernyataan'
  return <div className={`tf-challenge${hasImage ? ' tf-has-image' : ''}${question.prompt.length > 180 ? ' tf-long-prompt' : ''}`}>
    {hasImage && <ArcadeQuestionImage key={imageSource} source={imageSource} alt={imageAlt} title="Ilustrasi pernyataan" className="tf-picture" />}
    <div className="tf-statement-panel">
      <span className="mc-type"><Icon name="check" />True or False</span>
      <div className="tf-statement-row">
        <ArcadePrompt text={question.prompt} className="tf-prompt" statement imageSource={imageSource} imageAlt={imageAlt} />
        {!hasImage && <img className="tf-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" width="256" height="256" aria-hidden="true" />}
      </div>
    </div>
    <div className="tf-options" role="group" aria-label="Benar atau Salah">
      <button type="button" className="tf-card tf-true" aria-label="Benar (True)" onClick={() => onAction({ kind: 'truth', value: true })}><Icon name="check" /><span>Benar<small>True</small></span></button>
      <button type="button" className="tf-card tf-false" aria-label="Salah (False)" onClick={() => onAction({ kind: 'truth', value: false })}><Icon name="close" /><span>Salah<small>False</small></span></button>
    </div>
  </div>
}
