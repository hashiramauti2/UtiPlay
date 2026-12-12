import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import './arcade-loading.css'

type Props = {
  active: boolean
  message: string
  title?: string
  provider?: 'utiverse'
}

export function ArcadeLoading({ active, message, title = 'Sebentar, ya…', provider }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()

  useLayoutEffect(() => {
    const element = dialog.current
    if (active) {
      element?.showModal()
      element?.focus()
    }
    return () => { element?.close() }
  }, [active])

  return createPortal(<dialog ref={dialog} className="arcade-loading" tabIndex={-1} aria-modal="true" aria-busy="true"
    aria-labelledby={titleId} aria-describedby={messageId} onCancel={(event) => event.preventDefault()}>
    <div className="arcade-loading-content">
      <div className="arcade-loading-scene" aria-hidden="true">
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
        {provider === 'utiverse' && <div className="arcade-loading-connection" aria-label="UtiPlay terhubung ke Utiverse">
          <span><img src="/assets/brand/utiplay-mark.png" alt="UtiPlay" width="42" height="42" /><strong>UtiPlay</strong></span>
          <i aria-hidden="true" />
          <span><img src="/assets/brand/utiverse-icon.png" alt="Utiverse" width="42" height="42" /><strong>Utiverse</strong></span>
        </div>}
        <h2 id={titleId}>{title}</h2>
        <p id={messageId} className="arcade-loading-message" role="status" aria-live="polite">{message}</p>
        <div className="arcade-loading-energy" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <span key={index} style={{ '--segment': index } as CSSProperties} />)}
        </div>
      </div>
    </div>
  </dialog>, document.body)
}
