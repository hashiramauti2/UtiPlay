import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WordSearchAudio } from '../games/word-search/audio'

function fakeOscillator(currentTime: () => number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const oscillator = {
    type: 'sine', frequency: { setValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn(),
    start: vi.fn(), onended: null as (() => void) | null,
    stop: vi.fn((at = currentTime()) => {
      clearTimeout(timer)
      timer = setTimeout(() => oscillator.onended?.(), Math.max(0, (at - currentTime()) * 1000))
    }),
  }
  return oscillator
}

class FakeContext {
  state: AudioContextState = 'running'
  origin = Date.now()
  destination = {}
  oscillators: ReturnType<typeof fakeOscillator>[] = []
  get currentTime() { return (Date.now() - this.origin) / 1000 }
  resume = vi.fn(async () => { this.state = 'running' })
  close = vi.fn(async () => { this.state = 'closed' })
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() })
  createOscillator = () => {
    const oscillator = fakeOscillator(() => this.currentTime)
    this.oscillators.push(oscillator)
    return oscillator
  }
}

const settle = async () => { await Promise.resolve(); await Promise.resolve() }

describe('Cari Kata audio lifecycle', () => {
  const engines: WordSearchAudio[] = []
  const setup = (muted = false) => {
    const context = new FakeContext()
    const factory = vi.fn(() => context as unknown as AudioContext)
    const engine = new WordSearchAudio(muted, factory)
    engines.push(engine)
    return { engine, context, factory }
  }
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => { engines.forEach((engine) => engine.dispose()); engines.length = 0; vi.clearAllTimers(); vi.useRealTimers() })

  it('waits for start and reuses one context and one music scheduler', async () => {
    const { engine, context, factory } = setup()
    expect(factory).not.toHaveBeenCalled()
    engine.startMusic()
    await settle()
    const timerCount = vi.getTimerCount()
    expect(context.oscillators.length).toBeGreaterThan(0)
    engine.startMusic()
    await settle()
    expect(factory).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(timerCount)
  })

  it('mute stops music and cues immediately, and unmute resumes only an active round', async () => {
    const { engine, context, factory } = setup(true)
    engine.startMusic()
    engine.playCue('found')
    await settle()
    expect(factory).not.toHaveBeenCalled()
    engine.setMuted(false)
    await settle()
    const started = context.oscillators.length
    expect(started).toBeGreaterThan(0)
    engine.setMuted(true)
    expect(context.oscillators.every((oscillator) => oscillator.disconnect.mock.calls.length > 0)).toBe(true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(context.oscillators).toHaveLength(started)
    engine.setMuted(false)
    await vi.advanceTimersByTimeAsync(1000)
    expect(context.oscillators.length).toBeGreaterThan(started)
    engine.pause()
    const pausedCount = context.oscillators.length
    engine.setMuted(true)
    engine.setMuted(false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(context.oscillators).toHaveLength(pausedCount)
    expect(factory).toHaveBeenCalledOnce()
  })

  it('a delayed audio resume cannot start notes after pause or disposal', async () => {
    const { engine, context } = setup()
    let resolveResume: () => void = () => {}
    context.state = 'suspended'
    const pendingResume = new Promise<void>((resolve) => { resolveResume = () => { context.state = 'running'; resolve() } })
    context.resume.mockImplementation(() => pendingResume)
    engine.startMusic()
    engine.playCue('found')
    engine.pause()
    resolveResume()
    await settle()
    expect(context.oscillators).toHaveLength(0)
    engine.dispose()
    engine.startMusic()
    await settle()
    expect(context.oscillators).toHaveLength(0)
  })

  it('stopping background music preserves the victory cue until it ends', async () => {
    const { engine, context } = setup()
    engine.startMusic()
    await settle()
    engine.stopMusic()
    const musicCount = context.oscillators.length
    engine.playCue('finish')
    await settle()
    const cue = context.oscillators.slice(musicCount)
    expect(cue).toHaveLength(4)
    engine.stopMusic()
    expect(cue.every((oscillator) => oscillator.disconnect.mock.calls.length === 0)).toBe(true)
    await vi.advanceTimersByTimeAsync(1100)
    expect(cue.every((oscillator) => oscillator.disconnect.mock.calls.length === 1)).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('loops without accumulating voices, and disposes every source and the context', async () => {
    const { engine, context, factory } = setup()
    engine.startMusic()
    await vi.advanceTimersByTimeAsync(25000)
    expect(context.oscillators.length).toBeGreaterThan(40)
    expect(context.oscillators.filter((oscillator) => !oscillator.disconnect.mock.calls.length).length).toBeLessThan(20)
    engine.dispose()
    expect(context.oscillators.every((oscillator) => oscillator.disconnect.mock.calls.length > 0)).toBe(true)
    expect(context.close).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1000)
    expect(vi.getTimerCount()).toBe(0)
    expect(factory).toHaveBeenCalledOnce()
  })

  it('an unavailable audio device does not throw into the game', async () => {
    const unavailable = vi.fn()
    const engine = new WordSearchAudio(false, () => { throw new Error('No audio device') }, unavailable)
    engines.push(engine)
    expect(() => engine.startMusic()).not.toThrow()
    await settle()
    expect(unavailable).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
})
