import { describe, expect, it } from 'vitest'
import { DEFAULT_ARCADE_MISSION, SAMPLE_MIXED_PACK, validateArcadePack, type ArcadeMissionConfig, type ArcadePack } from '../games/arcade/content'
import { draftOf, packOf } from '../studio/arcade-draft'

const questions = SAMPLE_MIXED_PACK.questions.slice(0, 4)
const stage = (title: string, ids: string[], passing = 80) => ({ id: '', title, instructions: '', seconds: 300, passing_score: passing, question_ids: ids })
const missionOf = (mission: Partial<ArcadeMissionConfig>): ArcadePack => ({
  ...SAMPLE_MIXED_PACK, id: 'mission-test', revision: 1, questions,
  flow: { mode: 'mission', seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 },
  mission: { stages: [stage('Dasar', [questions[0].id, questions[1].id])], attempts_per_stage: null, cooldown_minutes: 0, ...mission },
} as ArcadePack)
const invalid = (mission: Partial<ArcadeMissionConfig>) => () => validateArcadePack(missionOf(mission))

describe('Misi Arcade', () => {
  it('accepts a linear mission and normalizes stage ids and defaults', () => {
    const pack = validateArcadePack(missionOf({ stages: [stage('Dasar', [questions[0].id, questions[1].id]), stage('Lanjut', [questions[2].id, questions[3].id], 75)] }))
    expect(pack.flow?.mode).toBe('mission')
    expect(pack.mission?.stages.map((item) => item.id)).toEqual(['stage-1', 'stage-2'])
    expect(pack.mission?.stages.map((item) => item.title)).toEqual(['Dasar', 'Lanjut'])
    expect(pack.mission?.stages[1].passing_score).toBe(75)
    expect(pack.mission?.attempts_per_stage).toBeNull()
    expect(pack.mission?.cooldown_minutes).toBe(0)
  })

  it('rejects empty, oversized, duplicate and unknown stage configurations', () => {
    expect(invalid({ stages: [] })).toThrow('1–12 tahap')
    expect(invalid({ stages: Array.from({ length: 13 }, (_, i) => stage(`T${i}`, [`${questions[0].id}-${i}`])) })).toThrow('1–12 tahap')
    expect(invalid({ stages: [stage('', [questions[0].id])] })).toThrow('Nama tahap 1')
    expect(invalid({ stages: [stage('x'.repeat(81), [questions[0].id])] })).toThrow('Nama tahap 1')
    expect(invalid({ stages: [stage('A', [])] })).toThrow('minimal satu soal')
    expect(invalid({ stages: [stage('A', ['missing'])] })).toThrow('minimal satu soal')
    expect(invalid({ stages: [stage('A', [questions[0].id]), stage('B', [questions[0].id])] })).toThrow('satu tahap misi')
    expect(invalid({ stages: [{ ...stage('A', [questions[0].id]), passing_score: 0 }] })).toThrow('Ambang lulus tahap 1')
    expect(invalid({ stages: [{ ...stage('A', [questions[0].id]), passing_score: 101 }] })).toThrow('Ambang lulus tahap 1')
    expect(invalid({ stages: [{ ...stage('A', [questions[0].id]), seconds: 9 }] })).toThrow('Waktu tahap 1')
    expect(invalid({ stages: [{ ...stage('A', [questions[0].id]), instructions: 'x'.repeat(301) }] })).toThrow('Petunjuk tahap 1')
    expect(invalid({ attempts_per_stage: 0 })).toThrow('Jumlah percobaan tahap')
    expect(invalid({ attempts_per_stage: 11 })).toThrow('Jumlah percobaan tahap')
    expect(invalid({ cooldown_minutes: -1 })).toThrow('Jeda percobaan')
    expect(invalid({ cooldown_minutes: 1441 })).toThrow('Jeda percobaan')
  })

  it('drops mission configuration when the flow is not a mission', () => {
    const pack = validateArcadePack({ ...missionOf({}), flow: { mode: 'learn', seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 } })
    expect(pack.mission).toBeUndefined()
  })

  it('round-trips through the Studio draft editor', () => {
    const pack = validateArcadePack(missionOf({ stages: [stage('Dasar', [questions[0].id, questions[1].id])], attempts_per_stage: 3, cooldown_minutes: 15 }))
    const built = packOf(draftOf(pack))
    expect(built.flow?.mode).toBe('mission')
    expect(built.mission).toEqual(pack.mission)
    expect(DEFAULT_ARCADE_MISSION).toEqual({ stages: [], attempts_per_stage: null, cooldown_minutes: 0 })
  })
})
