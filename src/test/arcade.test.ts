import { afterEach, describe, expect, it, vi } from 'vitest'
import { SAMPLE_ARCADE_PACK, createArcadeRun, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, selectArcadeWord, startArcadeRound, tickArcade, validateArcadePack, type ArcadeRun } from '../games/arcade/engine'
import { deleteArcadeDraft, loadArcadeDrafts, saveArcadeDraft } from '../games/arcade/drafts'

function find(run: ArcadeRun, index: number, now: number) {
  const { cells } = run.puzzles[run.index]!.placements[index]
  return selectArcadeWord(run, cells[0], cells.at(-1)!, now)
}
const fresh = () => startArcadeRound(createArcadeRun(SAMPLE_ARCADE_PACK, 42), 1000)
afterEach(() => vi.unstubAllGlobals())

describe('Arcade practice run', () => {
  it('prepares every board before the clock starts and can reproduce the recorded seed', () => {
    const run = createArcadeRun(SAMPLE_ARCADE_PACK, 42)
    expect(run.puzzles).toHaveLength(3)
    expect(tickArcade(run, 1_000_000)).toBe(run)
    expect(remainingTime(run, 1_000_000)).toBe(30_000)
    expect(createArcadeRun(SAMPLE_ARCADE_PACK, 42).puzzles).toEqual(run.puzzles)
    expect(createArcadeRun(SAMPLE_ARCADE_PACK, 43).puzzles).not.toEqual(run.puzzles)
  })
  it('earns ten seconds once per word, including when the same word is selected backwards', () => {
    const run = find(fresh(), 0, 2000)
    expect(remainingTime(run, 2000)).toBe(39_000)
    expect(find(run, 0, 2001)).toBe(run)
    const { cells } = run.puzzles[0]!.placements[0]
    expect(selectArcadeWord(run, cells.at(-1)!, cells[0], 2002)).toBe(run)
    expect(run.events.filter((event) => event.type === 'found')).toHaveLength(1)
  })
  it('awards the last word bonus before calculating a completion score with whole seconds', () => {
    let run = fresh()
    for (let i = 0; i < 3; i++) run = find(run, i, 2500)
    expect(run.phase).toBe('round-result')
    expect(run.results[0]).toMatchObject({ status: 'complete', remainingMs: 58_500, score: 680, found: 3 })
    expect(find(run, 0, 3000)).toBe(run)
  })
  it('retains partial credit at timeout without accepting a late or exact-deadline word', () => {
    const run = find(fresh(), 0, 2000)
    const expired = find(run, 1, run.deadline!)
    expect(expired.results[0]).toMatchObject({ status: 'timeout', found: 1, total: 3, score: 33, remainingMs: 0 })
    expect(tickArcade(expired, 100_000)).toBe(expired)
    expect(expired.events.filter((event) => event.type === 'timeout')).toHaveLength(1)
  })
  it('rejects a non-word selection and does not add time or events', () => {
    const run = fresh()
    expect(selectArcadeWord(run, { row: -1, col: 0 }, { row: 0, col: 0 }, 2000)).toBe(run)
  })
  it('does not let a pause rescue an expired round', () => {
    const run = pauseArcade(fresh(), 31_000)
    expect(run.phase).toBe('round-result')
    expect(run.results[0].score).toBe(0)
    expect(resumeArcade(run, 40_000)).toBe(run)
  })
  it('freezes a practice clock during pause and preserves found words on resume', () => {
    const run = pauseArcade(find(fresh(), 0, 2000), 3000)
    expect(run.phase).toBe('paused')
    expect(remainingTime(run, 99_000)).toBe(38_000)
    expect(find(run, 1, 99_000)).toBe(run)
    const resumed = resumeArcade(run, 100_000)
    expect(remainingTime(resumed, 102_000)).toBe(36_000)
    expect(resumed.found).toEqual(run.found)
  })
  it('moves through all three boards with independent clocks and exactly one result per board', () => {
    let run = fresh()
    for (let i = 0; i < 3; i++) {
      expect(run.index).toBe(i)
      expect(run.found).toEqual([])
      run = tickArcade(run, run.deadline!)
      expect(run.results).toHaveLength(i + 1)
      run = nextArcadeRound(run, 100_000 + i * 100_000)
      if (i < 2) expect(remainingTime(run, 100_000 + i * 100_000)).toBe(30_000)
    }
    expect(run.phase).toBe('finished')
    expect(nextArcadeRound(run, 1_000_000)).toBe(run)
    expect(run.events.map((event) => event.sequence)).toEqual(run.events.map((_, index) => index + 1))
    expect(createArcadeRun(SAMPLE_ARCADE_PACK, 42).results).toEqual([])
  })
  it('normalizes content and rejects duplicate words, duplicate question IDs and unsupported types', () => {
    const normalized = validateArcadePack({ ...SAMPLE_ARCADE_PACK, questions: [{ ...SAMPLE_ARCADE_PACK.questions[0], words: ['hutan', 'laut', 'bumi'] }] })
    expect(normalized.questions[0]).toMatchObject({ words: ['HUTAN', 'LAUT', 'BUMI'] })
    expect(() => validateArcadePack({ ...SAMPLE_ARCADE_PACK, questions: [SAMPLE_ARCADE_PACK.questions[0], SAMPLE_ARCADE_PACK.questions[0]] })).toThrow('soal 2')
    expect(() => validateArcadePack({ ...SAMPLE_ARCADE_PACK, questions: [{ ...SAMPLE_ARCADE_PACK.questions[0], words: ['BUMI', 'BUMI', 'LAUT'] }] })).toThrow('kata yang sama')
    expect(() => validateArcadePack({ ...SAMPLE_ARCADE_PACK, questions: [{ ...SAMPLE_ARCADE_PACK.questions[0], type: 'memory' }] })).toThrow('soal 1')
  })
})

describe('account-scoped local practice drafts', () => {
  function storage() {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) })
    return data
  }
  it('retains exact content and increases revisions without crossing accounts', () => {
    storage()
    saveArcadeDraft('teacher-a', SAMPLE_ARCADE_PACK)
    const saved = saveArcadeDraft('teacher-a', { ...SAMPLE_ARCADE_PACK, title: 'Latihan baru' })
    expect(saved.revision).toBe(2)
    expect(loadArcadeDrafts('teacher-a')).toEqual([saved])
    expect(loadArcadeDrafts('teacher-b')).toEqual([])
    deleteArcadeDraft('teacher-a', saved.id)
    expect(loadArcadeDrafts('teacher-a')).toEqual([])
  })
  it('does not overwrite unreadable saved data', () => {
    const data = storage()
    data.set('utiplay.arcade.drafts.v1.teacher', '{broken')
    expect(() => saveArcadeDraft('teacher', SAMPLE_ARCADE_PACK)).toThrow('tidak ditimpa')
    expect(data.get('utiplay.arcade.drafts.v1.teacher')).toBe('{broken')
  })
})
