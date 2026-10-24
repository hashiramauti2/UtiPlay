import type { ReactNode } from 'react'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import { Icon, type IconName } from '../../ui/Icon'

export function LiveRulebook({ children }: { children: ReactNode }) {
  return <details className="live-rulebook"><summary><Icon name="help" />Cara main dan aturan<Icon name="chevronDown" /></summary>{children}</details>
}

export function LiveHero({ label, title, description, compact = false, icon = 'game' }: { label: string; title: string; description?: string; compact?: boolean; icon?: IconName }) {
  return <header className={`live-hero${compact ? ' live-hero-compact' : ''}`}>
    <img className="live-hero-art" src="/assets/arcade/lobby-hero.webp" alt="" width={2172} height={724} />
    {!compact && <HeroAtmosphere />}
    <div className="live-hero-copy"><p className="live-eyebrow"><Icon name={icon} />{label}</p><h1>{title}</h1>{description && <p className="live-intro">{description}</p>}</div>
  </header>
}

export function LiveResultBanner({ title, description, children, team = false }: { title: string; description: string; children?: ReactNode; team?: boolean }) {
  return <section className={`live-victory${team ? ' live-victory-team' : ''}`}>
    <span className="live-victory-emblem" aria-hidden="true"><Icon name={team ? 'shield' : 'trophy'} /><Icon className="live-victory-spark" name="spark" /></span>
    <div className="live-victory-copy"><p className="live-eyebrow">{team ? 'Satu kelas. Satu tim.' : 'Hasil permainan'}</p><h2>{title}</h2><p>{description}</p>{children}</div>
  </section>
}
