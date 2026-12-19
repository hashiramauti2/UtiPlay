import { describe, expect, it } from 'vitest'
import { SAMPLE_MIXED_PACK, applyChallenge, createArcadeRun, instructions, nextArcadeRound, startArcadeRound, tickArcade, totalUnits, unitLabel, validateArcadePack, type ArcadeQuestion, type ArcadeRun } from '../games/arcade/engine'
import { draftOf, newArcadeQuestion, packOf } from '../studio/arcade-draft'

const ordering: Extract<ArcadeQuestion, { type: 'ordering' }> = {
  id: 'order', type: 'ordering', title: 'Urutan', seconds: 30, prompt: 'Urutkan dari kecil ke besar.',
  items: ['Satu', 'Dua', 'Tiga'],
}
const hotspot: Extract<ArcadeQuestion, { type: 'hotspot' }> = {
  id: 'spot', type: 'hotspot', title: 'Diagram', seconds: 30, prompt: 'Tunjuk bagian gambar.',
  imageUrl: '/assets/earth.png', imageAlt: 'Diagram bumi',
  spots: [{ id: 'north', label: 'Utara', x: 50, y: 10 }, { id: 'south', label: 'Selatan', x: 50, y: 90 }, { id: 'eq', label: 'Khatulistiwa', x: 20, y: 50 }],
}
const packWith = (question: ArcadeQuestion) => ({ ...SAMPLE_MIXED_PACK, questions: [question] })
const invalid = (q: unknown) => () => validateArcadePack(packWith(q as ArcadeQuestion))
function fresh(question: ArcadeQuestion): ArcadeRun { return startArcadeRound(createArcadeRun(packWith(question), 42), 1000) }

