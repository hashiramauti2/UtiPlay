export type QuizMusicTrack = 'intro' | 'board' | 'question' | 'question-bomb' | 'win' | 'silent'
export type QuizSoundCue =
  | 'countdown-3'
  | 'countdown-2'
  | 'countdown-1'
  | 'start'
  | 'callout'
  | 'draw-tick'
  | 'reveal-normal'
  | 'reveal-bomb'
  | 'bomb-throw'
  | 'checking'
  | 'correct'
  | 'bomb-defused'
  | 'wrong'
  | 'timeout'
  | 'bomb-blast'
  | 'finish'
  | 'podium-drumroll'
  | 'podium-step'
  | 'podium-champion'

type Voice = { stoppable: { stop: () => void; disconnect: () => void }; gain: GainNode; music: boolean }
type StepPlayer = (step: number, when: number, stepSec: number) => void

const m2f = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const _ = null

// Original cheerful carnival/game-show melodies (distinct from other games).
const INTRO_MELODY: Array<number | null> = [
  72, _, 76, _, 79, _, 84, _, 81, _, 79, 76, _, 74, 72, _,
  74, _, 77, _, 81, _, 79, _, 76, _, 74, _, 72, _, _, _,
]
const INTRO_BASS: Array<number | null> = [
  48, _, _, _, 48, _, 55, _, 45, _, _, _, 45, _, 52, _,
  41, _, _, _, 43, _, _, _, 48, _, 55, _, 48, _, _, _,
]

const BOARD_MELODY: Array<number | null> = [
  77, _, 81, _, 84, _, _, 81, 79, _, 77, _, 74, _, _, _,
  76, _, 79, _, 84, _, 81, _, 79, _, _, _, _, _, _, _,
  77, _, 81, _, 86, _, _, 84, 81, _, 79, _, 77, _, 74, _,
  72, _, 76, _, 79, _, 76, _, 77, _, _, _, _, _, _, _,
]
const BOARD_CHORDS: Array<readonly [number, number, number]> = [
  [53, 57, 60], // F
  [50, 53, 57], // Dm
  [48, 52, 55], // C
  [46, 50, 53], // Bb
  [53, 57, 60], // F
  [46, 50, 53], // Bb
  [48, 52, 55], // C
  [53, 57, 60], // F
]

const QUESTION_MELODY: Array<number | null> = [
  72, _, 76, _, 79, _, 76, _, 74, _, 77, _, 74, _, _, _,
  71, _, 74, _, 79, _, 74, _, 72, _, 76, _, 72, _, _, _,
]

// High-tension minor/chromatic groove for Bomb tile decision & Bomb questions.
const BOMB_BASS: Array<number> = [
  45, 45, 57, 45, 46, 46, 58, 46, 45, 45, 57, 45, 44, 44, 56, 44,
]
const BOMB_LEAD: Array<number | null> = [
  69, _, 72, 75, 76, _, 75, _, 72, _, 69, 68, 69, _, _, _,
  69, _, 72, 76, 77, _, 76, _, 75, _, 72, 71, 69, _, _, _,
]

const WIN_MELODY: Array<number | null> = [
  72, 76, 79, _, 84, _, 79, _, 81, _, 84, _, 88, _, _, _,
  86, _, 84, _, 81, _, 79, _, 84, _, _, _, _, _, _, _,
]

export function browserQuizAudioContext(): AudioContext {
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtor) throw new Error('Audio tidak tersedia')
  return new AudioCtor()
}

/**
 * Synthesized Web Audio engine for Papan Kuis Kejutan.
 * Includes distinct suspense music for Bomb questions and noise-burst explosion/fuse cues.
 */
