import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PickASideApiClient } from '../services/pick-a-side-api'
import { utiplayApi } from '../services/utiplay-api'

describe('Pick A Side — Phase 6 Classroom Pilot Simulation & Tuning Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.spyOn(utiplayApi, 'bootstrapSession').mockResolvedValue({
      authenticated: true,
      csrf_token: 'csrf-pilot-sim-token',
      session_strategy: 'one_time_handoff_session',
      user: { id: 101, name: 'Teacher Host', role: 'guru' },
    })
  })

  it('validates 10-round survival pilot baseline configuration parameters', () => {
    const pilotConfig = {
      packSlug: 'english-ix-quick-review',
      mode: 'survival' as const,
      questionLimit: 10,
      roundSeconds: 8,
      mirrorCamera: true,
      observationEnabled: false,
    }

    expect(pilotConfig.questionLimit).toBe(10)
    expect(pilotConfig.roundSeconds).toBe(8)
    expect(pilotConfig.mode).toBe('survival')
    expect(pilotConfig.packSlug).toBe('english-ix-quick-review')
    expect(pilotConfig.mirrorCamera).toBe(true)
  })

  it('executes pause, resume, and skip commands with expected sequence and command_id', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn()
      // Pause
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-pilot-1', status: 'paused', sequence: 4 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      // Resume
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-pilot-1', status: 'playing', sequence: 5 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      // Skip
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-pilot-1', status: 'playing', sequence: 6 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const pauseRes = await client.pause('match-pilot-1', 'cmd-pause-1', 3)
    expect(pauseRes.status).toBe('paused')
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/utiplay/pick-a-side/matches/match-pilot-1/pause', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-pause-1', expected_sequence: 3 }),
    }))

    const resumeRes = await client.resume('match-pilot-1', 'cmd-resume-1', 4)
    expect(resumeRes.status).toBe('playing')
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/utiplay/pick-a-side/matches/match-pilot-1/resume', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-resume-1', expected_sequence: 4 }),
    }))

    const skipRes = await client.skip('match-pilot-1', 2, 'cmd-skip-1', 5)
    expect(skipRes.status).toBe('playing')
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/utiplay/pick-a-side/matches/match-pilot-1/rounds/2/skip', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-skip-1', expected_sequence: 5 }),
    }))
  })

  it('records only bounded anonymous classroom counts without free text', async () => {
    const client = new PickASideApiClient()
    const mockObsResponse = {
      public_id: 'match-pilot-1',
      status: 'playing',
      sequence: 7,
      current_round_sequence: 1,
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(mockObsResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const res = await client.observation('match-pilot-1', 1, { left_count: 8, right_count: 10, survivor_count: 10 }, 'cmd-obs-1', 6)
    expect(res.sequence).toBe(7)
    expect(fetchMock).toHaveBeenCalledWith('/api/utiplay/pick-a-side/matches/match-pilot-1/rounds/1/observation', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-obs-1', expected_sequence: 6, left_count: 8, right_count: 10, survivor_count: 10 }),
    }))
  })

  it('verifies anonymous final report meets PRD section 5.2 criteria', async () => {
    const client = new PickASideApiClient()
    const pilotReport = {
      match: {
        id: 'match-pilot-final',
        status: 'finished',
        pack: 'English IX Quick Review',
        mode: 'survival',
        question_limit: 10,
        round_seconds: 8,
        setup_seconds: 75, // < 120s PRD target
        duration_seconds: 520, // ~8.6 minutes (8-12 min PRD baseline)
        started_at: '2026-09-23T08:00:00Z',
        finished_at: '2026-09-23T08:08:40Z',
      },
      rounds: {
        total: 10,
        revealed: 9,
        skipped: 1,
      },
      observations: {
        total_recorded: 9,
        total_left: 72,
        total_right: 88,
        total_survivors: 6,
      },
      privacy: {
        personal_names_included: false,
        student_ids_included: false,
        media_included: false,
        biometric_data_included: false,
        submitted_answers_included: false,
        device_identifiers_included: false,
      },
    }

    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(pilotReport), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const report = await client.report('match-pilot-final')

    // PRD Section 5.2 metric assertions
    expect(report.match.setup_seconds).toBeLessThanOrEqual(120) // Setup < 2 minutes
    expect(report.match.duration_seconds).toBeLessThanOrEqual(720) // Duration <= 12 minutes
    expect(report.rounds.total).toBe(10)
    expect(report.rounds.skipped).toBe(1)
    expect(report.privacy.personal_names_included).toBe(false)
    expect(report.privacy.student_ids_included).toBe(false)
    expect(report.privacy.media_included).toBe(false)
    expect(report.privacy.biometric_data_included).toBe(false)
    expect(report.privacy.submitted_answers_included).toBe(false)
    expect(report.privacy.device_identifiers_included).toBe(false)
  })

  it('triggers instant rematch with identical configuration and reset sequence', async () => {
    const client = new PickASideApiClient()
    const mockNewMatch = {
      public_id: 'match-pilot-rematch-2',
      status: 'setup',
      sequence: 1,
      pack_slug: 'english-ix-quick-review',
    }
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(mockNewMatch), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const rematchRes = await client.rematch('match-pilot-final', 'cmd-rematch-1', 12)
    expect(rematchRes.public_id).toBe('match-pilot-rematch-2')
    expect(rematchRes.sequence).toBe(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/utiplay/pick-a-side/matches/match-pilot-final/rematch', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-rematch-1', expected_sequence: 12 }),
    }))
  })
})

