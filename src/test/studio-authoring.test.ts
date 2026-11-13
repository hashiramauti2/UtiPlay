import { describe, expect, it } from 'vitest'
import { QUESTION_LABELS, SAMPLE_MIXED_PACK, validateArcadePack, type QuestionType } from '../games/arcade/engine'
import { SAMPLE_AUDIO_URL } from '../games/arcade/audio-source'
import { arcadeChoiceRows, draftOf, fillEditorSegments, newArcadeQuestion, packOf, removeArcadeChoice, toggleFillAnswer } from '../studio/arcade-draft'

describe('Studio question authoring', () => {
  it.each(Object.keys(QUESTION_LABELS) as QuestionType[])('starts %s with empty content and no answer key', (type) => {
    const q = newArcadeQuestion(type)
    expect(q).toMatchObject({ type, prompt: '', words: '', sentence: '', distractors: '', imageUrl: '', imageAlt: '', audioUrl: '', answer: -1, truth: null, pairs: '|\n|', groups: '|\n|' })
    expect(arcadeChoiceRows(q.options)).toEqual(['', '', '', ''])
    expect(() => packOf({ ...draftOf(SAMPLE_MIXED_PACK), questions: [q] })).toThrow('Periksa soal 1:')
  })
  it('allows an empty editing draft but requires a question and an explicit key to save', () => {
    const draft = { ...draftOf(SAMPLE_MIXED_PACK), questions: [] }
    expect(() => packOf(draft)).toThrow('Tambahkan minimal satu soal')
    const choice = { ...newArcadeQuestion('multiple-choice'), prompt: 'Berapa 2 + 2?', options: '3\n4' }
    expect(() => packOf({ ...draft, questions: [choice] })).toThrow('kunci jawaban')
    expect(packOf({ ...draft, questions: [{ ...choice, answer: 1 }] }).questions[0]).toMatchObject({ answer: 1 })
    const truth = { ...newArcadeQuestion('true-false'), prompt: 'Dua tambah dua adalah empat.' }
    expect(() => packOf({ ...draft, questions: [truth] })).toThrow('kunci Benar atau Salah')
    expect(packOf({ ...draft, questions: [{ ...truth, truth: false }] }).questions[0]).toMatchObject({ answer: false })
  })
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
  it.each([
    ['multiple-choice', 80],
    ['image-quiz', 60],
    ['audio-quiz', 60],
  ] as const)('accepts the %s choice boundary of %i characters and rejects longer text before saving', (type, limit) => {
    const q = { ...newArcadeQuestion(type), prompt: 'Pilih jawaban yang benar.', options: `${'A'.repeat(limit)}\nJawaban lain`, answer: 0,
      imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: 'Logo UtiPlay', audioUrl: SAMPLE_AUDIO_URL }
    const draft = { ...draftOf(SAMPLE_MIXED_PACK), questions: [q] }
    expect(packOf(draft).questions[0]).toMatchObject({ options: ['A'.repeat(limit), 'Jawaban lain'] })
    expect(() => packOf({ ...draft, questions: [{ ...q, options: `${'A'.repeat(limit + 1)}\nJawaban lain` }] })).toThrow(`maksimal ${limit} karakter`)
  })
  it('keeps legacy 200-character choices readable without truncating saved content', () => {
    const pack = { ...SAMPLE_MIXED_PACK, questions: [{ id: 'legacy-choice', type: 'multiple-choice', title: 'Pilihan lama', seconds: 30,
      prompt: 'Pilih jawaban yang benar.', options: ['A'.repeat(200), 'Jawaban lain'], answer: 0 }] }
    expect(validateArcadePack(pack).questions[0]).toMatchObject({ options: ['A'.repeat(200), 'Jawaban lain'] })
    expect(draftOf(validateArcadePack(pack)).questions[0].options).toBe(`${'A'.repeat(200)}\nJawaban lain`)
  })
})
