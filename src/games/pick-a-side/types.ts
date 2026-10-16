export type PickSide = 'A' | 'B'

export type PickASideQuestion = {
  id: string
  prompt: string
  optionA: string
  optionB: string
  correctOption: PickSide | null
  explanation: string
}

export type PickASidePhase =
  | 'setup'
  | 'permission'
  | 'calibration'
  | 'ready'
  | 'reading'
  | 'thinking'
  | 'countdown'
  | 'answering'
  | 'locked'
  | 'revealed'
  | 'skipped'
  | 'paused'
  | 'resetting'
  | 'finished'

