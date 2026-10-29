import { describe, expect, it } from 'vitest'
import { bankDraftKey, readBankRecovery } from '../studio/bank-draft'
import { bankQuestionIssues, normalizeBankQuestion } from '../studio/question-bank-import'
import type { BankQuestion } from '../services/tournament-api'

const question: BankQuestion = { id: 'unfinished', type: 'multiple-choice', prompt: '', options: ['', '', '', ''], answer: 0, seconds: 0, topic: '', difficulty: 'easy', image_id: null, image_alt: '', explanation: '' }
const draft = { version: 1, baseRevision: 2, savedAt: 100_000, writer: 'tab-one', data: { title: '', subject: '', questions: [question], requiresLogin: false, selected: 'unfinished' } }

describe('question bank recovery and actionable issues', () => {
  it('keeps unfinished input exactly while separating accounts and banks', () => {
    expect(readBankRecovery(JSON.stringify(draft), 100_001)?.data).toEqual(draft.data)
    expect(bankDraftKey('teacher-one', 'bank')).not.toBe(bankDraftKey('teacher-two', 'bank'))
    expect(bankDraftKey('teacher', 'first')).not.toBe(bankDraftKey('teacher', 'second'))
    expect(bankDraftKey('a.b', 'c')).not.toBe(bankDraftKey('a', 'b.c'))
  })
  it('rejects stale, oversized, malformed and duplicate-ID recovery without throwing', () => {
    expect(readBankRecovery('not-json')).toBeNull()
    expect(readBankRecovery(JSON.stringify(draft), 15 * 86400_000)).toBeNull()
    expect(readBankRecovery(' '.repeat(3_000_001))).toBeNull()
    expect(readBankRecovery(JSON.stringify({ ...draft, data: { ...draft.data, questions: [question, question] } }), 100_001)).toBeNull()
    expect(readBankRecovery(JSON.stringify({ ...draft, data: { ...draft.data, questions: [{ ...question, options: 'broken' }] } }), 100_001)).toBeNull()
    expect(readBankRecovery(JSON.stringify({ ...draft, savedAt: 1_000_000 }), 100_001)).toBeNull()
  })
  it('supports 500 incomplete questions but refuses a 501st', () => {
    const questions = Array.from({ length: 500 }, (_, i) => ({ ...question, id: `q-${i}` }))
    expect(readBankRecovery(JSON.stringify({ ...draft, data: { ...draft.data, questions } }), 100_001)?.data.questions).toHaveLength(500)
    questions.push({ ...question, id: 'overflow' })
    expect(readBankRecovery(JSON.stringify({ ...draft, data: { ...draft.data, questions } }), 100_001)).toBeNull()
  })
  it('points to the actual invalid option, key and property without rejecting optional choices', () => {
    const q = { ...question, prompt: 'Pertanyaan', options: ['A', 'B', '', 'D'], seconds: 301, topic: 'Topik', answer: 9 }
    expect(bankQuestionIssues(normalizeBankQuestion(q)).map(issue => issue.field)).toEqual(['qb-option-2', 'qb-key', 'qb-seconds'])
    expect(bankQuestionIssues(normalizeBankQuestion({ ...q, options: ['A', 'B', '', ''], seconds: 20, answer: 1 }))).toEqual([])
    expect(bankQuestionIssues({ ...q, options: ['Sama', 'sama'], seconds: 20, answer: 0 })).toEqual([{ field: 'qb-option-1', message: 'Pilihan jawaban tidak boleh sama.' }])
  })
})
