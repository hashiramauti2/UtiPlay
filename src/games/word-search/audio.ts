type Voice = { oscillator: OscillatorNode; gain: GainNode; music: boolean }
type Cue = 'found' | 'finish' | 'hint'

// Original, gentle 32-beat instrumental: Cmaj7 – Am7 – Fmaj7 – G6.
const CHORDS = [[48, 55, 59], [45, 52, 55], [41, 48, 52], [43, 50, 55], [48, 55, 59], [40, 47, 55], [41, 48, 52], [43, 50, 57]]
const MELODY = [76, null, 79, 76, 74, null, 72, null, 72, null, 76, 79, 76, null, 72, null, 77, null, 76, 72, 69, null, 72, null, 74, null, 79, 77, 74, null, 71, null, 76, null, 79, 84, 79, null, 76, null, 74, null, 76, 79, 71, null, 67, null, 72, null, 77, 76, 72, null, 69, null, 74, null, 71, 67, 72, null, null, null]
const BEAT = 60 / 88
const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12)

export function browserAudioContext(): AudioContext {
  const Audio = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Audio) throw new Error('Audio tidak tersedia')
  return new Audio()
}

/** One context per game; no audio is created before a player gesture. */
export class WordSearchAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private voices = new Set<Voice>()
  private timer: ReturnType<typeof setInterval> | null = null
  private requested = false
  private muted: boolean
  private disposed = false
  private epoch = 0
  private step = 0
  private nextAt = 0

  constructor(muted = false, private createContext = browserAudioContext, private onUnavailable = () => {}) { this.muted = muted }

  private async ready(): Promise<AudioContext | null> {
    if (this.disposed || this.muted) return null
    try {
      if (!this.context) {
        this.context = this.createContext()
        this.master = this.context.createGain()
        this.master.gain.setValueAtTime(0.55, this.context.currentTime)
        this.master.connect(this.context.destination)
      }
      const context = this.context
      if (context.state === 'suspended') await context.resume()
      return !this.disposed && !this.muted && context.state === 'running' ? context : null
    } catch { if (!this.disposed) this.onUnavailable(); return null }
  }

  private tone(note: number, at: number, duration: number, volume: number, music: boolean, type: OscillatorType = 'sine') {
    const context = this.context
    if (!context || !this.master || this.muted || this.disposed) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const voice: Voice = { oscillator, gain, music }
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency(note), at)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    oscillator.connect(gain)
    gain.connect(this.master)
    this.voices.add(voice)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); this.voices.delete(voice) }
    oscillator.start(at)
    oscillator.stop(at + duration + 0.02)
  }

  private schedule = () => {
    const context = this.context
    if (!context || context.state !== 'running' || !this.requested || this.muted || this.disposed) return
    // Never burst through missed notes after a browser/OS interruption.
    if (this.nextAt < context.currentTime) this.nextAt = context.currentTime + 0.03
    while (this.nextAt < context.currentTime + 0.18) {
      const index = this.step % MELODY.length
      if (index % 8 === 0) {
        for (const note of CHORDS[Math.floor(index / 8)]) this.tone(note + 12, this.nextAt, BEAT * 3.7, 0.016, true)
        this.tone(CHORDS[Math.floor(index / 8)][0], this.nextAt, BEAT * 1.8, 0.045, true)
      }
      const note = MELODY[index]
      if (note !== null) this.tone(note, this.nextAt, BEAT * 1.1, 0.055, true, 'triangle')
      this.nextAt += BEAT / 2
      this.step++
    }
  }

  startMusic(reset = false) {
    if (this.disposed) return
    this.requested = true
    if (reset) { this.clearMusic(); this.step = 0 }
    const epoch = this.epoch
    void this.ready().then((context) => {
      if (!context || epoch !== this.epoch || !this.requested || this.timer !== null) return
      this.nextAt = context.currentTime + 0.03
      this.schedule()
      this.timer = setInterval(this.schedule, 100)
    })
  }

  private stopVoices(musicOnly: boolean) {
    for (const voice of this.voices) {
      if (musicOnly && !voice.music) continue
      try { voice.oscillator.stop() } catch { /* already ended */ }
      voice.oscillator.disconnect()
      voice.gain.disconnect()
      this.voices.delete(voice)
    }
  }

  private clearMusic() {
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
    this.stopVoices(true)
  }

  stopMusic() { this.requested = false; this.clearMusic() }
  pause() { this.stopMusic(); this.epoch++; this.stopVoices(false) }

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) { this.epoch++; this.clearMusic(); this.stopVoices(false) }
    else if (this.requested) this.startMusic()
  }

  playCue(cue: Cue) {
    const epoch = this.epoch
    void this.ready().then((context) => {
      if (!context || epoch !== this.epoch) return
      const notes = cue === 'finish' ? [72, 76, 79, 84] : cue === 'found' ? [76, 79] : [72, 79]
      notes.forEach((note, index) => this.tone(note, context.currentTime + 0.02 + index * 0.12, cue === 'finish' ? 0.6 : 0.3, 0.12, false))
    })
  }

  dispose() {
    this.disposed = true
    this.pause()
    this.master?.disconnect()
    if (this.context) void this.context.close().catch(() => {})
    this.context = null
    this.master = null
  }
}
