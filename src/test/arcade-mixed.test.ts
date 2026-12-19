import { describe, expect, it } from 'vitest'
import { QUESTION_LABELS, SAMPLE_MIXED_PACK, practicePack, applyChallenge, createArcadeRun, fillParts, groupItems, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, startArcadeRound, tickArcade, validateArcadePack, validImageSource, type ArcadeQuestion, type ArcadeRun, type QuestionType } from '../games/arcade/engine'
import { draftOf, packOf } from '../studio/arcade-draft'

function question(type: QuestionType): ArcadeQuestion { return SAMPLE_MIXED_PACK.questions.find((q) => q.type === type)! }
function fresh(type: QuestionType): ArcadeRun { return startArcadeRound(createArcadeRun({ ...SAMPLE_MIXED_PACK, questions: [question(type)] }, 42), 1000) }

describe('Arcade mixed rules', () => {
  it('includes every supported type and keeps its editor content through a draft round trip', () => {
    expect(SAMPLE_MIXED_PACK.questions.map((q) => q.type).sort()).toEqual(Object.keys(QUESTION_LABELS).sort())
    expect(packOf(draftOf(SAMPLE_MIXED_PACK))).toEqual(validateArcadePack(SAMPLE_MIXED_PACK))
    const run = createArcadeRun(SAMPLE_MIXED_PACK, 42)
    expect(run.puzzles.filter(Boolean)).toHaveLength(1)
    expect(run.decks[1]).toHaveLength(6)
    expect(createArcadeRun(SAMPLE_MIXED_PACK, 42).orders).toEqual(run.orders)
  })
  it('opens old single-type practice URLs as the complete mixed package', () => {
    for (const sample of ['truth', 'audio', 'mixed', null]) expect(practicePack(sample)).toBe(SAMPLE_MIXED_PACK)
    expect(practicePack('words').id).toBe('jelajah-kata')
  })
  it('keeps two mismatched Memory cards visible briefly, prevents a third flip, and charges the mistake penalty', () => {
    let run = fresh('memory')
    const deck = run.decks[0]
    const other = deck.findIndex((card) => card.pairId !== deck[0].pairId)
    run = applyChallenge(run, { kind: 'flip', index: 0 }, 1000)
    run = applyChallenge(run, { kind: 'flip', index: other }, 1000)
    expect(run.opened).toEqual([0, other])
    expect(run.mistakes).toBe(1)
    expect(applyChallenge(run, { kind: 'flip', index: 5 }, 1500)).toBe(run)
    expect(tickArcade(run, 1899).opened).toHaveLength(2)
    expect(tickArcade(run, 1900).opened).toEqual([])
    expect(run.found).toEqual([])
    expect(remainingTime(run, 1000)).toBe(43_000)
  })
  it('deducts Memory points per mistake and never drops below zero', () => {
    let run = fresh('memory')
    const deck = run.decks[0]
    const other = deck.findIndex((card) => card.pairId !== deck[0].pairId)
    run = applyChallenge(run, { kind: 'flip', index: 0 }, 1000)
    run = applyChallenge(run, { kind: 'flip', index: other }, 1000)
    run = tickArcade(run, 1900)
    const pair = deck.map((card, index) => ({ card, index })).filter(({ card }) => card.pairId === deck[0].pairId)
    run = applyChallenge(run, { kind: 'flip', index: pair[0].index }, 2000)
    run = applyChallenge(run, { kind: 'flip', index: pair[1].index }, 2000)
    const timedOut = tickArcade(run, run.deadline!)
    expect(timedOut.results[0]).toMatchObject({ status: 'timeout', found: 1, total: 3, mistakes: 1, score: 23 })

    let clean = fresh('memory')
    let penalized = fresh('memory')
    const firstOther = clean.decks[0].findIndex((card) => card.pairId !== clean.decks[0][0].pairId)
    penalized = applyChallenge(penalized, { kind: 'flip', index: 0 }, 1000)
    penalized = applyChallenge(penalized, { kind: 'flip', index: firstOther }, 1000)
    penalized = tickArcade(penalized, 1900)
    const flipPairs = (input: typeof clean, at: number) => {
      let next = input
      const cards = next.decks[0]
      for (const pairId of new Set(cards.map((card) => card.pairId))) {
        for (const index of cards.flatMap((card, position) => card.pairId === pairId ? [position] : [])) next = applyChallenge(next, { kind: 'flip', index }, at)
      }
      return next
    }
    clean = flipPairs(clean, 2000)
    penalized = flipPairs(penalized, 2000)
    expect(clean.phase).toBe('round-result')
    expect(penalized.phase).toBe('round-result')
    expect(clean.results[0]).toMatchObject({ status: 'complete', mistakes: 0, score: 690 })
    expect(penalized.results[0]).toMatchObject({ status: 'complete', mistakes: 1, score: 660 })
  })
  it('awards Memory time once per matched pair and partial credit at timeout', () => {
    let run = fresh('memory')
    const deck = run.decks[0]
    const mate = deck.findIndex((card, index) => index !== 0 && card.pairId === deck[0].pairId)
    run = applyChallenge(run, { kind: 'flip', index: 0 }, 1000)
    run = applyChallenge(run, { kind: 'flip', index: mate }, 1000)
    expect(remainingTime(run, 1000)).toBe(50_000)
    expect(applyChallenge(run, { kind: 'flip', index: mate }, 1000)).toBe(run)
    expect(tickArcade(run, run.deadline!).results[0]).toMatchObject({ score: 33, found: 1, total: 3 })
  })
  it('ends a wrong choice with zero points, keeps the correct answer in content, and rejects late choices', () => {
    const run = fresh('multiple-choice')
    const wrong = applyChallenge(run, { kind: 'choice', index: 1 }, 1000)
    expect(wrong.results[0]).toMatchObject({ status: 'incorrect', score: 0 })
    expect(applyChallenge(wrong, { kind: 'choice', index: 0 }, 1000)).toBe(wrong)
    expect(applyChallenge(run, { kind: 'choice', index: 0 }, run.deadline!).results[0]).toMatchObject({ status: 'timeout', score: 0 })
    expect(applyChallenge(run, { kind: 'choice', index: 0 }, 1000).results[0].score).toBe(400)
  })
  it('applies the image clue penalty once and never makes an incorrect answer negative', () => {
    const hinted = applyChallenge(fresh('image-quiz'), { kind: 'hint' }, 1000)
    expect(applyChallenge(hinted, { kind: 'hint' }, 1000)).toBe(hinted)
    expect(applyChallenge(hinted, { kind: 'choice', index: 0 }, 1000).results[0].score).toBe(350)
    expect(applyChallenge(hinted, { kind: 'choice', index: 1 }, 1000).results[0].score).toBe(0)
  })
  it('only grants Matching time for a new correct pair', () => {
    const run = fresh('matching')
    const miss = applyChallenge(run, { kind: 'match', left: 'cat', right: 'dog' }, 1000)
    expect(miss.found).toEqual([])
    const matched = applyChallenge(miss, { kind: 'match', left: 'cat', right: 'cat' }, 1000)
    expect(remainingTime(matched, 1000)).toBe(43_000)
    expect(applyChallenge(matched, { kind: 'match', left: 'cat', right: 'cat' }, 1000)).toBe(matched)
  })
  it('retains an editable incorrect sentence, accepts equivalent repeated words and rejects reused tokens', () => {
    let run = fresh('scramble')
    run = applyChallenge(run, { kind: 'arrange', order: [3, 2, 1, 0] }, 1000)
    expect(run.phase).toBe('playing')
    expect(run.arrangement).toEqual([3, 2, 1, 0])
    expect(applyChallenge(run, { kind: 'arrange', order: [0, 0, 1, 2] }, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'arrange', order: [0, 1, 2, 3] }, 1000).phase).toBe('round-result')
    const duplicateWords = startArcadeRound(createArcadeRun({ ...SAMPLE_MIXED_PACK, questions: [{ id: 'repeat', type: 'scramble', title: 'Repeated words', seconds: 30, tokens: ['I', 'am', 'what', 'I', 'am'] }] }, 1), 1000)
    expect(applyChallenge(duplicateWords, { kind: 'arrange', order: [3, 4, 2, 0, 1] }, 1000).results[0].status).toBe('complete')
  })
  it('retains fill answers over a pause and does not allow one bank token in two slots', () => {
    let run = fresh('fill')
    run = applyChallenge(run, { kind: 'fill', values: [0, null] }, 1000)
    expect(applyChallenge(run, { kind: 'fill', values: [0, 0] }, 1000)).toBe(run)
    const resumed = resumeArcade(pauseArcade(run, 1000), 90_000)
    expect(resumed.fill).toEqual([0, null])
    expect(applyChallenge(resumed, { kind: 'fill', values: [0, 1] }, 90_000).results[0].status).toBe('complete')
    expect(fillParts('I *go* to *school*.').answers).toEqual(['go', 'school'])
  })
  it('scores an ordering round per correct position and keeps a partial arrangement open', () => {
    const ordering = question('ordering') as import('../games/arcade/content').OrderingQuestion
    expect(ordering.items).toEqual(['Bangun tidur', 'Mandi', 'Sarapan', 'Berangkat sekolah'])

    let run = fresh('ordering')
    const partial = applyChallenge(run, { kind: 'arrange', order: [0, 1] }, 1000)
    expect(partial.phase).toBe('playing')
    expect(partial.arrangement).toEqual([0, 1])
    expect(partial.found).toEqual(['pos-0', 'pos-1'])

    expect(applyChallenge(run, { kind: 'arrange', order: [0, 0, 1, 2] }, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'arrange', order: [0, 1, 2, 9] }, 1000)).toBe(run)

    run = applyChallenge(run, { kind: 'arrange', order: [0, 1, 2, 3] }, 1000)
    expect(run.phase).toBe('round-result')
    expect(run.results[0]).toMatchObject({ status: 'complete', found: 4, total: 4 })
    expect(run.submitted).toBe('Bangun tidur → Mandi → Sarapan → Berangkat sekolah')

    const swapped = applyChallenge(fresh('ordering'), { kind: 'arrange', order: [0, 1, 3, 2] }, 1000)
    expect(swapped.phase).toBe('playing')
    expect(swapped.found).toEqual(['pos-0', 'pos-1'])
    expect(applyChallenge(swapped, { kind: 'arrange', order: [0, 1, 2, 3] }, 1000).results[0].status).toBe('complete')
    const expired = fresh('ordering')
    expect(tickArcade(expired, expired.deadline!).results[0]).toMatchObject({ status: 'timeout', found: 0, total: 4, score: 0 })
    expect(tickArcade(swapped, swapped.deadline!).results[0]).toMatchObject({ status: 'timeout', found: 2, total: 4, score: 50 })
  })
  it('labels hotspot spots by position and rejects reused or out-of-range labels', () => {
    const hotspot = question('hotspot') as import('../games/arcade/content').HotspotQuestion
    expect(hotspot.spots.map((spot) => spot.label)).toEqual(['Kepala', 'Badan', 'Cincin'])

    const run = fresh('hotspot')
    expect(run.fill).toEqual([null, null, null])

    const partial = applyChallenge(run, { kind: 'label', values: [0, null, null] }, 1000)
    expect(partial.phase).toBe('playing')
    expect(partial.fill).toEqual([0, null, null])
    expect(partial.found).toEqual(['head'])

    expect(applyChallenge(run, { kind: 'label', values: [0, 0, null] }, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'label', values: [0, 1, 3] }, 1000)).toBe(run)

    const done = applyChallenge(run, { kind: 'label', values: [0, 1, 2] }, 1000)
    expect(done.phase).toBe('round-result')
    expect(done.results[0]).toMatchObject({ status: 'complete', found: 3, total: 3 })

    const wrong = applyChallenge(run, { kind: 'label', values: [2, 1, 0] }, 1000)
    expect(wrong.phase).toBe('playing')
    expect(wrong.found).toEqual(['body'])
    expect(tickArcade(fresh('hotspot'), fresh('hotspot').deadline!).results[0]).toMatchObject({ status: 'timeout', found: 0, total: 3, score: 0 })
  })
  it('keeps incorrectly sorted items in the bank and calculates partial credit from correct items only', () => {
    let run = fresh('grouping')
    run = applyChallenge(run, { kind: 'group', item: '0:0', group: 'fruits' }, 1000)
    expect(run.found).toEqual([])
    run = applyChallenge(run, { kind: 'group', item: '0:0', group: 'animals' }, 1000)
    expect(applyChallenge(run, { kind: 'group', item: '0:0', group: 'animals' }, 1000)).toBe(run)
    run = applyChallenge(run, { kind: 'group', item: '1:0', group: 'fruits' }, 1000)
    expect(remainingTime(run, 1000)).toBe(40_000)
    expect(tickArcade(run, run.deadline!).results[0]).toMatchObject({ score: 50, found: 2, total: 4 })
  })
  it('plays every type in one run, resets type state between rounds and produces one total', () => {
    let run = startArcadeRound(createArcadeRun(SAMPLE_MIXED_PACK, 42), 1000)
    for (const q of run.pack.questions) {
      expect(run.found).toEqual([])
      expect(run.opened).toEqual([])
      expect(run.arrangement).toEqual([])
      switch (q.type) {
        case 'word-search': for (const placement of run.puzzles[run.index]!.placements) run = applyChallenge(run, { kind: 'word', start: placement.cells[0], end: placement.cells.at(-1)! }, 1000); break
        case 'memory': for (const pair of q.pairs) for (const index of run.decks[run.index].flatMap((card, index) => card.pairId === pair.id ? [index] : [])) run = applyChallenge(run, { kind: 'flip', index }, 1000); break
        case 'multiple-choice': case 'image-quiz': case 'audio-quiz': run = applyChallenge(run, { kind: 'choice', index: q.answer }, 1000); break
        case 'true-false': run = applyChallenge(run, { kind: 'truth', value: q.answer }, 1000); break
        case 'matching': for (const pair of q.pairs) run = applyChallenge(run, { kind: 'match', left: pair.id, right: pair.id }, 1000); break
        case 'scramble': run = applyChallenge(run, { kind: 'arrange', order: q.tokens.map((_, index) => index) }, 1000); break
        case 'fill': run = applyChallenge(run, { kind: 'fill', values: fillParts(q.sentence).answers.map((_, index) => index) }, 1000); break
        case 'grouping': for (const item of groupItems(q)) run = applyChallenge(run, { kind: 'group', item: item.id, group: item.groupId }, 1000); break
        case 'ordering': run = applyChallenge(run, { kind: 'arrange', order: q.items.map((_, index) => index) }, 1000); break
        case 'hotspot': run = applyChallenge(run, { kind: 'label', values: q.spots.map((_, index) => index) }, 1000); break
      }
      expect(run.results.at(-1)?.status).toBe('complete')
      run = nextArcadeRound(run, 1000)
    }
    expect(run.phase).toBe('finished')
    expect(run.results).toHaveLength(Object.keys(QUESTION_LABELS).length)
    expect(run.results.reduce((sum, result) => sum + result.score, 0)).toBe(6090)
    expect(run.events.filter((event) => event.type === 'finish')).toHaveLength(1)
  })
  it('rejects invalid keys, ambiguous pairs, malformed blanks, duplicate categories and unsafe images', () => {
    const invalid = (q: unknown) => () => validateArcadePack({ ...SAMPLE_MIXED_PACK, questions: [q] })
    expect(invalid({ ...question('multiple-choice'), answer: 9 })).toThrow('kunci jawaban')
    for (const type of ['multiple-choice', 'image-quiz'] as const) {
      expect(() => validateArcadePack({ ...SAMPLE_MIXED_PACK, questions: [{ ...question(type), options: ['Benar', 'Salah'], answer: 0 }] })).not.toThrow()
      expect(invalid({ ...question(type), options: ['Satu', 'Dua', 'Tiga', 'Empat', 'Lima'], answer: 0 })).toThrow('2–4')
    }
    expect(invalid({ ...question('memory'), pairs: [{ id: 'a', left: 'Same', right: 'One' }, { id: 'b', left: 'Same', right: 'Two' }] })).toThrow('ambigu')
    expect(invalid({ ...question('fill'), sentence: 'I *go to school' })).toThrow('bintang')
    expect(invalid({ ...question('grouping'), groups: [{ id: 'a', title: 'Same', items: ['One'] }, { id: 'b', title: 'Same', items: ['Two'] }] })).toThrow('berbeda')
    expect(invalid({ ...question('image-quiz'), imageUrl: 'javascript:alert(1)' })).toThrow('gambar')
    expect(validImageSource('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(validImageSource('https://user:pass@example.test/a.png')).toBe(false)
  })
})


