import { describe, expect, it } from 'vitest'
import { isLivePuzzleType, livePuzzleAnswerText } from '../games/live-arena/live-puzzle-answer'

describe('live puzzle parity helpers', () => {
  it('recognises the eight puzzle types that are answered as one whole answer', () => {
    for (const type of ['matching', 'scramble', 'fill', 'grouping', 'ordering', 'hotspot', 'memory', 'word-search']) expect(isLivePuzzleType(type)).toBe(true)
    for (const type of ['multiple-choice', 'true-false', 'image-quiz', 'audio-quiz', undefined]) expect(isLivePuzzleType(type)).toBe(false)
  })

  it('summarises every reveal answer shape without leaking anything else', () => {
    expect(livePuzzleAnswerText({ pairs: [{ left: 'One', right: 'Satu' }, { left: 'Two', right: 'Dua' }] })).toBe('One → Satu; Two → Dua')
    expect(livePuzzleAnswerText({ words: ['go', 'school'] })).toBe('go, school')
    expect(livePuzzleAnswerText({ groups: [{ title: 'Buah', items: ['Apel'] }, { title: 'Hewan', items: ['Kucing'] }] })).toBe('Buah: Apel; Hewan: Kucing')
    expect(livePuzzleAnswerText({ items: ['Satu', 'Dua', 'Tiga'] })).toBe('Satu → Dua → Tiga')
    expect(livePuzzleAnswerText({ labels: [{ point: 1, label: 'Utara', x: 50, y: 12 }, { point: 2, label: 'Selatan', x: 50, y: 88 }] })).toBe('Titik 1: Utara; Titik 2: Selatan')
    expect(livePuzzleAnswerText(undefined)).toBe('')
  })
})