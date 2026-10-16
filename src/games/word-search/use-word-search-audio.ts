import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { WordSearchAudio } from './audio'

// Match the existing shared UtiPlay sound preference.
const AUDIO_KEY = 'utiplay.sound-muted'
function readMuted() {
  try { return localStorage.getItem(AUDIO_KEY) === 'true' } catch { return false }
}

export function useWordSearchAudio() {
  const [muted, setMuted] = useState(readMuted)
  const mutedRef = useRef(muted)
  const [unavailable, setUnavailable] = useState(false)
  const engine = useRef<WordSearchAudio | null>(null)
  const getEngine = useCallback(() => {
    engine.current ??= new WordSearchAudio(mutedRef.current, undefined, () => setUnavailable(true))
    return engine.current
  }, [])

  useEffect(() => () => { engine.current?.dispose(); engine.current = null }, [])

  const toggle = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    try { localStorage.setItem(AUDIO_KEY, String(next)) } catch { /* remains in memory */ }
    getEngine().setMuted(next)
    // Unmuting in setup lets the player preview the sound using this gesture.
    if (!next) getEngine().playCue('hint')
  }, [getEngine])

  const controls = useMemo(() => ({
    start: (reset = false) => getEngine().startMusic(reset),
    stopMusic: () => engine.current?.stopMusic(),
    pause: () => engine.current?.pause(),
    playFound: () => getEngine().playCue('found'),
    playFinish: () => getEngine().playCue('finish'),
    playHint: () => getEngine().playCue('hint'),
  }), [getEngine])

  return { muted, unavailable, toggle, controls }
}

export type WordSearchAudioControls = ReturnType<typeof useWordSearchAudio>['controls']
