import type { PickASidePhase } from './types'

export type PickASideState = {
  phase: PickASidePhase
  pausedPhase: Exclude<PickASidePhase, 'paused'> | null
  currentQuestion: number
  isPractice: boolean
  practiceComplete: boolean
  countdown: number
  remaining: number
  roundSeconds: number
  questionCount: number
}

export type PickASideAction =
  | { type: 'CONTINUE_SETUP'; roundSeconds: number; questionCount: number }
  | { type: 'CAMERA_READY' }
  | { type: 'USE_NO_CAMERA' }
  | { type: 'COMPLETE_CALIBRATION' }
  | { type: 'START_PRACTICE' }
  | { type: 'START_MATCH' }
  | { type: 'SHOW_OPTIONS' }
  | { type: 'BEGIN_CHOOSING' }
  | { type: 'TICK' }
  | { type: 'LOCK' }
  | { type: 'REVEAL' }
  | { type: 'NEXT' }
  | { type: 'SKIP_RESET' }
  | { type: 'FINISH' }
  | { type: 'RESET' }
  | { type: 'SYNC_SERVER'; state: PickASideState }

export const initialPickASideState: PickASideState = {
  phase: 'setup',
  pausedPhase: null,
  currentQuestion: 0,
  isPractice: false,
  practiceComplete: false,
  countdown: 3,
  remaining: 8,
  roundSeconds: 8,
  questionCount: 5,
}

export function pickASideReducer(state: PickASideState, action: PickASideAction): PickASideState {
  switch (action.type) {
    case 'SYNC_SERVER':
      return action.state
    case 'CONTINUE_SETUP':
      if (state.phase !== 'setup') return state
      return { ...state, phase: 'permission', roundSeconds: action.roundSeconds, questionCount: action.questionCount }
    case 'CAMERA_READY':
    case 'USE_NO_CAMERA':
      if (state.phase !== 'permission') return state
      return { ...state, phase: 'calibration' }
    case 'COMPLETE_CALIBRATION':
      if (state.phase !== 'calibration') return state
      return { ...state, phase: 'ready' }
    case 'START_PRACTICE':
      if (state.phase !== 'ready' || state.practiceComplete) return state
      return { ...state, phase: 'reading', isPractice: true, countdown: 3, remaining: 5 }
    case 'START_MATCH':
      if (state.phase !== 'ready' || !state.practiceComplete) return state
      return { ...state, phase: 'reading', isPractice: false, currentQuestion: 0, countdown: 3, remaining: state.roundSeconds }
    case 'SHOW_OPTIONS':
      return state.phase === 'reading' ? { ...state, phase: 'thinking' } : state
    case 'BEGIN_CHOOSING':
      return state.phase === 'thinking' ? { ...state, phase: 'countdown', countdown: 3 } : state
    case 'TICK':
      if (state.phase === 'resetting') {
        return state.countdown > 1
          ? { ...state, countdown: state.countdown - 1 }
          : {
              ...state,
              phase: 'reading',
              currentQuestion: state.currentQuestion + 1,
              countdown: 3,
              remaining: state.roundSeconds,
            }
      }
      if (state.phase === 'countdown') {
        return state.countdown > 1
          ? { ...state, countdown: state.countdown - 1 }
          : { ...state, phase: 'answering', countdown: 0, remaining: state.isPractice ? 5 : state.roundSeconds }
      }
      if (state.phase === 'answering') {
        return state.remaining > 1
          ? { ...state, remaining: state.remaining - 1 }
          : { ...state, phase: 'locked', remaining: 0 }
      }
      return state
    case 'LOCK':
      return state.phase === 'answering' ? { ...state, phase: 'locked', remaining: 0 } : state
    case 'REVEAL':
      return state.phase === 'locked' ? { ...state, phase: 'revealed' } : state
    case 'NEXT':
      if (state.phase !== 'revealed') return state
      if (state.isPractice) {
        return { ...state, phase: 'ready', isPractice: false, practiceComplete: true }
      }
      if (state.currentQuestion + 1 >= state.questionCount) return { ...state, phase: 'finished' }
      return {
        ...state,
        phase: 'resetting',
        countdown: 2,
      }
    case 'SKIP_RESET':
      if (state.phase !== 'resetting') return state
      return {
        ...state,
        phase: 'reading',
        currentQuestion: state.currentQuestion + 1,
        countdown: 3,
        remaining: state.roundSeconds,
      }
    case 'FINISH':
      return ['reading', 'thinking', 'countdown', 'answering', 'locked', 'revealed', 'resetting'].includes(state.phase)
        ? { ...state, phase: 'finished' }
        : state
    case 'RESET':
      return { ...initialPickASideState, roundSeconds: state.roundSeconds, questionCount: state.questionCount }
    default:
      return state
  }
}

