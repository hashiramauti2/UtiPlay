import { describe, expect, it } from 'vitest'
import { ARCADE_RULESET, SAMPLE_MIXED_PACK, applyChallenge, createArcadeRun, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, startArcadeRound, tickArcade, type ArcadeQuestion, type ArcadeRun, type QuestionType } from '../games/arcade/engine'

const now = 1000
function question(type: QuestionType): ArcadeQuestion { return SAMPLE_MIXED_PACK.questions.find((q) => q.type === type)! }
function runOf(questions: ArcadeQuestion[]) { return startArcadeRound(createArcadeRun({ ...SAMPLE_MIXED_PACK, questions }, 42), now) }
function fresh(type: QuestionType, charges = 1): ArcadeRun { return { ...runOf([question(type)]), charges } }
function choiceQuestions(count: number) { return Array.from({ length: count }, (_, index) => ({ ...question('multiple-choice'), id: `choice-${index}` })) }
function answer(run: ArcadeRun, index = 0) { return applyChallenge(run, { kind: 'choice', index }, now) }
function findWord(run: ArcadeRun, index: number, at = now) {
  const { cells } = run.puzzles[run.index]!.placements[index]
  return applyChallenge(run, { kind: 'word', start: cells[0], end: cells.at(-1)! }, at)
}

describe('Arcade streaks and earned help', () => {
  it('starts a new versioned run without streak, charges or used help', () => {
    expect(createArcadeRun(SAMPLE_MIXED_PACK, 42)).toMatchObject({ ruleset: ARCADE_RULESET, streak: 0, charges: 0, powerUpsUsed: 0, roundPowerUpsUsed: 0, wordHint: null, peekUntil: null, eliminatedChoices: [] })
    expect(ARCADE_RULESET).toBe('arcade.practice.v4')
  })

  it('counts complete questions rather than words or pairs', () => {
    let run = runOf([question('word-search'), question('matching')])
    run = findWord(run, 0)
    expect(run.streak).toBe(0)
    run = findWord(run, 1)
    expect(run.streak).toBe(0)
    run = findWord(run, 2)
    expect(run.streak).toBe(1)
    run = nextArcadeRound(run, now)
    run = applyChallenge(run, { kind: 'match', left: 'cat', right: 'cat' }, now)
    expect(run.streak).toBe(1)
    run = applyChallenge(run, { kind: 'match', left: 'dog', right: 'dog' }, now)
    run = applyChallenge(run, { kind: 'match', left: 'bird', right: 'bird' }, now)
    expect(run).toMatchObject({ streak: 2, charges: 0 })
  })

  it('earns one charge each three completions, caps storage at three and resets the streak even at capacity', () => {
    let run = runOf(choiceQuestions(12))
    for (let index = 0; index < 12; index++) {
      run = answer(run)
      expect(run.streak).toBe((index + 1) % 3)
      expect(run.charges).toBe(Math.min(3, Math.floor((index + 1) / 3)))
      expect(run.results.at(-1)).toMatchObject({ score: 400, powerUpsUsed: 0 })
      run = nextArcadeRound(run, now)
    }
    expect(run.phase).toBe('finished')
    expect(run.powerUpsUsed).toBe(0)
    expect(createArcadeRun(run.pack, 42)).toMatchObject({ charges: 0, streak: 0 })
  })

  it('resets an interrupted streak on incorrect answers and timeout without losing saved charges', () => {
    let run = runOf(choiceQuestions(7))
    for (let index = 0; index < 4; index++) run = nextArcadeRound(answer(run), now)
    expect(run).toMatchObject({ streak: 1, charges: 1 })
    run = answer(run, 1)
    expect(run).toMatchObject({ streak: 0, charges: 1 })
    run = nextArcadeRound(run, now)
    run = nextArcadeRound(answer(run), now)
    expect(run.streak).toBe(1)
    run = tickArcade(run, run.deadline!)
    expect(run).toMatchObject({ streak: 0, charges: 1 })
  })

  it('carries charges, streak and usage across rounds while clearing per-round assistance', () => {
    let run = runOf([...choiceQuestions(3), question('memory'), question('word-search')])
    for (let index = 0; index < 3; index++) run = nextArcadeRound(answer(run), now)
    expect(run).toMatchObject({ charges: 1, streak: 0 })
    run = applyChallenge(run, { kind: 'power-up' }, now)
    run = tickArcade(run, run.peekUntil!)
    const memory = run.pack.questions[run.index]
    if (memory.type !== 'memory') throw new Error('Expected Memory')
    for (const pair of memory.pairs) {
      for (const index of run.decks[run.index].flatMap((card, index) => card.pairId === pair.id ? [index] : [])) run = applyChallenge(run, { kind: 'flip', index }, now + 3000)
    }
    expect(run.results.at(-1)).toMatchObject({ status: 'complete', powerUpsUsed: 1 })
    run = nextArcadeRound(run, now + 3000)
    expect(run).toMatchObject({ charges: 0, streak: 1, powerUpsUsed: 1, roundPowerUpsUsed: 0, wordHint: null, peekUntil: null, eliminatedChoices: [] })
  })

  it('does not spend help with no charges, for unsupported types, while paused or after timeout', () => {
    for (const type of ['word-search', 'memory', 'multiple-choice', 'image-quiz', 'matching'] as QuestionType[]) {
      const run = fresh(type, 0)
      expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
    }
    for (const type of ['scramble', 'fill', 'grouping'] as QuestionType[]) {
      const run = fresh(type)
      expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
    }
    const paused = pauseArcade(fresh('word-search'), now)
    expect(applyChallenge(paused, { kind: 'power-up' }, now + 50_000)).toBe(paused)
    const expired = applyChallenge(fresh('word-search'), { kind: 'power-up' }, 31_000)
    expect(expired).toMatchObject({ phase: 'round-result', charges: 1, powerUpsUsed: 0 })
    expect(applyChallenge(expired, { kind: 'power-up' }, 32_000)).toBe(expired)
  })
})

