import { describe, expect, it } from 'vitest'
import { initialPickASideState, pickASideReducer } from '../games/pick-a-side/state-machine'

describe('Pick A Side state machine', () => {
  it('runs setup, calibration, practice, and the first real round in order', () => {
    let state = initialPickASideState
    state = pickASideReducer(state, { type: 'CONTINUE_SETUP', roundSeconds: 8, questionCount: 5 })
    state = pickASideReducer(state, { type: 'USE_NO_CAMERA' })
    state = pickASideReducer(state, { type: 'COMPLETE_CALIBRATION' })
    state = pickASideReducer(state, { type: 'START_PRACTICE' })
    state = pickASideReducer(state, { type: 'TICK' })
    state = pickASideReducer(state, { type: 'TICK' })
    state = pickASideReducer(state, { type: 'TICK' })
    expect(state.phase).toBe('answering')
    state = pickASideReducer(state, { type: 'LOCK' })
    state = pickASideReducer(state, { type: 'REVEAL' })
    state = pickASideReducer(state, { type: 'NEXT' })
    expect(state).toMatchObject({ phase: 'ready', practiceComplete: true, isPractice: false })
    state = pickASideReducer(state, { type: 'START_MATCH' })
    expect(state).toMatchObject({ phase: 'countdown', currentQuestion: 0, countdown: 3 })
  })

  it('rejects reveal and next transitions from the wrong phase', () => {
    expect(pickASideReducer(initialPickASideState, { type: 'REVEAL' })).toBe(initialPickASideState)
    expect(pickASideReducer(initialPickASideState, { type: 'NEXT' })).toBe(initialPickASideState)
  })

  it('finishes after the configured final question', () => {
    const revealed = {
      ...initialPickASideState,
      phase: 'revealed' as const,
      practiceComplete: true,
      currentQuestion: 1,
      questionCount: 2,
    }
    expect(pickASideReducer(revealed, { type: 'NEXT' }).phase).toBe('finished')
  })
})

