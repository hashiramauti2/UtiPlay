export type PickSide = 'A' | 'B'

export type PickASideQuestion = {
  id: string
  prompt: string
  optionA: string
  optionB: string
  correctOption: PickSide
  explanation: string
}

export type PickASidePhase =
  | 'setup'
  | 'permission'
  | 'calibration'
  | 'ready'
  | 'countdown'
  | 'answering'
  | 'locked'
  | 'revealed'
  | 'resetting'
  | 'finished'