export class QuizBoardAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private voices = new Set<Voice>()
  private timer: ReturnType<typeof setInterval> | null = null
  private activeTrack: QuizMusicTrack = 'silent'
  private muted: boolean
  private disposed = false
  private epoch = 0
  private step = 0
  private nextAt = 0

  constructor(muted = false, private createContext = browserQuizAudioContext, private onUnavailable = () => {}) {
    this.muted = muted
  }

  private async ready(): Promise<AudioContext | null> {
    if (this.disposed || this.muted) return null
    try {
      let context = this.context
      if (!context) {
        context = this.createContext()
        const master = context.createGain()
        master.gain.setValueAtTime(0.58, context.currentTime)
        master.connect(context.destination)
        this.context = context
        this.master = master
      }
      if (context.state === 'suspended') await context.resume()
      return !this.disposed && !this.muted && context.state === 'running' ? context : null
    } catch {
      if (!this.disposed) this.onUnavailable()
      return null
    }
  }

  private playOsc(
    freqStart: number,
    at: number,
    duration: number,
    volume: number,
    music: boolean,
    type: OscillatorType = 'sine',
    freqEnd?: number,
  ) {
    const context = this.context
    if (!context || !this.master || this.muted || this.disposed) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const voice: Voice = { stoppable: oscillator, gain, music }
    oscillator.type = type
    oscillator.frequency.setValueAtTime(freqStart, at)
    if (freqEnd !== undefined && typeof oscillator.frequency.exponentialRampToValueAtTime === 'function') {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), at + duration)
    }
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.015, duration * 0.25))
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    oscillator.connect(gain)
    gain.connect(this.master)
    this.voices.add(voice)
    oscillator.onended = () => {
      oscillator.disconnect()
      gain.disconnect()
      this.voices.delete(voice)
    }
    oscillator.start(at)
    oscillator.stop(at + duration + 0.025)
  }

  private playNoise(
    at: number,
    duration: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    volume: number,
    music = false,
  ) {
    const context = this.context
    if (!context || !this.master || this.muted || this.disposed) return
    if (typeof context.createBuffer !== 'function' || typeof context.createBufferSource !== 'function') {
      return
    }
    const sampleCount = Math.max(1, Math.floor(context.sampleRate * duration))
    const buffer = context.createBuffer(1, sampleCount, context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = Math.random() * 2 - 1
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    const gain = context.createGain()
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)

    if (typeof context.createBiquadFilter === 'function') {
      const filter = context.createBiquadFilter()
      filter.type = filterType
      filter.frequency.setValueAtTime(filterFreq, at)
      source.connect(filter)
      filter.connect(gain)
    } else {
      source.connect(gain)
    }
    gain.connect(this.master)
    const voice: Voice = { stoppable: source, gain, music }
    this.voices.add(voice)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      this.voices.delete(voice)
    }
    source.start(at)
    source.stop(at + duration + 0.02)
  }

  private marimba(midi: number, at: number, duration: number, volume: number, music = false) {
    const base = m2f(midi)
    this.playOsc(base, at, duration, volume, music, 'sine')
    this.playOsc(base * 3.96, at, Math.min(0.09, duration * 0.4), volume * 0.3, music, 'sine')
  }

  private bell(midi: number, at: number, duration: number, volume: number, music = false) {
    const base = m2f(midi)
    this.playOsc(base, at, duration, volume, music, 'sine')
    this.playOsc(base * 2.75, at, duration * 0.45, volume * 0.35, music, 'sine')
  }

  private woodTick(freq: number, at: number, volume: number, music = false) {
    this.playOsc(freq * 1.45, at, 0.075, volume, music, 'triangle', freq)
  }

  private bounceBass(midi: number, at: number, duration: number, volume: number, music = false) {
    const base = m2f(midi)
    this.playOsc(base * 1.35, at, duration, volume, music, 'triangle', base)
  }

  private trackConfig(track: QuizMusicTrack): { stepSec: number; play: StepPlayer } | null {
    switch (track) {
      case 'intro':
        return {
          stepSec: 60 / 114 / 2,
          play: (step, when, stepSec) => {
            const idx = step % INTRO_MELODY.length
            const note = INTRO_MELODY[idx]
            if (note !== null) this.marimba(note, when, stepSec * 1.8, 0.065, true)
            const bass = INTRO_BASS[idx]
            if (bass !== null) this.bounceBass(bass, when, stepSec * 1.6, 0.07, true)
            if (idx % 8 === 4) this.woodTick(980, when, 0.024, true)
          },
        }
      case 'board':
        return {
          stepSec: 60 / 104 / 2,
          play: (step, when, stepSec) => {
            const idx = step % BOARD_MELODY.length
            if (idx % 8 === 0) {
              const chord = BOARD_CHORDS[Math.floor(idx / 8) % BOARD_CHORDS.length]
              this.bounceBass(chord[0] - 12, when, stepSec * 2.5, 0.055, true)
              for (const n of chord) this.playOsc(m2f(n), when, stepSec * 3.2, 0.015, true, 'sine')
            }
            const note = BOARD_MELODY[idx]
            if (note !== null) {
              if (Math.floor(step / BOARD_MELODY.length) % 2 === 0) this.marimba(note, when, stepSec * 1.7, 0.05, true)
              else this.bell(note + 12, when, stepSec * 2.1, 0.032, true)
            }
            if (idx % 4 === 2) this.woodTick(880, when, 0.016, true)
          },
        }
      case 'question':
        return {
          stepSec: 60 / 98 / 2,
          play: (step, when, stepSec) => {
            const idx = step % QUESTION_MELODY.length
            if (idx % 2 === 0) this.woodTick(idx % 4 === 0 ? 1550 : 1150, when, 0.025, true)
            const note = QUESTION_MELODY[idx]
            if (note !== null) this.marimba(note, when, stepSec * 1.3, 0.04, true)
            if (idx % 8 === 0) this.bounceBass(48, when, stepSec * 1.5, 0.04, true)
          },
        }
      case 'question-bomb':
        return {
          stepSec: 60 / 136 / 2,
          play: (step, when, stepSec) => {
            const bassMidi = BOMB_BASS[step % BOMB_BASS.length]
            this.playOsc(m2f(bassMidi), when, stepSec * 0.9, 0.068, true, 'sawtooth', m2f(bassMidi) * 0.95)
            // Urgent clockwork bomb-tick every beat + off-beat hi-hat noise
            this.woodTick(step % 4 === 0 ? 1850 : 1320, when, step % 2 === 0 ? 0.045 : 0.022, true)
            if (step % 2 === 1) this.playNoise(when, 0.035, 'highpass', 5200, 0.02, true)
            const lead = BOMB_LEAD[step % BOMB_LEAD.length]
            if (lead !== null) {
              this.playOsc(m2f(lead), when, stepSec * 1.25, 0.042, true, 'triangle')
            }
          },
        }
      case 'win':
        return {
          stepSec: 60 / 122 / 2,
          play: (step, when, stepSec) => {
            const idx = step % WIN_MELODY.length
            const note = WIN_MELODY[idx]
            if (note !== null) {
              this.bell(note, when, stepSec * 2.2, 0.052, true)
              this.marimba(note - 12, when, stepSec * 1.7, 0.052, true)
            }
            if (idx % 4 === 0) this.bounceBass(idx % 8 === 0 ? 48 : 55, when, stepSec * 1.5, 0.06, true)
          },
        }
      default:
        return null
    }
  }

  private schedule = () => {
    const context = this.context
    const config = this.trackConfig(this.activeTrack)
    if (!context || !config || context.state !== 'running' || this.muted || this.disposed) return
    if (this.nextAt < context.currentTime) this.nextAt = context.currentTime + 0.03
    while (this.nextAt < context.currentTime + 0.18) {
      config.play(this.step, this.nextAt, config.stepSec)
      this.nextAt += config.stepSec
      this.step += 1
    }
  }

  startMusic(track: QuizMusicTrack, reset = false) {
    if (this.disposed) return
    if (track === 'silent') {
      this.stopMusic()
      return
    }
    const changed = this.activeTrack !== track
    this.activeTrack = track
    if (reset || changed) {
      this.clearMusic()
      this.step = 0
    }
    const epoch = this.epoch
    void this.ready().then((context) => {
      if (!context || epoch !== this.epoch || this.activeTrack !== track || this.timer !== null) return
      this.nextAt = context.currentTime + 0.03
      this.schedule()
      this.timer = setInterval(this.schedule, 90)
    })
  }

  private stopVoices(musicOnly: boolean) {
    for (const voice of this.voices) {
      if (musicOnly && !voice.music) continue
      try { voice.stoppable.stop() } catch { /* already ended */ }
      voice.stoppable.disconnect()
      voice.gain.disconnect()
      this.voices.delete(voice)
    }
  }

  private clearMusic() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    this.stopVoices(true)
  }

  stopMusic() {
    this.activeTrack = 'silent'
    this.clearMusic()
  }

  pause() {
    this.clearMusic()
    this.epoch += 1
    this.stopVoices(false)
  }

  resumeActive() {
    if (this.disposed || this.muted || this.activeTrack === 'silent') return
    this.startMusic(this.activeTrack, false)
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) {
      this.epoch += 1
      this.clearMusic()
      this.stopVoices(false)
    } else if (this.activeTrack !== 'silent') {
      this.startMusic(this.activeTrack, false)
    }
  }

  playCue(cue: QuizSoundCue, step = 0) {
    if (this.muted || this.disposed) return
    const epoch = this.epoch
    void this.ready().then((context) => {
      if (!context || epoch !== this.epoch || this.muted || this.disposed) return
      const now = context.currentTime + 0.01
      switch (cue) {
        case 'countdown-3':
          this.marimba(67, now, 0.28, 0.14)
          this.woodTick(1100, now, 0.04)
          break
        case 'countdown-2':
          this.marimba(71, now, 0.28, 0.15)
          this.woodTick(1250, now, 0.045)
          break
        case 'countdown-1':
          this.marimba(74, now, 0.32, 0.16)
          this.woodTick(1400, now, 0.05)
          break
        case 'start':
          for (const [idx, n] of [72, 76, 79, 84].entries()) this.marimba(n, now + idx * 0.065, 0.45, 0.13)
          this.bell(96, now + 0.26, 0.85, 0.08)
          break
        case 'callout':
          for (const [idx, n] of [79, 84, 88].entries()) this.bell(n, now + idx * 0.1, 0.65, 0.08)
          this.marimba(72, now, 0.32, 0.1)
          break
        case 'draw-tick': {
          const pitch = 520 + (step % 8) * 55
          this.woodTick(pitch, now, 0.11)
          break
        }
        case 'reveal-normal':
          this.marimba(76, now, 0.26, 0.11)
          this.bell(84, now + 0.07, 0.55, 0.08)
          break
        case 'reveal-bomb':
          // Urgent double alarm + sizzling fuse noise
          this.playOsc(520, now, 0.16, 0.12, false, 'sawtooth', 880)
          this.playOsc(880, now + 0.18, 0.22, 0.12, false, 'sawtooth', 540)
          this.playNoise(now + 0.05, 0.65, 'highpass', 3800, 0.07)
          this.woodTick(1700, now + 0.04, 0.07)
          break
        case 'bomb-throw':
          this.playOsc(340, now, 0.32, 0.12, false, 'triangle', 1240)
          this.playOsc(1240, now + 0.3, 0.28, 0.1, false, 'triangle', 480)
          this.playNoise(now, 0.28, 'bandpass', 1800, 0.05)
          break
        case 'checking':
          this.woodTick(920, now, 0.085)
          break
        case 'correct':
          for (const [idx, n] of [72, 76, 79, 84].entries()) this.marimba(n, now + idx * 0.07, 0.5, 0.14)
          this.bell(91, now + 0.28, 0.9, 0.085)
          break
        case 'bomb-defused':
          for (const [idx, n] of [72, 76, 79, 84, 88].entries()) this.marimba(n, now + idx * 0.065, 0.55, 0.15)
          for (const [idx, n] of [88, 91, 96].entries()) this.bell(n, now + 0.28 + idx * 0.07, 1.0, 0.08)
          break
        case 'wrong':
          this.playOsc(370, now, 0.18, 0.1, false, 'sawtooth', 330)
          this.playOsc(310, now + 0.2, 0.32, 0.1, false, 'sawtooth', 240)
          this.playOsc(190, now + 0.45, 0.34, 0.09, false, 'triangle', 140)
          break
        case 'timeout':
          this.playOsc(m2f(76), now, 0.18, 0.09, false, 'sine')
          this.playOsc(m2f(72), now + 0.22, 0.22, 0.09, false, 'sine')
          this.playOsc(m2f(76), now + 0.52, 0.18, 0.09, false, 'sine')
          this.playOsc(m2f(72), now + 0.74, 0.24, 0.09, false, 'sine')
          break
        case 'bomb-blast':
          this.playNoise(now, 0.72, 'lowpass', 650, 0.24)
          this.playOsc(210, now, 0.55, 0.2, false, 'sawtooth', 46)
          this.playOsc(130, now + 0.04, 0.7, 0.18, false, 'triangle', 38)
          this.playOsc(540, now + 0.22, 0.45, 0.09, false, 'triangle', 120)
          break
        case 'finish':
          for (const [n, offset] of [[67, 0], [67, 0.11], [67, 0.22], [72, 0.36], [76, 0.55], [79, 0.72]] as const) {
            this.marimba(n + 12, now + offset, 0.45, 0.14)
          }
          this.bell(91, now + 0.72, 1.3, 0.09)
          this.bell(96, now + 0.82, 1.4, 0.08)
          break
        case 'podium-drumroll':
          // Tight accelerating snare hits + low timpani thumps before podium reveal
          for (let i = 0; i < 8; i += 1) {
            const t = now + i * (0.09 - i * 0.004)
            this.playNoise(t, 0.07, 'bandpass', 2200 + i * 160, 0.06 + i * 0.008)
            if (i % 2 === 0) this.playOsc(115 + i * 6, t, 0.1, 0.08, false, 'triangle', 75)
          }
          break
        case 'podium-step': {
          // Bright reveal stinger (higher pitch for #2 vs #3 via step)
          const lift = step >= 2 ? 4 : 0
          for (const [idx, n] of [72, 76, 79, 84].entries()) {
            this.marimba(n + lift, now + idx * 0.045, 0.5, 0.14)
          }
          this.bell(84 + lift, now + 0.14, 0.9, 0.09)
          this.playNoise(now, 0.16, 'highpass', 3600, 0.05)
          break
        }
        case 'podium-champion':
          // Stadium fanfare chord progression + celebratory bells & cymbal wash
          for (const [n, offset, dur] of [
            [72, 0, 0.35], [76, 0.07, 0.35], [79, 0.14, 0.35],
            [84, 0.24, 0.7], [88, 0.34, 0.8], [91, 0.46, 1.2], [96, 0.62, 1.5],
          ] as const) {
            this.marimba(n, now + offset, dur, 0.16)
          }
          for (const [idx, n] of [84, 88, 91, 96].entries()) {
            this.bell(n, now + 0.24 + idx * 0.11, 1.4, 0.1)
          }
          this.playNoise(now + 0.22, 0.55, 'highpass', 4200, 0.09)
          this.playOsc(130.8, now + 0.24, 0.9, 0.14, false, 'triangle', 98)
          break
      }
    })
  }

  getActiveTrack(): QuizMusicTrack {
    return this.activeTrack
  }

  dispose() {
    this.disposed = true
    this.epoch += 1
    this.clearMusic()
    this.stopVoices(false)
    if (this.context) {
      const ctx = this.context
      this.context = null
      this.master = null
      if (typeof ctx.close === 'function') void ctx.close().catch(() => {})
    }
  }
}
