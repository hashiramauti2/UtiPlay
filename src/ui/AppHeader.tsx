import { UtiClassSessionStatus } from '../auth/UtiClassSessionStatus'
import { Brand } from './Brand'
import { Icon } from './Icon'

export function AppHeader({ current }: { current: 'games' | 'studio' }) {
  return <header className="app-header">
    <div className="app-header-inner">
      <Brand />
      <nav className="app-navigation" aria-label="Navigasi utama">
        <a href="/#games" aria-current={current === 'games' ? 'page' : undefined}><Icon name="game" /><span>Game</span></a>
        <a href="/?view=studio" aria-current={current === 'studio' ? 'page' : undefined}><Icon name="studio" /><span>Studio</span></a>
        <a className="app-navigation-about" href="/#how-it-works"><Icon name="settings" /><span>Cara kerja</span></a>
      </nav>
      <UtiClassSessionStatus compact />
    </div>
  </header>
}
