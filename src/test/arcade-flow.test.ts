import { describe, expect, it } from 'vitest'
import { applyChallenge, createArcadeRun, nextArcadeRound, startArcadeRound, tickArcade, validateArcadePack, type ArcadeFlow, type ArcadePack, type ArcadeRun } from '../games/arcade/engine'
import { draftOf, packOf } from '../studio/arcade-draft'

const flow: ArcadeFlow = { mode: 'sprint', seconds: 180, bonusSeconds: 10, bonusCapSeconds: 15 }
const pack = (count = 7): ArcadePack => ({ id: 'flow', revision: 1, title: 'Alur permainan', description: '', flow, questions: Array.from({ length: count }, (_, i) => ({ id: `q-${i}`, title: `Soal ${i + 1}`, seconds: 30, type: 'true-false', prompt: 'Bumi mengelilingi Matahari.', answer: true, explanation: 'Bumi berevolusi.' })) })
const answer = (run: ArcadeRun, at: number, value = true) => applyChallenge(run, { kind: 'truth', value }, at)

describe('Arcade flow', () => {
  it('uses a shared timer from the first start, preserves it across score flashes, and caps streak bonuses', () => {
    let run = createArcadeRun(pack(), 42)
    expect(run.deadline).toBeNull()
    run = startArcadeRound(run, 1000)
    expect(run.deadline).toBe(181000)
    for (let i = 0; i < 6; i++) {
      run = answer(run, 1100 + i * 1000)
      expect(run.autoAdvanceAt).toBe(1800 + i * 1000)
      run = tickArcade(run, 1800 + i * 1000)
    }
    expect(run).toMatchObject({ phase: 'playing', index: 6, bonusMs: 15000, deadline: 196000, charges: 2 })
  })
  it('assessment runs suppress streak charges, bonus time, and power-ups while scoring each question 0 or 100', () => {
    const input = { ...pack(4), flow: { ...flow, mode: 'assessment' as const }, assessment: { passing_score: 75, review: 'after_attempt' as const, classrooms: [{ id: 'class-1', name: 'Kelas 8A' }] } }
    let run = startArcadeRound(createArcadeRun(input, 42), 1000)
    for (let i = 0; i < 4; i++) {
      run = answer(run, 1100 + i * 1000)
      expect(run.results.at(-1)).toMatchObject({ status: 'complete', score: 100 })
      expect(run).toMatchObject({ charges: 0, bonusMs: 0 })
      if (i < 3) {
        run = tickArcade(run, 1800 + i * 1000)
        expect(run.deadline).toBe(181000)
      }
    }
    const charged: ArcadeRun = { ...startArcadeRound(createArcadeRun(input, 42), 1000), charges: 1, streak: 2 }
    expect(applyChallenge(charged, { kind: 'power-up' }, 1100)).toBe(charged)
  })
  it('ends a whole sprint when its budget runs out and records remaining questions as unfinished', () => {
    let run = startArcadeRound(createArcadeRun({ ...pack(3), flow: { ...flow, seconds: 10 } }, 42), 1000)
    run = tickArcade(run, 11000)
    expect(run.results.map(result => result.status)).toEqual(['timeout', 'timeout', 'timeout'])
    run = tickArcade(run, 11700)
    expect(run.phase).toBe('finished')
  })
  it('pauses at an explicit stage boundary and gives the next stage a fresh budget only after Next', () => {
    const input = pack(4)
    input.flow = { ...flow, mode: 'staged', seconds: 10 }
    input.questions[2] = { ...input.questions[2], stageStart: true, stageSeconds: 40 }
    let run = startArcadeRound(createArcadeRun(input, 42), 1000)
    run = tickArcade(run, 12000)
    expect(run).toMatchObject({ phase: 'round-result', index: 1, deadline: null, autoAdvanceAt: null })
    expect(tickArcade(run, 200000)).toBe(run)
    run = nextArcadeRound(run, 200000)
    expect(run).toMatchObject({ phase: 'playing', index: 2, deadline: 240000 })
  })
  it('does not insert a stage break merely because the question type changes', () => {
    const input = pack(2)
    input.flow = { ...flow, mode: 'staged' }
    input.questions[1] = { id: 'memory', title: 'Memory', seconds: 30, type: 'memory', pairs: [{ id: 'a', left: 'A', right: '1' }, { id: 'b', left: 'B', right: '2' }] }
    let run = answer(startArcadeRound(createArcadeRun(input, 42), 1000), 1100)
    run = tickArcade(run, 1800)
    expect(run).toMatchObject({ phase: 'playing', index: 1, deadline: 181000 })
  })
  it('learning keeps per-question time and waits for a manual transition', () => {
    let run = startArcadeRound(createArcadeRun({ ...pack(2), flow: { ...flow, mode: 'learn' } }, 42), 1000)
    expect(run.deadline).toBe(31000)
    run = answer(run, 1100, false)
    expect(tickArcade(run, 200000)).toBe(run)
    expect(run.results[0]).toMatchObject({ submitted: 'Salah', status: 'incorrect' })
    run = nextArcadeRound(run, 200000)
    expect(run.deadline).toBe(230000)
  })
  it('carries a streak bonus earned at the stage boundary into the next stage', () => {
    const input = pack(4)
    input.flow = { ...flow, mode: 'staged' }
    input.questions[3] = { ...input.questions[3], stageStart: true }
    let run = startArcadeRound(createArcadeRun(input, 42), 1000)
    for (let i = 0; i < 3; i++) {
      run = answer(run, 1100 + i * 1000)
      if (i < 2) run = tickArcade(run, 1800 + i * 1000)
    }
    expect(run).toMatchObject({ phase: 'round-result', autoAdvanceAt: null, carryBonusMs: 10000 })
    run = nextArcadeRound(run, 10000)
    expect(run).toMatchObject({ phase: 'playing', deadline: 200000, carryBonusMs: 0 })
  })
  it('round-trips settings, stage boundaries, and explanations through Creator drafts for a 25-question pack', () => {
    const input = pack(25)
    input.questions[10] = { ...input.questions[10], stageStart: true, stageSeconds: 240 }
    expect(packOf(draftOf(input))).toEqual(validateArcadePack(input))
    expect(() => validateArcadePack({ ...input, flow: { ...flow, seconds: 0 } })).toThrow('waktu')
    expect(() => validateArcadePack({ ...input, questions: [...input.questions, ...input.questions] })).toThrow('ID')
  })
})

it('local shuffle moves questions within stages and retains the stage timers', () => {
  const input = { ...pack(6), flow: { ...flow, mode: 'staged' as const, shuffleQuestions: true } }
  input.questions[0].stageSeconds = 27
  input.questions[3] = { ...input.questions[3], stageStart: true, stageSeconds: 40 }
  const run = createArcadeRun(input, 42)
  const sourceIds = input.questions.map(q => q.id)
  const shuffledIds = run.pack.questions.map(q => q.id)

  expect(shuffledIds).not.toEqual(sourceIds)
  expect(shuffledIds.slice(0, 3).sort()).toEqual(sourceIds.slice(0, 3).sort())
  expect(shuffledIds.slice(3, 6).sort()).toEqual(sourceIds.slice(3, 6).sort())
  expect(run.pack.questions.map(q => q.stageStart)).toEqual([undefined, undefined, undefined, true, undefined, undefined])
  expect(run.pack.questions.map(q => q.stageSeconds)).toEqual([27, undefined, undefined, 40, undefined, undefined])
  expect(startArcadeRound(run, 1000).deadline).toBe(28_000)
})
