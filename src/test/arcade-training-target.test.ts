import { describe, expect, it } from 'vitest'
import { arcadeTrainingTarget } from '../games/arcade/training-target'

describe('Arcade training target', () => {
  it('requires 16 fully completed questions out of the full 20-question pack', () => {
    expect(arcadeTrainingTarget(14, 20)).toEqual({ required: 16, percent: 70, reached: false })
    expect(arcadeTrainingTarget(16, 20)).toEqual({ required: 16, percent: 80, reached: true })
    expect(arcadeTrainingTarget(20, 20).reached).toBe(true)
  })

  it('rounds the required question count up and includes unplayed questions', () => {
    expect(arcadeTrainingTarget(2, 3)).toEqual({ required: 3, percent: 66, reached: false })
    expect(arcadeTrainingTarget(3, 3).reached).toBe(true)
    expect(arcadeTrainingTarget(0, 1).reached).toBe(false)
    expect(arcadeTrainingTarget(1, 1).reached).toBe(true)
    expect(arcadeTrainingTarget(0, 0).reached).toBe(false)
  })
})
