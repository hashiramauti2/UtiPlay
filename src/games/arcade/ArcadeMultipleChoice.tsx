import { useState, type CSSProperties } from 'react'
import { Icon } from '../../ui/Icon'
import { ReadMore } from './ArenaContent'
import { ArcadePrompt } from './ArcadePrompt'
import { ArcadeChoiceCard } from './ArcadeChoiceCard'
import { resolveArcadeImageUrl } from './image-source'
import type { ArcadeRun, ChallengeCommand, ChoiceQuestion } from './engine'

export function ArcadeMultipleChoice({ question, run, onAction }: { question: ChoiceQuestion; run: ArcadeRun; onAction: (command: ChallengeCommand) => void }) {
  const [imageError, setImageError] = useState(false)
  const order = run.orders[run.index]
  const imageSrc = resolveArcadeImageUrl(question.imageUrl)
  const hasImage = Boolean(imageSrc)
  const imageAlt = question.imageAlt || 'Ilustrasi soal'
  return <div className={`am-choice-challenge mc-challenge${hasImage ? ' has-image mc-has-image' : ''}${question.prompt.length > 180 ? ' mc-long-prompt' : ''}${question.options.some((text) => text.length > 80) ? ' mc-long-answers' : ''}${order.length === 2 ? ' mc-two-choices' : ''}`} style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
    {hasImage && <div className="ap-picture mc-picture">
      <div className="am-quiz-image">{imageError ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <>
        <img src={imageSrc} alt={imageAlt} onError={() => setImageError(true)} />
        <div className="ap-image-inspect"><ReadMore title="Ilustrasi soal" label="Lihat gambar"><img src={imageSrc} alt={imageAlt} /></ReadMore></div>
      </>}</div>
    </div>}
    <div className="mc-question-panel">
      <div className="mc-question-copy">
        <span className="mc-type"><Icon name="grid" />Multiple Choice</span>
        <ArcadePrompt text={question.prompt} className="mc-prompt" imageSrc={imageSrc} imageAlt={imageAlt} />
      </div>
      {!hasImage && <img className="mc-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" aria-hidden="true" width="256" height="256" />}
    </div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options mc-options" style={{ '--mc-count': order.length, '--mc-rows': Math.ceil(order.length / 2) } as CSSProperties}>
      {order.map((index, position) => <ArcadeChoiceCard key={index} text={question.options[index]} letter={String.fromCharCode(65 + position)} position={position} eliminated={run.eliminatedChoices.includes(index)} onChoose={() => onAction({ kind: 'choice', index })} />)}
    </div>
  </div>
}
