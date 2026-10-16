import { describe, expect, it } from 'vitest'
import { initialPickASideState, pickASideReducer, type PickASideState } from '../games/pick-a-side/state-machine'

describe('Pick A Side state machine', () => {
  it('runs setup, calibration, practice, and the first real round in order', () => {
    let state: PickASideState = initialPickASideState
    state = pickASideReducer(state, { type: 'CONTINUE_SETUP', roundSeconds: 8, questionCount: 5 })
    state = pickASideReducer(state, { type: 'USE_NO_CAMERA' })
    state = pickASideReducer(state, { type: 'COMPLETE_CALIBRATION' })
    state = pickASideReducer(state, { type: 'START_PRACTICE' })
    expect(state.phase).toBe('reading')
    state = pickASideReducer(state, { type: 'SHOW_OPTIONS' })
    state = pickASideReducer(state, { type: 'BEGIN_CHOOSING' })
    state = pickASideReducer(state, { type: 'TICK' })
    state = pickASideReducer(state, { type: 'TICK' })
    state = pickASideReducer(state, { type: 'TICK' })
    expect(state.phase).toBe('answering')
    state = pickASideReducer(state, { type: 'LOCK' })
    state = pickASideReducer(state, { type: 'REVEAL' })
    state = pickASideReducer(state, { type: 'NEXT' })
    expect(state).toMatchObject({ phase: 'ready', practiceComplete: true, isPractice: false })
    state = pickASideReducer(state, { type: 'START_MATCH' })
    expect(state).toMatchObject({ phase: 'reading', currentQuestion: 0, countdown: 3 })
  })

  it('transitions to resetting phase between real match questions', () => {
    let state: PickASideState = {
      ...initialPickASideState,
      phase: 'revealed',
      practiceComplete: true,
      currentQuestion: 0,
      questionCount: 3,
    }

    state = pickASideReducer(state, { type: 'NEXT' })
    expect(state.phase).toBe('resetting')
    expect(state.countdown).toBe(2)

    // Tick down in resetting
    state = pickASideReducer(state, { type: 'TICK' })
    expect(state.phase).toBe('resetting')
    expect(state.countdown).toBe(1)

    // The next question waits for the teacher to finish reading.
    state = pickASideReducer(state, { type: 'TICK' })
    expect(state.phase).toBe('reading')
    expect(state.currentQuestion).toBe(1)
    expect(state.countdown).toBe(3)
  })

  it('allows skipping resetting phase directly to next round', () => {
    let state: PickASideState = {
      ...initialPickASideState,
      phase: 'resetting',
      countdown: 2,
      currentQuestion: 0,
      questionCount: 3,
      roundSeconds: 8,
    }

    state = pickASideReducer(state, { type: 'SKIP_RESET' })
    expect(state.phase).toBe('reading')
    expect(state.currentQuestion).toBe(1)
    expect(state.countdown).toBe(3)
  })

  it('rejects reveal and next transitions from the wrong phase', () => {
    expect(pickASideReducer(initialPickASideState, { type: 'REVEAL' })).toBe(initialPickASideState)
    expect(pickASideReducer(initialPickASideState, { type: 'NEXT' })).toBe(initialPickASideState)
  })

  it('waits indefinitely for reading and thinking before the movement countdown', () => {
    let state: PickASideState = { ...initialPickASideState, phase: 'reading', practiceComplete: true }
    expect(pickASideReducer(state, { type: 'BEGIN_CHOOSING' })).toBe(state)
    expect(pickASideReducer(state, { type: 'TICK' })).toBe(state)
    expect(pickASideReducer(state, { type: 'LOCK' })).toBe(state)
    state = pickASideReducer(state, { type: 'SHOW_OPTIONS' })
    expect(state.phase).toBe('thinking')
    expect(pickASideReducer(state, { type: 'TICK' })).toBe(state)
    state = pickASideReducer(state, { type: 'BEGIN_CHOOSING' })
    expect(state).toMatchObject({ phase: 'countdown', countdown: 3, remaining: 8 })
  })

  it('finishes after the configured final question', () => {
    const revealed: PickASideState = {
      ...initialPickASideState,
      phase: 'revealed',
      practiceComplete: true,
      currentQuestion: 1,
      questionCount: 2,
    }
    expect(pickASideReducer(revealed, { type: 'NEXT' }).phase).toBe('finished')
  })
})
