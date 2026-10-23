import type { ReactNode } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeAudioContext, useAudioEngine, useArcadeAudio } from './arcade-audio'

export function ArcadeAudioProvider({ children, silent = false }: { children: ReactNode; silent?: boolean }) {
  const value = useAudioEngine(silent ? 'silent' : 'lobby')
  return <ArcadeAudioContext.Provider value={value}>{children}</ArcadeAudioContext.Provider>
}
export function ArcadeSoundButton({ compact = false }: { compact?: boolean }) {
  const audio = useArcadeAudio()
  const label = audio.unavailable ? 'Periksa suara' : audio.muted ? 'Suara mati' : 'Suara aktif'
  return <button type="button" className={`ui-button${compact ? ' am-sound-compact' : ''}`} aria-label={compact ? label : undefined} title={compact ? label : undefined} aria-pressed={!audio.muted} onClick={audio.toggle}>{compact ? <Icon name={audio.muted ? 'volumeOff' : 'volume'} /> : label}</button>
}
