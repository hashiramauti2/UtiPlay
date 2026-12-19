import { describe, expect, it } from 'vitest'
import { isLivePuzzleType, livePuzzleAnswerText } from '../games/live-arena/live-puzzle-answer'

describe('live puzzle parity helpers', () => {
  it('recognises the five puzzle types that are answered as one whole answer', () => {
    for (const type of ['matching', 'scramble', 'fill', 'grouping', 'ordering']) expect(isLivePuzzleType(type)).toBe(true)
    for (const type of ['multiple-choice', 'true-false', 'image-quiz', 'hotspot', 'memory', undefined]) expect(isLivePuzzleType(type)).toBe(false)
  })

  it('summarises every reveal answer shape without leaking anything else', () => {
    expect(livePuzzleAnswerText({ pairs: [{ left: 'One', right: 'Satu' }, { left: 'Two', right: 'Dua' }] })).toBe('One → Satu; Two → Dua')
    expect(livePuzzleAnswerText({ words: ['go', 'school'] })).toBe('go, school')
    expect(livePuzzleAnswerText({ groups: [{ title: 'Buah', items: ['Apel'] }, { title: 'Hewan', items: ['Kucing'] }] })).toBe('Buah: Apel; Hewan: Kucing')
    expect(livePuzzleAnswerText({ items: ['Satu', 'Dua', 'Tiga'] })).toBe('Satu → Dua → Tiga')
    expect(livePuzzleAnswerText(undefined)).toBe('')
  })
})