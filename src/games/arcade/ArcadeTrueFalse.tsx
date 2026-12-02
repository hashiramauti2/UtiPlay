import { useState } from 'react'
import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { ArcadePrompt } from './ArcadePrompt'
import { resolveArcadeImageUrl } from './image-source'
import type { ChallengeCommand, TrueFalseQuestion } from './engine'

export function ArcadeTrueFalse({ question, onAction }: { question: TrueFalseQuestion; onAction: (command: ChallengeCommand) => void }) {
  const [imageError, setImageError] = useState(false)
  const imageSrc = resolveArcadeImageUrl(question.imageUrl)
  const hasImage = Boolean(imageSrc)
  const imageAlt = question.imageAlt || 'Ilustrasi pernyataan'
  return <div className={`tf-challenge${hasImage ? ' tf-has-image' : ''}${question.prompt.length > 180 ? ' tf-long-prompt' : ''}`}>
    {hasImage && <div className="ap-picture tf-picture">
      <div className="am-quiz-image">{imageError ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <>
        <img src={imageSrc} alt={imageAlt} onError={() => setImageError(true)} />
        <div className="ap-image-inspect"><ReadMore title="Ilustrasi pernyataan" label="Lihat gambar"><img src={imageSrc} alt={imageAlt} /></ReadMore></div>
      </>}</div>
    </div>}
    <div className="tf-statement-panel">
      <span className="mc-type"><Icon name="check" />True or False</span>
      <div className="tf-statement-row">
        <ArcadePrompt text={question.prompt} className="tf-prompt" statement imageSrc={imageSrc} imageAlt={imageAlt} />
        {!hasImage && <img className="tf-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" width="256" height="256" aria-hidden="true" />}
      </div>
    </div>
    <div className="tf-options" role="group" aria-label="Benar atau Salah">
      <button type="button" className="tf-card tf-true" aria-label="Benar (True)" onClick={() => onAction({ kind: 'truth', value: true })}><Icon name="check" /><span>Benar<small>True</small></span></button>
      <button type="button" className="tf-card tf-false" aria-label="Salah (False)" onClick={() => onAction({ kind: 'truth', value: false })}><Icon name="close" /><span>Salah<small>False</small></span></button>
    </div>
  </div>
}
