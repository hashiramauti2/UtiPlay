import { UtiClassSessionStatus } from '../auth/UtiClassSessionStatus'
import { Brand } from './Brand'
import { Icon } from './Icon'
import { StudioLink } from '../auth/StudioLink'

export function AppHeader({ current }: { current: 'games' | 'studio' }) {
  return <header className="app-header">
    <div className="app-header-inner">
      <Brand />
      <nav className="app-navigation" aria-label="Navigasi utama">
        <a href="/#games" title="Game" aria-current={current === 'games' ? 'page' : undefined}><Icon name="game" /><span>Game</span></a>
        <StudioLink title="Studio" aria-current={current === 'studio' ? 'page' : undefined}><Icon name="studio" /><span>Studio</span></StudioLink>
        <a className="app-navigation-about" href="/#how-it-works" title="Cara kerja"><Icon name="settings" /><span>Cara kerja</span></a>
      </nav>
      <UtiClassSessionStatus compact />
    </div>
  </header>
}
