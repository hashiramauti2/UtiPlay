import { Icon } from '../../ui/Icon'
import './arcade-history.css'

export function ArcadeHistoryButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="am-history-entry" aria-label="Riwayat belajar" onClick={onClick}>
    <span className="am-history-entry-icon"><Icon name="layers" /></span>
    <span className="am-history-entry-copy"><strong>Riwayat belajar</strong><small>Buka lagi skor, jawaban & pembahasanmu</small></span>
    <span className="am-history-entry-action">Buka<Icon name="arrowRight" /></span>
  </button>
}
