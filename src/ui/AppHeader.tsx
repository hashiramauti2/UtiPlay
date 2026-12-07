import { UtiClassSessionStatus } from '../auth/UtiClassSessionStatus'
import { Brand } from './Brand'
import { Icon } from './Icon'
import { StudioLink } from '../auth/StudioLink'
import { StudentAssessmentsLink } from '../auth/StudentAssessmentsLink'
import './lobby.css'

export function AppHeader({ current, backToGames = false }: { current: 'games' | 'studio'; backToGames?: boolean }) {
  return <header className="app-header">
    <div className="app-header-inner">
      <Brand />
      <nav className="app-navigation" aria-label="Navigasi utama">
        <a className={backToGames ? 'app-navigation-back' : undefined} href="/#games" title={backToGames ? 'Jelajahi game lainnya' : 'Game'} aria-current={current === 'games' && !backToGames ? 'page' : undefined}><Icon name={backToGames ? 'arrowLeft' : 'game'} /><span>{backToGames ? 'Semua game' : 'Game'}</span></a>
        <StudioLink title="Studio" aria-current={current === 'studio' ? 'page' : undefined}><Icon name="studio" /><span>Studio</span></StudioLink>
        <StudentAssessmentsLink title="Asesmen Saya"><Icon name="shield" /><span>Asesmen</span></StudentAssessmentsLink>
        <a className="app-navigation-about" href="/#how-it-works" title="Cara kerja"><Icon name="settings" /><span>Cara kerja</span></a>
      </nav>
      <UtiClassSessionStatus compact />
    </div>
  </header>
}
