import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { playUtiverseLoading } from './utiverse-loading-motion'
import './arcade-loading.css'

export type UtiverseHandoff = { url: string; history: 'assign' | 'replace' }

type Props = {
  active: boolean
  message: string
  title?: string
  provider?: 'utiverse'
  handoff?: UtiverseHandoff | null
}

export function ArcadeLoading({ active, message, title = 'Sebentar, ya…', provider, handoff }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const messageId = useId()
  const utiverse = provider === 'utiverse'

  useLayoutEffect(() => {
    const element = dialog.current
    if (active) {
      element?.showModal()
      element?.focus()
    }
    return () => { element?.close() }
  }, [active])

  useEffect(() => {
    if (!active || !utiverse || !handoff || !dialog.current) return
    return playUtiverseLoading(dialog.current, () => window.location[handoff.history](handoff.url))
  }, [active, utiverse, handoff])

  return createPortal(<dialog ref={dialog} className={`arcade-loading${utiverse ? ' arcade-loading-utiverse' : ''}`} tabIndex={-1} aria-modal="true" aria-busy="true"
    aria-labelledby={titleId} aria-describedby={messageId} onCancel={(event) => event.preventDefault()}>
    {utiverse && <div className="arcade-loading-sky" aria-hidden="true" />}
    <div className="arcade-loading-content">
      <div className="arcade-loading-scene" aria-hidden="true">
        <div className="arcade-loading-mascot"><img src="/assets/landing/arcade-loading-mascot.webp" alt="" width="1254" height="1254" fetchPriority="high" /></div>
        <span className="arcade-loading-tile arcade-loading-tile-quiz"><Icon name="help" /></span>
        <span className="arcade-loading-tile arcade-loading-tile-letter">A</span>
        <span className="arcade-loading-tile arcade-loading-tile-game"><Icon name="game" /></span>
        <span className="arcade-loading-tile arcade-loading-tile-star"><Icon name="spark" /></span>
        {utiverse && <span className="arcade-loading-origin">
          <i className="arcade-loading-token">✦</i>
          <i className="arcade-loading-trail" /><i className="arcade-loading-trail" /><i className="arcade-loading-trail" />
        </span>}
        <i className="arcade-loading-particle arcade-loading-particle-one" />
        <i className="arcade-loading-particle arcade-loading-particle-two" />
        <i className="arcade-loading-particle arcade-loading-particle-three" />
      </div>

      <div className="arcade-loading-copy">
        {utiverse && <div className="arcade-loading-connection" aria-label="UtiPlay menuju Utiverse">
          <span><img src="/assets/brand/utiplay-mark.png" alt="UtiPlay" width="42" height="42" /><strong>UtiPlay</strong></span>
          <i aria-hidden="true" />
          <span>
            <span className="arcade-loading-orbit-slot">
              <img className="arcade-loading-orbit" src="/assets/brand/utiverse-handoff.webp" alt="Utiverse" width="132" height="132" fetchPriority="high" />
            </span>
            <strong>Utiverse</strong>
          </span>
        </div>}
        <h2 id={titleId}>{title}</h2>
        <p id={messageId} className="arcade-loading-message" role="status" aria-live="polite">{message}</p>
        <div className="arcade-loading-energy" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <span key={index} style={{ '--segment': index } as CSSProperties} />)}
        </div>
      </div>
    </div>
    {utiverse && <div className="arcade-loading-arrival" aria-hidden="true">
      <div>
        <div className="arcade-loading-arrival-slot" />
        <strong>Membuka Akun Utiverse…</strong>
        <span>Menyiapkan halaman masuk</span>
      </div>
    </div>}
  </dialog>, document.body)
}