describe('Arcade power-up effects', () => {
  it('hints only the first unfound word start, with no automatic points, time or duplicate spend', () => {
    let run = findWord(fresh('word-search', 3), 0)
    const deadline = run.deadline
    const placement = run.puzzles[0]!.placements[1]
    run = applyChallenge(run, { kind: 'power-up' }, now)
    expect(run).toMatchObject({ charges: 2, powerUpsUsed: 1, roundPowerUpsUsed: 1, wordHint: { word: placement.word, cell: placement.cells[0] }, deadline })
    expect(run.found).toHaveLength(1)
    expect(run.results).toEqual([])
    expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
    run = findWord(run, 1)
    expect(run.wordHint).toBeNull()
    expect(run.deadline).toBe(deadline! + 10_000)
    expect(findWord(run, 1)).toBe(run)
    run = applyChallenge(run, { kind: 'power-up' }, now)
    expect(run.wordHint?.word).toBe(run.puzzles[0]!.placements[2].word)
    expect(run.charges).toBe(1)
  })

  it('opens a timed Memory peek without flipping, finding, extending time or overlapping peeks', () => {
    const original = fresh('memory', 3)
    const run = applyChallenge(original, { kind: 'power-up' }, now)
    expect(run).toMatchObject({ charges: 2, powerUpsUsed: 1, peekUntil: now + 2400, opened: [], revealUntil: null, found: [], deadline: original.deadline })
    expect(applyChallenge(run, { kind: 'power-up' }, now + 100)).toBe(run)
    expect(applyChallenge(run, { kind: 'flip', index: 0 }, now + 100)).toBe(run)
    expect(tickArcade(run, now + 2399)).toBe(run)
    const expired = tickArcade(run, now + 2400)
    expect(expired.peekUntil).toBeNull()
    expect(applyChallenge(expired, { kind: 'flip', index: 0 }, now + 2400).opened).toEqual([0])
    expect(applyChallenge(expired, { kind: 'power-up' }, now + 2400).charges).toBe(1)
  })

  it('requires both Memory cards to be closed before accepting a peek', () => {
    const original = fresh('memory')
    const opened = applyChallenge(original, { kind: 'flip', index: 0 }, now)
    expect(applyChallenge(opened, { kind: 'power-up' }, now)).toBe(opened)
    const mismatch = original.decks[0].findIndex((card) => card.pairId !== original.decks[0][0].pairId)
    const revealing = applyChallenge(opened, { kind: 'flip', index: mismatch }, now)
    expect(applyChallenge(revealing, { kind: 'power-up' }, now + 899)).toBe(revealing)
    const peek = applyChallenge(revealing, { kind: 'power-up' }, now + 900)
    expect(peek).toMatchObject({ charges: 0, opened: [], revealUntil: null, peekUntil: now + 900 + 2400 })
  })

  it('freezes the remaining peek on pause and gives the deadline priority when it expires', () => {
    const peek = applyChallenge(fresh('memory'), { kind: 'power-up' }, now)
    const paused = pauseArcade(peek, now + 400)
    expect(tickArcade(paused, 100_000)).toBe(paused)
    const resumed = resumeArcade(paused, 100_000)
    expect(resumed.peekUntil).toBe(102_000)
    expect(tickArcade(resumed, 101_999).peekUntil).toBe(102_000)
    expect(tickArcade(resumed, 102_000).peekUntil).toBeNull()
    expect(remainingTime(resumed, 100_000)).toBe(44_600)
    const nearDeadline = applyChallenge({ ...fresh('memory'), deadline: now + 500 }, { kind: 'power-up' }, now)
    expect(tickArcade(nearDeadline, now + 500)).toMatchObject({ phase: 'round-result', peekUntil: null, remainingMs: 0, charges: 0 })
  })

  it.each(['multiple-choice', 'image-quiz'] as const)('leaves one correct and one wrong %s choice and rejects removed answers', (type) => {
    const original = fresh(type, 3)
    const run = applyChallenge(original, { kind: 'power-up' }, now)
    const q = run.pack.questions[0]
    if (q.type !== 'multiple-choice' && q.type !== 'image-quiz') throw new Error('Expected choice')
    expect(run.eliminatedChoices).toHaveLength(q.options.length - 2)
    expect(run.eliminatedChoices).not.toContain(q.answer)
    expect(run.deadline).toBe(original.deadline)
    expect(run.hintUsed).toBe(false)
    expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
    for (const index of run.eliminatedChoices) expect(applyChallenge(run, { kind: 'choice', index }, now)).toBe(run)
    const complete = applyChallenge(run, { kind: 'choice', index: q.answer }, now)
    expect(complete.results[0]).toMatchObject({ status: 'complete', score: 400, powerUpsUsed: 1 })
    expect(complete.charges).toBe(2)
    expect(applyChallenge(original, { kind: 'power-up' }, now).eliminatedChoices).toEqual(run.eliminatedChoices)
    const reordered = { ...original, orders: [[...original.orders[0]].reverse()] }
    expect(applyChallenge(reordered, { kind: 'power-up' }, now).eliminatedChoices).toEqual(run.eliminatedChoices)
    const wrong = q.options.findIndex((_, index) => index !== q.answer && !run.eliminatedChoices.includes(index))
    expect(applyChallenge(run, { kind: 'choice', index: wrong }, now).results[0].status).toBe('incorrect')
  })

  it('does not spend a 50:50 charge when only two choices exist', () => {
    const q = question('multiple-choice')
    if (q.type !== 'multiple-choice') throw new Error('Expected choice')
    const run = { ...runOf([{ ...q, options: q.options.slice(0, 2) }]), charges: 1 }
    expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
  })

  it('auto-links the first unmatched pair with its ordinary bonus exactly once', () => {
    let run = applyChallenge(fresh('matching', 3), { kind: 'match', left: 'cat', right: 'cat' }, now)
    const deadline = run.deadline
    run = applyChallenge(run, { kind: 'power-up' }, now)
    expect(run).toMatchObject({ found: ['cat', 'dog'], charges: 2, powerUpsUsed: 1, deadline: deadline! + 3000 })
    expect(applyChallenge(run, { kind: 'match', left: 'dog', right: 'dog' }, now)).toBe(run)
    run = applyChallenge(run, { kind: 'power-up' }, now)
    expect(run.results[0]).toMatchObject({ status: 'complete', score: 590, powerUpsUsed: 2, remainingMs: 49_000 })
    expect(run).toMatchObject({ charges: 1, streak: 1, powerUpsUsed: 2 })
    expect(applyChallenge(run, { kind: 'power-up' }, now)).toBe(run)
    expect(run.events.filter((event) => event.type === 'power-up')).toHaveLength(2)
    expect(run.events.filter((event) => event.type === 'found')).toHaveLength(3)
    expect(run.events.map((event) => event.sequence)).toEqual(run.events.map((_, index) => index + 1))
  })
})
