import { useCallback, useEffect, useRef, useState } from 'react'

const AUDIO_KEY = 'utiplay:audio-muted'

function readMuted() {
  try {
    return window.localStorage.getItem(AUDIO_KEY) === 'true'
  } catch {
    return false
  }
}

export function useAudioPreference() {
  const [muted, setMuted] = useState(readMuted)
  const contexts = useRef(new Set<AudioContext>())

  useEffect(() => () => {
    for (const context of contexts.current) void context.close()
    contexts.current.clear()
  }, [])

  const toggleMuted = useCallback(() => {
    setMuted((current) => {
      const next = !current
      try { window.localStorage.setItem(AUDIO_KEY, String(next)) } catch { /* preference remains in memory */ }
      return next
    })
  }, [])

  const playCue = useCallback((cue: 'start' | 'pull' | 'wrong') => {
    if (muted) return
    const AudioContextClass = window.AudioContext
    if (!AudioContextClass) return

    const context = new AudioContextClass()
    contexts.current.add(context)
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime
    const frequencies = cue === 'start' ? [440, 660] : cue === 'pull' ? [520, 780] : [210, 160]

    oscillator.type = cue === 'wrong' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(frequencies[0], now)
    oscillator.frequency.exponentialRampToValueAtTime(frequencies[1], now + 0.16)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + 0.21)
    oscillator.addEventListener('ended', () => {
      contexts.current.delete(context)
      void context.close()
    })
  }, [muted])

  return { muted, toggleMuted, playCue }
}
