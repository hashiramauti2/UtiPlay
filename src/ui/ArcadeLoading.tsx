import { useEffect, useId, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import './arcade-loading.css'

type Props = {
  message: string
  title?: string
}

export function ArcadeLoading({ message, title = 'Sebentar, ya…' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    element?.focus()
    return () => { element?.close() }
  }, [])

  return createPortal(<dialog ref={dialog} className="arcade-loading" tabIndex={-1} aria-modal="true" aria-busy="true"
    aria-labelledby={titleId} aria-describedby={messageId} onCancel={(event) => event.preventDefault()}>
    <div className="arcade-loading-content">
      <div className="arcade-loading-scene" aria-hidden="true">
        <div className="arcade-loading-beam" />
        <div className="arcade-loading-platform" />
        <div className="arcade-loading-mascot"><img src="/assets/landing/arcade-loading-mascot.webp" alt="" width="1254" height="1254" fetchPriority="high" /></div>
        <span className="arcade-loading-tile arcade-loading-tile-quiz"><Icon name="help" /></span>
        <span className="arcade-loading-tile arcade-loading-tile-letter">A</span>
        <span className="arcade-loading-tile arcade-loading-tile-game"><Icon name="game" /></span>
        <span className="arcade-loading-tile arcade-loading-tile-star"><Icon name="spark" /></span>
        <i className="arcade-loading-particle arcade-loading-particle-one" />
        <i className="arcade-loading-particle arcade-loading-particle-two" />
        <i className="arcade-loading-particle arcade-loading-particle-three" />
      </div>

      <div className="arcade-loading-copy">
        <h2 id={titleId}>{title}</h2>
        <p id={messageId} className="arcade-loading-message" role="status" aria-live="polite">{message}</p>
        <div className="arcade-loading-energy" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <span key={index} style={{ '--segment': index } as CSSProperties} />)}
        </div>
      </div>
    </div>
  </dialog>, document.body)
}
