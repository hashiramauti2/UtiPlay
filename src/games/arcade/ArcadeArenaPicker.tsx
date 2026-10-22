import { Icon } from '../../ui/Icon'
import { ARCADE_ARENAS, type ArcadeArena } from './arena'
import './arcade-arena.css'

export function ArcadeArenaPicker({ value, onChange }: { value: ArcadeArena; onChange: (arena: ArcadeArena) => void }) {
  return <div className="am-arena-picker" role="group" aria-label="Pilih arena permainan">
    <div className="am-arena-heading"><span><Icon name="spark" />PILIH ARENAMU</span><small>Satu lobby, tiga cara main.</small></div>
    <div className="am-arena-options">{ARCADE_ARENAS.map(arena => <button type="button" key={arena.id} className={`am-arena-option am-arena-${arena.id}`} aria-label={arena.label} aria-pressed={value === arena.id} onClick={() => { if (value !== arena.id) onChange(arena.id) }}>
      <span className="am-arena-orbit" aria-hidden="true" />
      <span className="am-arena-icon"><Icon name={arena.icon} /></span>
      <span className="am-arena-copy"><small>{arena.tag}</small><strong>{arena.label}</strong><span>{arena.description}</span></span>
      <span className="am-arena-selected" aria-hidden="true"><Icon name={value === arena.id ? 'check' : 'chevronRight'} /></span>
      {value === arena.id && <span key={arena.id} className="am-arena-flash" aria-hidden="true" />}
    </button>)}</div>
  </div>
}
