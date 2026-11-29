import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QuizBoardAudio, type QuizMusicTrack, type QuizSoundCue } from './audio'

const AUDIO_KEY = 'utiplay.sound-muted'

function readMuted(): boolean {
  try { return localStorage.getItem(AUDIO_KEY) === 'true' } catch { return false }
}

export function useQuizBoardAudio() {
  const [muted, setMuted] = useState(readMuted)
  const mutedRef = useRef(muted)
  const [unavailable, setUnavailable] = useState(false)
  const engine = useRef<QuizBoardAudio | null>(null)

  const getEngine = useCallback(() => {
    engine.current ??= new QuizBoardAudio(mutedRef.current, undefined, () => setUnavailable(true))
    return engine.current
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) engine.current?.pause()
      else engine.current?.resumeActive()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  const toggle = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    try { localStorage.setItem(AUDIO_KEY, String(next)) } catch { /* Preference stays in memory */ }
    getEngine().setMuted(next)
    if (!next) getEngine().playCue('callout')
  }, [getEngine])

  const controls = useMemo(() => ({
    music: (track: QuizMusicTrack, reset = false) => getEngine().startMusic(track, reset),
    stopMusic: () => engine.current?.stopMusic(),
    pause: () => engine.current?.pause(),
    cue: (cue: QuizSoundCue, step?: number) => getEngine().playCue(cue, step),
  }), [getEngine])

  return { muted, unavailable, toggle, controls }
}