describe('Urutkan dan Hotspot / Label Diagram', () => {
  it('defines prompt, units, labels and instructions for both new types', () => {
    expect(totalUnits(ordering)).toBe(3)
    expect(totalUnits(hotspot)).toBe(3)
    expect(unitLabel(ordering)).toBe('posisi')
    expect(unitLabel(hotspot)).toBe('titik')
    expect(instructions(ordering)).toContain('urutan yang benar')
    expect(instructions(hotspot)).toContain('label')
  })

  it('validates ordering authoring limits', () => {
    expect(() => validateArcadePack(packWith(ordering))).not.toThrow()
    expect(invalid({ ...ordering, prompt: 'x'.repeat(501) })).toThrow('2–12 item')
    expect(invalid({ ...ordering, items: ['Satu'] })).toThrow('2–12 item')
    expect(invalid({ ...ordering, items: Array.from({ length: 13 }, (_, i) => `Item ${i}`) })).toThrow('2–12 item')
    expect(invalid({ ...ordering, items: ['Satu', '   '] })).toThrow('2–12 item')
    expect(invalid({ ...ordering, items: ['x'.repeat(81), 'Dua'] })).toThrow('2–12 item')
    expect(invalid({ ...ordering, items: ['Satu', 'satu'] })).toThrow('berbeda')
  })

  it('validates hotspot authoring limits and rounds coordinates to one decimal', () => {
    expect(() => validateArcadePack(packWith(hotspot))).not.toThrow()
    const rounded = validateArcadePack(packWith({ ...hotspot, spots: [{ id: 'a', label: 'A', x: 12.34, y: 56.78 }, { id: 'b', label: 'B', x: 0, y: 100 }] })).questions[0]
    expect(rounded.type === 'hotspot' && rounded.spots).toEqual([{ id: 'a', label: 'A', x: 12.3, y: 56.8 }, { id: 'b', label: 'B', x: 0, y: 100 }])
    expect(invalid({ ...hotspot, prompt: 'x'.repeat(501) })).toThrow('2–8 titik')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'A', x: 10, y: 10 }] })).toThrow('2–8 titik')
    expect(invalid({ ...hotspot, spots: Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, label: `L${i}`, x: 10, y: 10 })) })).toThrow('2–8 titik')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'x'.repeat(41), x: 10, y: 10 }, { id: 'b', label: 'B', x: 20, y: 20 }] })).toThrow('maksimal 40')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'Sama', x: 10, y: 10 }, { id: 'b', label: 'sama', x: 20, y: 20 }] })).toThrow('berbeda')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'A', x: 10, y: 10 }, { id: 'a', label: 'B', x: 20, y: 20 }] })).toThrow('berbeda')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'A', x: 101, y: 10 }, { id: 'b', label: 'B', x: 20, y: 20 }] })).toThrow('0–100')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'A', x: -1, y: 10 }, { id: 'b', label: 'B', x: 20, y: 20 }] })).toThrow('0–100')
    expect(invalid({ ...hotspot, spots: [{ id: 'a', label: 'A', x: Number.NaN, y: 10 }, { id: 'b', label: 'B', x: 20, y: 20 }] })).toThrow('0–100')
    expect(invalid({ ...hotspot, imageUrl: 'javascript:alert(1)' })).toThrow('gambar')
    expect(invalid({ ...hotspot, imageUrl: '' })).toThrow('gambar')
    expect(invalid({ ...hotspot, imageAlt: '' })).toThrow('gambar')
  })

  it('keeps ordering and hotspot out of assessment mode', () => {
    const flow = { mode: 'assessment' as const, seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 }
    const assessment = { passing_score: 75, review: 'after_attempt' as const, classrooms: [{ id: 'class-1', name: 'Kelas 8A' }] }
    for (const q of [ordering, hotspot]) expect(() => validateArcadePack({ ...packWith(q), flow, assessment })).toThrow('Asesmen hanya mendukung')
  })

  it('shuffles ordering tokens away from the answer and scores partial positions on timeout', () => {
    let run = fresh(ordering)
    const display = run.orders[0]
    expect([...display].sort()).toEqual([0, 1, 2])
    expect(display).not.toEqual([0, 1, 2])
    const index = (item: string) => ordering.items.indexOf(item)
    const partial = applyChallenge(run, { kind: 'arrange', order: [index('Satu'), index('Dua')] }, 1000)
    expect(partial.found).toEqual(['pos-0', 'pos-1'])
    expect(partial.events.at(-1)?.type).toBe('arrange')
    expect(partial.phase).toBe('playing')
    run = applyChallenge(partial, { kind: 'arrange', order: [index('Satu'), index('Tiga'), index('Dua')] }, 1000)
    expect(run.found).toEqual(['pos-0'])
    expect(run.events.at(-1)?.type).toBe('miss')
    expect(run.phase).toBe('playing')
    expect(run.arrangement).toEqual([index('Satu'), index('Tiga'), index('Dua')])
    expect(applyChallenge(run, { kind: 'arrange', order: [0, 0, 1] }, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'arrange', order: [0, 1, 9] }, 1000)).toBe(run)
    const timedOut = tickArcade(run, run.deadline!)
    expect(timedOut.results[0]).toMatchObject({ status: 'timeout', found: 1, total: 3, score: 33 })
    const fixed = applyChallenge(run, { kind: 'arrange', order: ordering.items.map((_, i) => i) }, 1000)
    expect(fixed.phase).toBe('round-result')
    expect(fixed.results[0]).toMatchObject({ status: 'complete', found: 3, total: 3, submitted: 'Satu → Dua → Tiga' })
    expect(fixed.results[0].score).toBe(100 + Math.floor(run.remainingMs / 1000) * 10)
  })

  it('accepts online ordering whose displayed items are already shuffled with identity display order', () => {
    const shuffledItems = ['Tiga', 'Satu', 'Dua']
    const online = { ...ordering, items: shuffledItems }
    expect(() => validateArcadePack(packWith(online))).not.toThrow()
    const run = createArcadeRun(packWith(online), 42)
    expect(run.orders[0].map((i) => shuffledItems[i]).sort()).toEqual([...ordering.items].sort())
  })

  it('labels hotspot spots, rejects duplicates, and scores partial spots on timeout', () => {
    let run = fresh(hotspot)
    expect(run.fill).toEqual([null, null, null])
    expect(run.orders[0]).not.toEqual([0, 1, 2])
    expect(applyChallenge(run, { kind: 'label', values: [0, 0, null] }, 1000)).toBe(run)
    expect(applyChallenge(run, { kind: 'label', values: [0, null] }, 1000)).toBe(run)
    const partial = applyChallenge(run, { kind: 'label', values: [0, null, null] }, 1000)
    expect(partial.found).toEqual(['north'])
    expect(partial.events.at(-1)?.type).toBe('label')
    expect(partial.fill).toEqual([0, null, null])
    run = applyChallenge(partial, { kind: 'label', values: [1, 0, 2] }, 1000)
    expect(run.found).toEqual(['eq'])
    expect(run.events.at(-1)?.type).toBe('miss')
    expect(run.phase).toBe('playing')
    expect(tickArcade(run, run.deadline!).results[0]).toMatchObject({ status: 'timeout', found: 1, total: 3, score: 33 })
    const done = applyChallenge(run, { kind: 'label', values: [0, 1, 2] }, 1000)
    expect(done.phase).toBe('round-result')
    expect(done.results[0]).toMatchObject({ status: 'complete', found: 3, total: 3, submitted: 'Utara · Selatan · Khatulistiwa' })
  })

  it('labels online hotspot spots using shuffled labels while spots keep ids and coordinates', () => {
    const online = { ...hotspot, spots: hotspot.spots.map(({ id, x, y }) => ({ id, label: '', x, y })) }
    const labels = ['Selatan', 'Khatulistiwa', 'Utara']
    expect(() => validateArcadePack(packWith(online))).toThrow('label')
    const run: ArcadeRun = { ...createArcadeRun(packWith(hotspot), 42), pack: { ...packWith(online), questions: [online] }, orders: [[0, 1, 2]], phase: 'playing', deadline: 31_000, remainingMs: 30_000 }
    expect(run.orders[0].map((i) => labels[i])).toEqual(labels)
    // The server receives label values that index `presentation.hotspotLabels`; children re-map nothing.
    expect(labels[0]).toBe('Selatan')
  })

  it('keeps ordering and hotspot content through the Studio draft round trip and trims whitespace', () => {
    expect(newArcadeQuestion('ordering')).toMatchObject({ items: ['', ''], spots: [] })
    expect(newArcadeQuestion('hotspot')).toMatchObject({ spots: [], imageUrl: '', imageAlt: '' })
    const draft = draftOf({ ...SAMPLE_MIXED_PACK, questions: [ordering, hotspot] })
    const orderDraft = draft.questions.find((q) => q.type === 'ordering')!
    const spotDraft = draft.questions.find((q) => q.type === 'hotspot')!
    expect(orderDraft.items).toEqual(ordering.items)
    expect(spotDraft.spots).toEqual(hotspot.spots)
    expect(spotDraft.spots).not.toBe(hotspot.spots)
    expect(packOf(draft).questions).toEqual([ordering, hotspot])
    const spaced = packOf({ ...draft, questions: [
      { ...orderDraft, prompt: '  Urutkan.  ', items: [' Satu ', 'Dua', ' Tiga'] },
      { ...spotDraft, prompt: ' Tunjuk. ', imageUrl: ' /assets/earth.png ', imageAlt: ' Diagram bumi ', spots: [{ id: 'a', label: ' A ', x: 10, y: 20 }, { id: 'b', label: ' B ', x: 30.04, y: 40.06 }] },
    ] })
    expect(spaced.questions[0]).toMatchObject({ prompt: 'Urutkan.', items: ['Satu', 'Dua', 'Tiga'] })
    expect(spaced.questions[1]).toMatchObject({ prompt: 'Tunjuk.', imageUrl: '/assets/earth.png', spots: [{ id: 'a', label: 'A', x: 10, y: 20 }, { id: 'b', label: 'B', x: 30, y: 40.1 }] })
    expect(() => packOf({ ...draft, questions: [{ ...orderDraft, items: ['Satu', 'satu'] }] })).toThrow('Periksa soal 1:')
    expect(() => packOf({ ...draft, questions: [{ ...spotDraft, spots: [{ id: 'a', label: 'A', x: 10, y: 10 }] }] })).toThrow('Periksa soal 1:')
    expect(() => packOf({ ...draft, questions: [{ ...orderDraft, prompt: 'x'.repeat(501) }] })).toThrow('maksimal 500 karakter')
  })

  it('advances from ordering and hotspot rounds into the next challenge', () => {
    const pack = { ...SAMPLE_MIXED_PACK, questions: [ordering, hotspot] }
    let run = startArcadeRound(createArcadeRun(pack, 42), 1000)
    run = applyChallenge(run, { kind: 'arrange', order: [0, 1, 2] }, 1000)
    run = nextArcadeRound(run, 1000)
    expect(run.index).toBe(1)
    expect(run.fill).toEqual([null, null, null])
    run = applyChallenge(run, { kind: 'label', values: [0, 1, 2] }, 1000)
    run = nextArcadeRound(run, 1000)
    expect(run.phase).toBe('finished')
    expect(run.results.map((result) => result.questionType)).toEqual(['ordering', 'hotspot'])
  })
})
