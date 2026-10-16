import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PickASideApiClient } from '../services/pick-a-side-api'
import { PLAY_API_BASE_URL } from '../services/play-api'

describe('Pick A Side Lifecycle API mutations', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('sends ready mutation with command_id and expected_sequence', async () => {
    const client = new PickASideApiClient()
    const mockRes = { public_id: 'match-1', status: 'ready', sequence: 2 }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockRes), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await client.ready('match-1', 'cmd-ready-1', 1)

    expect(res.status).toBe('ready')
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/ready`, expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ command_id: 'cmd-ready-1', expected_sequence: 1 }),
      headers: expect.objectContaining({ 'X-XSRF-TOKEN': '' }),
    }))
  })

  it('sends start and lock mutations for active round', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-1', status: 'playing', sequence: 3 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-1', status: 'playing', sequence: 4 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    await client.start('match-1', 'cmd-start', 2)
    await client.lock('match-1', 1, 'cmd-lock', 3)

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/start`, expect.anything())
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/rounds/1/lock`, expect.anything())
  })

  it('advances reading stages through authoritative commands scoped to the round', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ public_id: 'match-1', sequence: 4 }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    })))
    vi.stubGlobal('fetch', fetchMock)

    await client.showOptions('match-1', 1, 'cmd-options', 3)
    await client.beginChoosing('match-1', 1, 'cmd-choose', 4)

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/rounds/1/show-options`, expect.objectContaining({
      method: 'POST', body: JSON.stringify({ command_id: 'cmd-options', expected_sequence: 3 }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/rounds/1/begin-choosing`, expect.objectContaining({
      method: 'POST', body: JSON.stringify({ command_id: 'cmd-choose', expected_sequence: 4 }),
    }))
  })

  it('sends reveal and next mutations', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-1', status: 'playing', sequence: 5 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ public_id: 'match-1', status: 'playing', sequence: 6 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    await client.reveal('match-1', 1, 'cmd-reveal', 4)
    await client.next('match-1', 'cmd-next', 5)

    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/rounds/1/reveal`, expect.anything())
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/next`, expect.anything())
  })

  it('returns null on 204 No Content during conditional polling', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await client.snapshot('match-1', 7)

    expect(result).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/match-1/snapshot?after_sequence=7`, expect.anything())
  })

  it('fetches anonymous match report', async () => {
    const client = new PickASideApiClient()
    const mockReport = {
      match: { id: 'match-1', status: 'finished', pack: 'English IX', mode: 'survival', question_limit: 5, round_seconds: 8, setup_seconds: 10, duration_seconds: 120, started_at: null, finished_at: null },
      rounds: { total: 5, revealed: 5, skipped: 0 },
      observations: { total_recorded: 5, total_left: 50, total_right: 45, total_survivors: 50 },
      privacy: { personal_names_included: false, media_included: false, submitted_answers_included: false },
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockReport), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const report = await client.report('match-1')

    expect(report.match.status).toBe('finished')
    expect(report.privacy.personal_names_included).toBe(false)
    expect(report.privacy.media_included).toBe(false)
  })
})