it('limits matching and memory authoring by pair count while retaining legacy runtime content', () => {
  for (const type of ['matching', 'memory'] as const) for (const [count, limit] of [[4, 48], [6, 40], [8, 32]]) {
    const question = { id: 'limited-' + type, type, title: 'Pasangkan', seconds: 60, pairs: Array.from({ length: count }, (_, i) => ({ id: String(i), left: 'L' + i, right: 'R' + i })) }
    const pack = { id: 'matching-limits', revision: 1, title: 'Batas pasangan', description: '', questions: [question] }
    question.pairs[0].right = 'x'.repeat(limit)
    expect(() => packOf(draftOf(pack))).not.toThrow()
    question.pairs[0].right += 'x'
    expect(() => packOf(draftOf(pack))).toThrow('maksimal ' + limit)
    question.pairs[0].right = 'x'.repeat(80)
    expect(() => validateArcadePack(pack)).not.toThrow()
  }
})

it('limits choice authoring at the relaxed 500/200 boundaries', () => {
  const pack = { ...SAMPLE_MIXED_PACK, questions: [{ ...(question('multiple-choice') as import('../games/arcade/content').ChoiceQuestion), prompt: 'x'.repeat(500), options: ['a'.repeat(200), 'b'], answer: 0 }] }
  expect(() => packOf(draftOf(pack))).not.toThrow()
  expect(() => validateArcadePack(pack)).not.toThrow()
  pack.questions[0].options[0] += 'a'
  expect(() => packOf(draftOf(pack))).toThrow('200 karakter')
  pack.questions[0].options[0] = 'a'
  pack.questions[0].prompt += 'x'
  expect(() => packOf(draftOf(pack))).toThrow('500 karakter')
})
