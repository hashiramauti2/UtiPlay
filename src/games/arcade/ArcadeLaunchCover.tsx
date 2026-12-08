import type { ReactNode, Ref } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover, type ArcadeCover } from './covers'

export function ArcadeLaunchCover({ packId, title, cover, eyebrow, status, headingRef, children }: {
  packId: string
  title: string
  cover?: ArcadeCover | null
  eyebrow: ReactNode
  status?: ReactNode
  headingRef: Ref<HTMLHeadingElement>
  children: ReactNode
}) {
  const art = cover ?? defaultArcadeCover(packId)
  return <section className={`am-launch${title.length > 70 ? ' am-launch-long-title' : ''}`} aria-label="Siap bermain">
    <div className="am-launch-hero">
      {status}
      <div className={`am-launch-art am-challenge-${coverStyle(art).tone}`} aria-hidden="true">
        <span className="am-art-orbit" />
        <ArcadeCoverArt cover={art} />
        <span className="am-art-spark am-art-spark-one"><Icon name="spark" /></span>
        <span className="am-art-spark am-art-spark-two"><Icon name="bolt" /></span>
      </div>
      <div className="am-launch-title">
        <span className="am-stage-eyebrow">{eyebrow}</span>
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      </div>
    </div>
    <div className="am-launch-copy">{children}</div>
  </section>
}
