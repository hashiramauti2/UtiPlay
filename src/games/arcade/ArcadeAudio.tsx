import type { ReactNode } from 'react'
import { ArcadeAudioContext, useAudioEngine, useArcadeAudio } from './arcade-audio'

export function ArcadeAudioProvider({ children }: { children: ReactNode }) {
  const value = useAudioEngine()
  return <ArcadeAudioContext.Provider value={value}>{children}</ArcadeAudioContext.Provider>
}
export function ArcadeSoundButton() {
  const audio = useArcadeAudio()
  return <button type="button" className="ui-button" aria-pressed={!audio.muted} onClick={audio.toggle}>{audio.unavailable ? 'Periksa suara' : audio.muted ? 'Suara mati' : 'Suara aktif'}</button>
}
