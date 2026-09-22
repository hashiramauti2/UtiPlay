import { useCallback, useEffect, useRef, useState } from 'react'

const AUDIO_STORAGE_KEY = 'utiplay.sound-muted'

export function useAudioPreference() {
  const [muted, setMuted] = useState(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem(AUDIO_STORAGE_KEY) === 'true'
  })
  const audioCtxRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    localStorage.setItem(AUDIO_STORAGE_KEY, String(muted))
  }, [muted])

  const getAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx()
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {})
    }
    return audioCtxRef.current
  }, [])

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev)
  }, [])

  const playTone = useCallback((freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.15) => {
    if (muted) return
    try {
      const ctx = getAudioContext()
      if (!ctx) return
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, ctx.currentTime)
      gain.gain.setValueAtTime(gainVal, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + duration)
    } catch {
      // Audio context errors should not disrupt gameplay
    }
  }, [muted, getAudioContext])

  const playTick = useCallback(() => {
    playTone(800, 0.06, 'triangle', 0.1)
  }, [playTone])

  const playLock = useCallback(() => {
    playTone(330, 0.25, 'sine', 0.2)
  }, [playTone])

  const playReveal = useCallback((isCorrect: boolean) => {
    if (muted) return
    try {
      const ctx = getAudioContext()
      if (!ctx) return
      if (isCorrect) {
        // High pleasant ding
        playTone(523.25, 0.15, 'sine', 0.18)
        setTimeout(() => playTone(659.25, 0.28, 'sine', 0.18), 90)
      } else {
        // Lower tone
        playTone(392.0, 0.18, 'sine', 0.15)
        setTimeout(() => playTone(311.13, 0.28, 'sine', 0.15), 110)
      }
    } catch {
      // Ignore audio failure
    }
  }, [muted, getAudioContext, playTone])

  const playFinish = useCallback(() => {
    if (muted) return
    playTone(523.25, 0.2, 'sine', 0.15)
    setTimeout(() => playTone(659.25, 0.2, 'sine', 0.15), 120)
    setTimeout(() => playTone(783.99, 0.4, 'sine', 0.18), 240)
  }, [muted, playTone])

  return {
    muted,
    setMuted,
    toggleMute,
    playTick,
    playLock,
    playReveal,
    playFinish,
  }
}
