import { describe, expect, it } from 'vitest'
import { computeColumns, getTurn } from '../games/papan-kuis/engine'
import { adaptServerSnapshot } from '../games/papan-kuis/server-adapter'
import type { MysteryBoardSnapshot } from '../services/mystery-board-api'

function makeSnapshot(overrides: Partial<MysteryBoardSnapshot> = {}): MysteryBoardSnapshot {
  const teamCount = overrides.config?.team_count ?? 4
  const tilesPerTeam = overrides.config?.tiles_per_team ?? 5
  const total = teamCount * tilesPerTeam
  const teams = overrides.teams ?? Array.from({ length: teamCount }, (_, i) => ({
    name: `Tim ${i + 1}`,
    color_key: null,
    members: [{ id: `s-${i}-1`, name: `Siswa ${i + 1}A` }, { id: `s-${i}-2`, name: `Siswa ${i + 1}B` }],
  }))

  return {
    id: '01MBTEST000000000000000001',
    title: 'Uji Adaptor Mystery Board',
    class_name: 'VIII A',
    classroom_id: 'cls-8a',
    source_type: 'bank',
    bank: { id: '01BANK', title: 'Bank IPA', subject: 'IPA', version: 1 },
    status: 'active',
    phase: 'pick',
    sequence: 2,
    server_now: 1_700_000_000_000,
    deadline_ms: null,
    remaining_ms: null,
    round: 1,
    config: {
      team_count: teamCount,
      tiles_per_team: tilesPerTeam,
      rounds: 2,
      risk: 'medium',
      bombs_per_team: 1,
      points_per_question: 100,
      wrong_penalty: 0,
      seconds_per_question: 20,
      timing_mode: 'question',
      prefer_hard_bombs: true,
      topic_filter: null,
      ...overrides.config,
    },
    stakes: overrides.stakes ?? {
      normal_correct: 100,
      normal_miss: 0,
      bomb_keep_correct: 150,
      bomb_thrown_correct: 100,
      bomb_miss: -50,
    },
    teams,
    scores: Array.from({ length: teamCount }, () => 0),
    throws_left: Array.from({ length: teamCount }, () => 0),
    correct_time_ms: Array.from({ length: teamCount }, () => 0),
    sd_correct_time_ms: Array.from({ length: teamCount }, () => 0),
    sd_cycle_time_ms: Array.from({ length: teamCount }, () => 0),
    current_turn_index: 0,
    active_tile_id: null,
    active_answering_team: null,
    active_was_bomb: false,
    active_bomb_thrown: false,
    active_player_name: null,
    reserve_remaining: 5,
    round2_bomb_count: 10,
    sd_tied_teams: [],
    sd_cycle_queue: [],
    sd_cycle_cursor: 0,
    tie_resolution: null,
    bomb_difficulty: { requested_hard: 4, hard_assigned: 4, fallback_assigned: 0 },
    tiles: Array.from({ length: total }, (_, idx) => ({
      id: idx + 1,
      number: idx + 1,
      round: 1,
      opened: false,
      owner_team: null,
      thrown_to_team: null,
      kind: null,
      points_delta: null,
    })),
    active_question: null,
    last_result: null,
    history: [],
    standings: teams.map((t, index) => ({
      index,
      team: { index, name: t.name, color_key: null, members: t.members },
      score: 0,
      correct_time_ms: 0,
      sd_time_ms: 0,
      sd_cycle_time_ms: 0,
      rank: 1,
      wins_by: 'score',
    })),
    started_at: '2026-11-29T10:00:00Z',
    finished_at: null,
    created_at: '2026-11-29T10:00:00Z',
    updated_at: '2026-11-29T10:00:00Z',
    expires_at: '2026-12-13T10:00:00Z',
    ...overrides,
  }
}

