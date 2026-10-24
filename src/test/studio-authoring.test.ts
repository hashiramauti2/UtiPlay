import { describe, expect, it } from 'vitest'
import { SAMPLE_MIXED_PACK } from '../games/arcade/engine'
import { arcadeChoiceRows, draftOf, fillEditorSegments, newArcadeQuestion, packOf, removeArcadeChoice, toggleFillAnswer } from '../studio/arcade-draft'

describe('Studio question authoring', () => {
  it('keeps the same correct answer when an earlier choice is removed', () => {
    const q = { ...newArcadeQuestion('multiple-choice'), options: 'Cat\nDog\nBird', answer: 1 }
    const next = { ...q, ...removeArcadeChoice(q, 0) }
    expect(next.answer).toBe(0)
    expect(arcadeChoiceRows(next.options)[next.answer]).toBe('Dog')
    expect(removeArcadeChoice(q, 2).answer).toBe(1)
  })
  it('requires a new key when the correct choice is removed and rejects unfinished rows', () => {
    const q = { ...newArcadeQuestion('multiple-choice'), options: 'Cat\nDog\nBird', answer: 1 }
    const draft = { ...draftOf(SAMPLE_MIXED_PACK), questions: [{ ...q, ...removeArcadeChoice(q, 1) }] }
    expect(() => packOf(draft)).toThrow('kunci jawaban')
    expect(() => packOf({ ...draft, questions: [{ ...q, options: 'Cat\n\nBird' }] })).toThrow('pilihan')
  })
  it('marks and unmarks fill answers without changing repeated words, spacing or existing phrases', () => {
    expect(toggleFillAnswer('I go to school.', 2)).toBe('I *go* to school.')
    expect(toggleFillAnswer('I *go* to school.', 2)).toBe('I go to school.')
    expect(toggleFillAnswer('I am what I am', 6)).toBe('I am what *I* am')
    expect(fillEditorSegments('I visit *New York*.').filter(part => part.answer).map(part => part.text)).toEqual(['New York'])
    expect(toggleFillAnswer('I  *go*\nto school.', 2)).toBe('I  go\nto school.')
  })
  it('keeps all existing question content and IDs through the structured editor', () => {
    const restored = packOf(draftOf(SAMPLE_MIXED_PACK))
    expect(restored.questions).toEqual(SAMPLE_MIXED_PACK.questions)
  })
  it('accepts 200-character choices and rejects longer text before saving', () => {
    const q = { ...newArcadeQuestion('multiple-choice'), options: `${'A'.repeat(200)}\nJawaban lain`, answer: 0 }
    const draft = { ...draftOf(SAMPLE_MIXED_PACK), questions: [q] }
    expect(packOf(draft).questions[0]).toMatchObject({ options: ['A'.repeat(200), 'Jawaban lain'] })
    expect(() => packOf({ ...draft, questions: [{ ...q, options: `${'A'.repeat(201)}\nJawaban lain` }] })).toThrow('200 karakter')
  })
})
