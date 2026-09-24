import { describe, expect, it } from 'vitest'
import { INITIAL_MATCH_STATE, PROMPTS, TARGET_PULLS, MatchState, normalizeAnswer, reduceMatch } from '../games/word-pull/mock-match'
import { WORD_PULL_PHASER_LOADER_CONFIG } from '../games/word-pull/WordPullPhaserArena'

describe('Word Pull mock match', () => {
  it('provides a varied 20-question offline practice pack', () => {
    expect(PROMPTS).toHaveLength(20)
    expect(new Set(PROMPTS.map(({ id }) => id)).size).toBe(PROMPTS.length)
    expect(new Set(PROMPTS.map(({ answer }) => answer)).size).toBe(PROMPTS.length)
    expect(PROMPTS.every(({ emoji, clue, answer }) => emoji && clue && answer)).toBe(true)
  })

  it('loads Phaser images without blob URLs blocked by the production CSP', () => {
    expect(WORD_PULL_PHASER_LOADER_CONFIG.imageLoadType).toBe('HTMLImageElement')
  })

  it('normalizes answers without changing the canonical word', () => {
    expect(normalizeAnswer('  APPLE! ')).toBe('apple')
    expect(normalizeAnswer('ice-cream')).toBe('ice cream')
    expect(normalizeAnswer('  CAFÉ  ')).toBe('café')
  })

  it('moves from countdown to active and exposes timeout', () => {
    let state = reduceMatch(INITIAL_MATCH_STATE, { type: 'START' })
    expect(state.phase).toBe('countdown')
    state = reduceMatch(state, { type: 'TICK' })
    state = reduceMatch(state, { type: 'TICK' })
    state = reduceMatch(state, { type: 'TICK' })
    expect(state.phase).toBe('active')
    state = { ...state, timeLeft: 1 }
    expect(reduceMatch(state, { type: 'TICK' }).phase).toBe('timeout')
  })

  it('keeps the same prompt after the wrong-answer cooldown', () => {
    const active = { ...INITIAL_MATCH_STATE, phase: 'active' as const }
    const wrong = reduceMatch(active, { type: 'SUBMIT', team: 'aurora', answer: 'wrong' })
    expect(wrong.phase).toBe('wrong')
    expect(wrong.cooldowns.aurora).toBe(true)
    expect(wrong.cooldowns.solar).toBe(false)
    const resumed = reduceMatch(wrong, { type: 'COOLDOWN_END', team: 'aurora' })
    expect(resumed.phase).toBe('active')
    expect(resumed.promptIndex).toBe(0)
    expect(resumed.round).toBe(1)
  })

  it('allows the opposing team to answer during a cooldown', () => {
    const active = { ...INITIAL_MATCH_STATE, phase: 'active' as const }
    const auroraWrong = reduceMatch(active, { type: 'SUBMIT', team: 'aurora', answer: 'wrong' })
    const solarCorrect = reduceMatch(auroraWrong, { type: 'SUBMIT', team: 'solar', answer: PROMPTS[0].answer })
    expect(solarCorrect.phase).toBe('correct')
    expect(solarCorrect.pullPosition).toBe(1)
  })

  it('moves toward the winning team and advances after a correct answer', () => {
    const active = { ...INITIAL_MATCH_STATE, phase: 'active' as const }
    const correct = reduceMatch(active, { type: 'SUBMIT', team: 'solar', answer: PROMPTS[0].answer })
    expect(correct.phase).toBe('correct')
    expect(correct.pullPosition).toBe(1)
    const next = reduceMatch(correct, { type: 'ADVANCE' })
    expect(next.phase).toBe('active')
    expect(next.promptIndex).toBe(1)
  })

  it(`declares victory after ${TARGET_PULLS} correct pulls`, () => {
    let state: MatchState = { ...INITIAL_MATCH_STATE, phase: 'active' }
    for (let index = 0; index < TARGET_PULLS; index += 1) {
      state = reduceMatch(state, { type: 'SUBMIT', team: 'aurora', answer: PROMPTS[state.promptIndex].answer })
      if (index < TARGET_PULLS - 1) state = reduceMatch(state, { type: 'ADVANCE' })
    }
    expect(state.phase).toBe('victory')
    expect(state.winner).toBe('aurora')
    expect(state.pullPosition).toBe(-TARGET_PULLS)
  })

  it('continues with the next prompt pack item when a completed practice restarts', () => {
    const victory: MatchState = {
      ...INITIAL_MATCH_STATE,
      phase: 'victory',
      promptIndex: 4,
      pullPosition: -TARGET_PULLS,
      winner: 'aurora',
    }
    const replay = reduceMatch(victory, { type: 'START' })
    expect(replay.phase).toBe('countdown')
    expect(replay.promptIndex).toBe(5)
    expect(PROMPTS[replay.promptIndex].id).toBe('cat')
  })

  it('lets opposing answers pull the star back toward the center', () => {
    const active = { ...INITIAL_MATCH_STATE, phase: 'active' as const, pullPosition: -2 }
    const solarPull = reduceMatch(active, { type: 'SUBMIT', team: 'solar', answer: PROMPTS[0].answer })
    expect(solarPull.pullPosition).toBe(-1)
  })
})