describe('Mystery Board server-adapter & layout grid', () => {
  it('computes rectangular grid columns cleanly for any dynamic tile count including 24, 36, and 50', () => {
    expect(computeColumns(4)).toBe(2)
    expect(computeColumns(12)).toBe(4)
    expect(computeColumns(20)).toBe(5)
    expect(computeColumns(24)).toBe(6)
    expect(computeColumns(25)).toBe(5)
    expect(computeColumns(30)).toBe(6)
    expect(computeColumns(36)).toBe(6)
    expect(computeColumns(48)).toBe(8)
    expect(computeColumns(50)).toBe(10)
  })

  it('derives the next team member from history without reading stale active_player_name and falls back when team has no members', () => {
    const snapWithStaleName = makeSnapshot({
      current_turn_index: 1,
      active_player_name: 'Siswa 1A',
      history: [
        {
          seq: 1,
          round: 1,
          picker_team: 0,
          answering_team: 0,
          player_name: 'Siswa 1A',
          player_id: null,
          tile_id: 1,
          tile_number: 1,
          kind: 'normal',
          was_bomb: false,
          points_delta: 100,
          is_correct: true,
          timed_out: false,
          remaining_ms: 15000,
          question_id: 'q1',
          prompt: 'P1',
          options: ['A', 'B', 'C', 'D'],
          chosen_index: 0,
          answer: 0,
          explanation: null,
          image_id: null,
        },
        {
          seq: 2,
          round: 1,
          picker_team: 1,
          answering_team: 1,
          player_name: 'Siswa 2A',
          player_id: null,
          tile_id: 2,
          tile_number: 2,
          kind: 'normal',
          was_bomb: false,
          points_delta: 100,
          is_correct: true,
          timed_out: false,
          remaining_ms: 12000,
          question_id: 'q2',
          prompt: 'P2',
          options: ['A', 'B', 'C', 'D'],
          chosen_index: 0,
          answer: 0,
          explanation: null,
          image_id: null,
        },
      ],
    })

    const adapted = adaptServerSnapshot(snapWithStaleName)
    expect(getTurn(adapted.match).player).toBe('Siswa 2B')

    const emptyMembersSnap = makeSnapshot({
      config: {
        team_count: 4,
        tiles_per_team: 6,
        rounds: 1,
        risk: 'easy',
        bombs_per_team: 0,
        points_per_question: 100,
        wrong_penalty: 0,
        seconds_per_question: 20,
        timing_mode: 'question',
        prefer_hard_bombs: false,
        topic_filter: null,
      },
      teams: [
        { name: 'Alfa', members: [] },
        { name: 'Beta', members: [] },
        { name: 'Gamma', members: [] },
        { name: 'Delta', members: [] },
      ],
    })
    const emptyAdapted = adaptServerSnapshot(emptyMembersSnap)
    expect(emptyAdapted.match.config.size).toBe(24)
    expect(getTurn(emptyAdapted.match).player).toBe('Alfa')
    expect(getTurn(emptyAdapted.match).playerIndex).toBe(0)
  })

  it('keeps active question tiles free of premature outcome and answer leak while filtering Round 2 tiles and reversing history', () => {
    const snap = makeSnapshot({
      round: 2,
      phase: 'question',
      current_turn_index: 0,
      active_tile_id: 22,
      active_answering_team: 1,
      active_was_bomb: true,
      active_bomb_thrown: true,
      active_player_name: 'Siswa 2B',
      tiles: [
        { id: 1, number: 1, round: 1, opened: true, owner_team: 0, thrown_to_team: null, kind: 'normal', points_delta: 100 },
        { id: 21, number: 1, round: 2, opened: true, owner_team: 0, thrown_to_team: 1, kind: 'bomb', points_delta: -50 },
        { id: 22, number: 2, round: 2, opened: true, owner_team: 0, thrown_to_team: 1, kind: 'bomb', points_delta: null },
      ],
      active_question: {
        id: 'q22',
        prompt: 'Soal bom 2',
        options: ['A', 'B', 'C', 'D'],
        seconds: 30,
        topic: 'Fisika',
        difficulty: 'hard',
        image_id: 'IMG01',
        image_alt: 'Rangkaian',
        image_url: '/api/v1/utiplay/mystery-board/matches/01MBTEST000000000000000001/media/IMG01',
      },
      history: [
        {
          seq: 1,
          round: 1,
          picker_team: 0,
          answering_team: 0,
          player_name: 'Siswa 1A',
          player_id: null,
          tile_id: 1,
          tile_number: 1,
          kind: 'normal',
          was_bomb: false,
          points_delta: 100,
          is_correct: true,
          timed_out: false,
          remaining_ms: 10000,
          question_id: 'q1',
          prompt: 'Q1',
          options: ['A', 'B'],
          chosen_index: 0,
          answer: 0,
          explanation: null,
          image_id: null,
        },
        {
          seq: 2,
          round: 2,
          picker_team: 0,
          answering_team: 1,
          thrown_from: 0,
          player_name: 'Siswa 2A',
          player_id: null,
          tile_id: 21,
          tile_number: 1,
          kind: 'bomb',
          was_bomb: true,
          points_delta: -50,
          is_correct: false,
          timed_out: false,
          remaining_ms: 0,
          question_id: 'q21',
          prompt: 'Q21',
          options: ['A', 'B'],
          chosen_index: 1,
          answer: 0,
          explanation: null,
          image_id: null,
        },
      ],
    })

    const adapted = adaptServerSnapshot(snap)
    expect(adapted.match.tiles).toHaveLength(2)
    expect(adapted.match.tiles[0].outcome).toMatchObject({ team: 1, thrownFrom: 0, delta: -50, kind: 'wrong' })
    expect(adapted.match.tiles[1].outcome).toBeUndefined()
    expect(adapted.match.tiles[1].question.answer).toBe(-1)
    expect(adapted.activeTileIndex).toBe(1)
    expect(adapted.match.history[0]).toMatchObject({ tile: 0, team: 1, thrownFrom: 0, tileKind: 'bomb', delta: -50 })
    expect(adapted.activeQuestionMeta?.imageUrl).toContain('IMG01')
    expect(adapted.activeQuestionMeta?.thrownFromName).toBe('Tim 1')
  })
})
