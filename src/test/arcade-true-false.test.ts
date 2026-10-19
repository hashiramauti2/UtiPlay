import { describe, expect, it } from 'vitest'
import { SAMPLE_MIXED_PACK, SAMPLE_TRUE_FALSE_PACK, applyChallenge, createArcadeRun, nextArcadeRound, pauseArcade, startArcadeRound, tickArcade, validateArcadePack, type ChallengeCommand, type TrueFalseQuestion } from '../games/arcade/engine'
import { draftOf, newArcadeQuestion, packOf } from '../studio/arcade-draft'

const statement = (answer: boolean): TrueFalseQuestion => ({ id: 'truth', type: 'true-false', title: 'Pernyataan', prompt: 'Bumi mengelilingi Matahari.', seconds: 30, answer })
const pack = (answer: boolean) => ({ ...SAMPLE_TRUE_FALSE_PACK, questions: [statement(answer)] })
const fresh = (answer: boolean) => startArcadeRound(createArcadeRun(pack(answer), 42), 1000)

describe('True or False Arcade', () => {
  it.each([true, false])('preserves the %s key through validation, drafts, JSON and mixed packs', (answer) => {
    const input = { ...SAMPLE_MIXED_PACK, questions: [...SAMPLE_MIXED_PACK.questions, statement(answer)] }
    expect(packOf(draftOf(input))).toEqual(validateArcadePack(input))
    expect(validateArcadePack(JSON.parse(JSON.stringify(pack(answer)))).questions[0]).toEqual(statement(answer))
    expect(newArcadeQuestion('true-false')).toMatchObject({ truth: true, prompt: 'Bumi mengelilingi Matahari.' })
  })
  it.each([undefined, null, 0, 1, 'true', 'false'])('rejects a non-boolean key %s', (answer) => {
    expect(() => validateArcadePack({ ...pack(true), questions: [{ ...statement(true), answer }] })).toThrow('kunci Benar atau Salah')
  })
  it.each(['', ' ', 'W'.repeat(501)])('rejects an invalid statement', (prompt) => {
    expect(() => validateArcadePack({ ...pack(true), questions: [{ ...statement(true), prompt }] })).toThrow('pernyataan')
  })
  it.each([true, false])('scores a correct %s answer once and finishes a wrong answer without points', (answer) => {
    const run = fresh(answer)
    const complete = applyChallenge(run, { kind: 'truth', value: answer }, 2500)
    expect(complete.results[0]).toMatchObject({ status: 'complete', score: 380, found: 1, questionType: 'true-false' })
    expect(applyChallenge(complete, { kind: 'truth', value: answer }, 2500)).toBe(complete)
    expect(applyChallenge(run, { kind: 'truth', value: !answer }, 2500).results[0]).toMatchObject({ status: 'incorrect', score: 0 })
  })
  it('rejects invalid values, wrong command types, paused inputs and late answers', () => {
    const run = fresh(false)
    expect(applyChallenge(run, { kind: 'truth', value: 'false' } as unknown as ChallengeCommand, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'choice', index: 1 }, 1000)).toBe(run)
    const paused = pauseArcade(run, 1500)
    expect(applyChallenge(paused, { kind: 'truth', value: false }, 2000)).toBe(paused)
    expect(applyChallenge(run, { kind: 'truth', value: false }, 31_000).results[0]).toMatchObject({ status: 'timeout', score: 0 })
    expect(tickArcade(run, 31_000).results[0].score).toBe(0)
  })
  it('earns streak charge in a mixed run and saves it for a supported next question', () => {
    let run = startArcadeRound(createArcadeRun({ ...SAMPLE_TRUE_FALSE_PACK, questions: [...SAMPLE_TRUE_FALSE_PACK.questions, { ...SAMPLE_MIXED_PACK.questions[2], id: 'choice' }] }, 42), 1000)
    for (const q of SAMPLE_TRUE_FALSE_PACK.questions) {
      expect(q.type).toBe('true-false')
      run = applyChallenge(run, { kind: 'truth', value: (q as TrueFalseQuestion).answer }, 1000)
      run = nextArcadeRound(run, 1000)
    }
    expect(run).toMatchObject({ charges: 1, streak: 0, index: 3 })
    expect(applyChallenge(run, { kind: 'power-up' }, 1000)).toMatchObject({ charges: 0, powerUpsUsed: 1 })
    const truth = { ...fresh(true), charges: 2 }
    expect(applyChallenge(truth, { kind: 'power-up' }, 1000)).toBe(truth)
  })
})
