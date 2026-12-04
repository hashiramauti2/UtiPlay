import type { CSSProperties } from 'react'
import { Icon, type IconName } from '../../ui/Icon'

import { LIVE_MODE_LABELS, type LiveArenaMode } from './game-definition'

const modes: { id: LiveArenaMode; icon: IconName; color: string; description: string }[] = [
  { id: 'arcade-race', icon: 'rocket', color: '#58e3ff', description: 'Mulai serentak, selesaikan soal dengan ritmemu, dan salip teman di papan peringkat.' },
  { id: 'battle-royale', icon: 'crown', color: '#ffd45b', description: 'Tiga nyawa per siswa. Siapa yang bertahan paling lama?' },
  { id: 'boss-raid', icon: 'shield', color: '#58edab', description: 'Satukan jawaban benar sekelas untuk mengalahkan boss.' },
  { id: 'live-quiz', icon: 'monitor', color: '#c2b3ff', description: 'Guru membuka soal, mengunci jawaban, dan memandu pembahasan.' },
]

export function LiveArenaModePicker({ value, disabled, onChange }: {
  value: LiveArenaMode | null
  disabled: boolean
  onChange: (mode: LiveArenaMode) => void
}) {
  return <section className="arena-picker" aria-labelledby="arena-picker-title">
    <div className="arena-lobby-heading">
      <h2 id="arena-picker-title">Pilih arena kelasmu</h2>
      <a href="/join"><Icon name="scan" />Punya PIN? Gabung</a>
    </div>
    <div className="arena-mode-grid" role="group" aria-label="Mode sesi Live Arena">
      {modes.map(mode => <button
        key={mode.id}
        type="button"
        className={'arena-mode-card arena-mode-' + mode.id}
        style={{ '--arena-accent': mode.color } as CSSProperties}
        aria-pressed={value === mode.id}
        aria-haspopup="dialog"
        aria-label={LIVE_MODE_LABELS[mode.id]}
        aria-describedby={'arena-description-' + mode.id}
        disabled={disabled}
        onClick={() => onChange(mode.id)}
      >
        <span className="arena-mode-art" aria-hidden="true"><Icon name={mode.icon} /></span>
        <span className="arena-mode-copy">
          <strong>{LIVE_MODE_LABELS[mode.id]}<Icon name={value === mode.id ? 'check' : 'chevronRight'} /></strong>
          <span id={'arena-description-' + mode.id}>{mode.description}</span>
        </span>
      </button>)}
    </div>
  </section>
}
