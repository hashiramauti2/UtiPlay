import { describe, expect, it } from 'vitest'
import { readBankRecovery } from '../studio/bank-draft'
import { mysteryBoardApi, type MysteryBoardConfigInput } from '../services/mystery-board-api'

describe('QuestionBank recovery draft & Mystery Board API helpers', () => {
  it('keeps backwards compatibility with recovery drafts with and without visibility', () => {
    const legacyRaw = JSON.stringify({
      version: 1,
      baseRevision: 2,
      savedAt: Date.now() - 1000,
      writer: 'tab-1',
      data: {
        title: 'Bank Lama',
        subject: 'IPA',
        requiresLogin: false,
        selected: 'q1',
        questions: [
          {
            id: 'q1',
            type: 'multiple-choice',
            prompt: 'Soal 1?',
            options: ['A', 'B', 'C', 'D'],
            answer: 0,
            seconds: 30,
            topic: 'Umum',
            difficulty: 'medium',
          },
        ],
      },
    })

    expect(readBankRecovery(legacyRaw)).not.toBeNull()

    const publicRaw = JSON.stringify({
      ...JSON.parse(legacyRaw),
      data: { ...JSON.parse(legacyRaw).data, visibility: 'public' },
    })
    expect(readBankRecovery(publicRaw)?.data.visibility).toBe('public')

    const invalidVisibilityRaw = JSON.stringify({
      ...JSON.parse(legacyRaw),
      data: { ...JSON.parse(legacyRaw).data, visibility: 'secret' },
    })
    expect(readBankRecovery(invalidVisibilityRaw)).toBeNull()
  })

  it('builds consistent report CSV and media URLs and typed config payload', () => {
    const cfg: MysteryBoardConfigInput = {
      team_count: 3,
      tiles_per_team: 3,
      rounds: 2,
      risk: 'medium',
      bombs_per_team: 1,
      points_per_question: 100,
      wrong_penalty: 0,
      seconds_per_question: 20,
      timing_mode: 'question',
      prefer_hard_bombs: true,
      topic_filter: null,
    }
    expect(cfg.team_count * cfg.tiles_per_team * 2).toBe(18)
    expect(mysteryBoardApi.reportCsvUrl('01MATCH')).toContain('/api/v1/utiplay/mystery-board/matches/01MATCH/report?format=csv')
    expect(mysteryBoardApi.mediaUrl('/api/v1/utiplay/mystery-board/matches/01MATCH/media/01ASSET')).toContain('01ASSET')
    expect(mysteryBoardApi.mediaUrl(null)).toBeNull()
  })
})
