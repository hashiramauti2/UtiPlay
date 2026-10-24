import { Icon } from './Icon'
import './lobby.css'

export function LobbyNavigation() {
  return <nav className="lobby-navigation" aria-label="Navigasi lobby">
    <a className="lobby-back-link" href="/#games"><Icon name="arrowLeft" />Jelajahi game lainnya</a>
  </nav>
}
