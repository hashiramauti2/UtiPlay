import { useRef, useState } from 'react'
import { Icon } from '../ui/Icon'
import { useGameVisibility } from '../games/game-visibility'
import { STUDIO_GAMES, STUDIO_GAME_ACCESS, type StudioGame, type StudioSection } from './studio-navigation'

type Props = { section: StudioSection; game: StudioGame; onNavigate: (section: StudioSection, game?: StudioGame) => void; compact?: boolean }

export function StudioNavigation({ section, game, onNavigate, compact = false }: Props) {
  const { catalog } = useGameVisibility()
  const [gamesOpen, setGamesOpen] = useState(true)
  const drawer = useRef<HTMLDialogElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const close = () => { drawer.current?.close(); menuButton.current?.focus() }
  const go = (next: StudioSection, nextGame?: StudioGame) => { close(); onNavigate(next, nextGame) }
  const navigation = (mobile: boolean) => <>
    <div className="studio-sidebar-heading"><span className="studio-sidebar-emblem"><Icon name="studio" /></span><strong>Studio</strong>{mobile && <button type="button" className="studio-menu-button" aria-label="Tutup menu Studio" onClick={close}><Icon name="close" /></button>}</div>
    <nav className="studio-side-nav" aria-label={mobile ? 'Menu Studio seluler' : 'Menu Studio'}>
      <button type="button" aria-current={section === 'dashboard' ? 'page' : undefined} onClick={() => go('dashboard')}><Icon name="grid" />Dashboard</button>
      <button type="button" aria-current={section === 'games' && game === 'question-bank' ? 'page' : undefined} onClick={() => go('games', 'question-bank')}><Icon name={catalog?.games['live-tournament'].available ? 'layers' : 'lock'} />Bank Soal</button>
      <button type="button" aria-current={section === 'reports' ? 'page' : undefined} onClick={() => go('reports')}><Icon name="trophy" />Laporan</button>
      <a className="studio-monitor-nav" href="/?view=monitor" target="_blank" rel="noopener"><Icon name="monitor" />Monitor Kelas<Icon name="arrowUpRight" /></a>
      <button type="button" className={section === 'games' && game !== 'question-bank' ? 'studio-nav-parent-active' : ''} aria-expanded={gamesOpen} aria-controls={mobile ? 'studio-mobile-games' : 'studio-sidebar-games'} onClick={() => setGamesOpen((open) => !open)}><Icon name="game" />Game<Icon name="chevronDown" className={gamesOpen ? 'studio-chevron-open' : ''} /></button>
      <div id={mobile ? 'studio-mobile-games' : 'studio-sidebar-games'} className="studio-nav-games" hidden={!gamesOpen}>
        <nav aria-label={mobile ? 'Pilih permainan seluler' : 'Pilih permainan'}>
          {STUDIO_GAMES.map((item) => <button key={item.id} type="button" aria-current={section === 'games' && game === item.id ? 'page' : undefined} onClick={() => go('games', item.id)}><span className={`studio-game-dot studio-dot-${item.id}`} />{item.name}{catalog?.games[STUDIO_GAME_ACCESS[item.id]].available === false && <Icon name="lock" />}</button>)}
        </nav>
      </div>
      {catalog?.superadmin && <button type="button" aria-current={section === 'game-access' ? 'page' : undefined} onClick={() => go('game-access')}><Icon name="lock" />Akses Game</button>}
      <button type="button" aria-current={section === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><Icon name="settings" />Pengaturan</button>
    </nav>
    <div className="studio-sidebar-bottom"><a href="/#how-it-works"><Icon name="help" />Panduan bermain<Icon name="arrowUpRight" /></a></div>
  </>

  return <>
    {!compact && <aside className="studio-sidebar arcade-scrollbar">{navigation(false)}</aside>}
    <div className={'studio-mobile-bar' + (compact ? ' studio-editor-navigation' : '')}><button ref={menuButton} type="button" className="studio-menu-button" aria-label="Menu Studio" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Icon name="studio" /><span>Menu Studio</span><Icon name="chevronDown" /></button>{!compact && <span>{section === 'reports' ? 'Laporan' : section === 'dashboard' ? 'Dashboard' : section === 'game-access' ? 'Akses Game' : section === 'settings' ? 'Pengaturan' : game === 'question-bank' ? 'Bank Soal' : STUDIO_GAMES.find((item) => item.id === game)?.name}</span>}</div>
    <dialog ref={drawer} className="studio-mobile-drawer arcade-scrollbar" aria-label="Navigasi Studio" onClick={(event) => { if (event.target === event.currentTarget) close() }}><div className="studio-drawer-inner">{navigation(true)}</div></dialog>
  </>
}
