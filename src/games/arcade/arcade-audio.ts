import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

type Scene = 'lobby' | 'play' | 'silent'
type Cue = 'correct' | 'wrong' | 'click' | 'start' | 'beep' | 'win' | 'power-up' | 'streak-fire' | 'epic-rank' | 'blaze'
const key = 'utiplay.sound-muted'
function readMuted() { try { return localStorage.getItem(key) === 'true' } catch { return false } }
export function useAudioEngine(initialScene: Scene = 'lobby') {
  const [muted, setMuted] = useState(readMuted)
  const [unlocked, setUnlocked] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const mutedRef = useRef(muted)
  const unlockedRef = useRef(false)
  const scene = useRef<Scene>(initialScene)
  const active = useRef(true)
  const tracks = useRef(new Map<string, HTMLAudioElement>())
  const questionTrack = useRef<HTMLAudioElement | null>(null)
  const get = useCallback((name: string, loop = false) => {
    let track = tracks.current.get(name)
    if (!track) {
      track = new Audio('/assets/audio/arcade/' + name + '.mp3')
      track.preload = 'none'; track.loop = loop; track.volume = loop ? 0.24 : 0.5
      track.addEventListener('error', () => setUnavailable(true))
      tracks.current.set(name, track)
    }
    return track
  }, [])
  const play = useCallback((track: HTMLAudioElement) => {
    if (mutedRef.current || !unlockedRef.current || document.hidden) return
    void track.play().catch(() => { /* A later gesture can retry browser autoplay. */ })
  }, [])
  const music = useCallback((next: Scene, reset = false) => {
    if (!active.current) return
    scene.current = next
    for (const name of ['bgm-lobby', 'bgm-play']) {
      const track = tracks.current.get(name)
      if (name !== 'bgm-' + next || mutedRef.current || document.hidden || questionTrack.current) track?.pause()
    }
    if (next !== 'silent' && unlockedRef.current && !mutedRef.current && !document.hidden && !questionTrack.current) {
      const track = get('bgm-' + next, true)
      if (reset) track.currentTime = 0
      play(track)
    }
  }, [get, play])
  const cue = useCallback((name: Cue) => {
    if (mutedRef.current || !unlockedRef.current || document.hidden || questionTrack.current) return
    const track = get(name)
    track.currentTime = 0
    play(track)
  }, [get, play])
  const unlock = useCallback(() => {
    if (!unlockedRef.current) { unlockedRef.current = true; setUnlocked(true) }
    music(scene.current)
  }, [music])
  const toggle = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next; setMuted(next)
    try { localStorage.setItem(key, String(next)) } catch { /* Preference remains in memory. */ }
    if (next) { questionTrack.current?.pause(); for (const track of tracks.current.values()) track.pause() }
    else unlock()
    music(scene.current)
  }, [music, unlock])
  useEffect(() => {
    active.current = true
    const currentTracks = tracks.current
    const gesture = () => unlock()
    const visibility = () => {
      if (document.hidden) { questionTrack.current?.pause(); for (const track of tracks.current.values()) track.pause() }
      else music(scene.current)
    }
    document.addEventListener('pointerdown', gesture)
    document.addEventListener('keydown', gesture)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active.current = false
      document.removeEventListener('pointerdown', gesture)
      document.removeEventListener('keydown', gesture)
      document.removeEventListener('visibilitychange', visibility)
      for (const track of currentTracks.values()) { track.pause(); track.removeAttribute('src'); track.load() }
      currentTracks.clear()
    }
  }, [unlock, music])
  const controls = useMemo(() => ({
    questionStarted: (track: HTMLAudioElement) => {
      if (mutedRef.current || document.hidden) { track.pause(); return }
      const previous = questionTrack.current
      questionTrack.current = track
      if (previous !== track) previous?.pause()
      music(scene.current)
    },
    questionStopped: (track: HTMLAudioElement) => {
      if (questionTrack.current !== track) return
      questionTrack.current = null
      music(scene.current)
    },
    lobby: () => music('lobby'), start: (reset = false) => { unlock(); music('play', reset) },
    pause: () => music('silent'), stopMusic: () => music('silent'),
    playFound: () => cue('correct'), playFinish: () => cue('win'), playWrong: () => cue('wrong'),
    playClick: () => cue('click'), playStart: () => cue('start'), playBeep: () => cue('beep'),
    playPowerUp: () => cue('power-up'), playStreak: () => cue('streak-fire'),
    playRecord: () => cue('epic-rank'), playBlast: () => cue('blaze'),
  }), [music, unlock, cue])
  return { muted, unlocked, unavailable, toggle, controls }
}
type AudioValue = ReturnType<typeof useAudioEngine>
export const ArcadeAudioContext = createContext<AudioValue | null>(null)
export function useArcadeAudio() {
  const value = useContext(ArcadeAudioContext)
  if (!value) throw new Error('ArcadeAudioProvider belum tersedia.')
  return value
}
