import { describe, expect, it } from 'vitest'
import { previewAverage } from '../games/arcade/assessment-preview'

describe('assessment preview average', () => {
  it('returns nothing until an attempt has been recorded', () => {
    expect(previewAverage([])).toBeNull()
  })

  it('weights attempts by question count like the server report', () => {
    expect(previewAverage([
      { correct: 30, total: 30, score: 100 },
      { correct: 15, total: 30, score: 50 },
    ])).toBe(75)
    expect(previewAverage([
      { correct: 10, total: 30, score: 33 },
      { correct: 15, total: 30, score: 50 },
    ])).toBe(41.7)
  })

  it('rounds the weighted average to one decimal place', () => {
    expect(previewAverage([
      { correct: 2, total: 3, score: 67 },
      { correct: 2, total: 3, score: 67 },
    ])).toBe(66.7)
  })
})
