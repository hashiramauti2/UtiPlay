import type { CSSProperties } from 'react'
import { Brand } from './Brand'
import { Icon } from './Icon'
import './arcade-loading.css'

type Props = {
  message: string
  title?: string
}

export function ArcadeLoading({ message, title = 'Petualangan segera dimulai.' }: Props) {
  return <main className="arcade-loading" aria-busy="true">
    <div className="arcade-loading-horizon" aria-hidden="true" />
    <div className="arcade-loading-content">
      <Brand linked={false} className="arcade-loading-brand" />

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
        <h1>{title}</h1>
        <p className="arcade-loading-message" role="status" aria-live="polite">{message}</p>
        <div className="arcade-loading-energy" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <span key={index} style={{ '--segment': index } as CSSProperties} />)}
        </div>
        <p className="arcade-loading-caption">Ruang untuk belajar. Waktu untuk bermain.</p>
      </div>
    </div>
  </main>
}
