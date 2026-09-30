import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PickASideApiClient } from '../services/pick-a-side-api'
import { PLAY_API_BASE_URL, PlayApiError } from '../services/play-api'

describe('Pick A Side API client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('fetches active packs from backend', async () => {
    const client = new PickASideApiClient()
    const mockPacks = [
      {
        id: '01K6D7RUNTIMEPACK0000000000',
        slug: 'english-ix-quick-review',
        name: 'English IX - Quick Review',
        description: 'Tinjauan kilat materi Bahasa Inggris Kelas IX.',
        subject: 'Bahasa Inggris',
        grade_level: 'Kelas IX',
        language: 'id-en',
        pilot_ready: true,
        questions_count: 20,
      },
    ]

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ packs: mockPacks }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const packs = await client.packs()

    expect(packs).toHaveLength(1)
    expect(packs[0].slug).toBe('english-ix-quick-review')
    expect(packs[0].questions_count).toBe(20)
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/packs`, expect.objectContaining({
      credentials: 'include',
      cache: 'no-store',
    }))
  })

  it('creates an online match with CSRF protection and config', async () => {
    const client = new PickASideApiClient()

    const mockSnapshot = {
      public_id: 'd9b7f524-7f15-4a25-83e9-cf4d2325c110',
      status: 'setup',
      mode: 'survival',
      question_limit: 5,
      round_seconds: 8,
      observation_enabled: false,
      current_round_sequence: 1,
      sequence: 1,
      expires_at: '2026-09-23T03:00:00.000Z',
      started_at: null,
      finished_at: null,
      pack: {
        slug: 'english-ix-quick-review',
        name: 'English IX - Quick Review',
        subject: 'Bahasa Inggris',
        grade_level: 'Kelas IX',
      },
      current_round: null,
      rounds: [],
    }

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(mockSnapshot), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await client.createMatch({
      command_id: '8b5b08ce-7a5f-4f43-a21a-1cfdfe51ee01',
      pack_slug: 'english-ix-quick-review',
      mode: 'survival',
      question_limit: 5,
      round_seconds: 8,
    })

    expect(result.public_id).toBe('d9b7f524-7f15-4a25-83e9-cf4d2325c110')
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches`, expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        'X-XSRF-TOKEN': '',
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({
        command_id: '8b5b08ce-7a5f-4f43-a21a-1cfdfe51ee01',
        pack_slug: 'english-ix-quick-review',
        mode: 'survival',
        question_limit: 5,
        round_seconds: 8,
      }),
    }))
  })

  it('retrieves match snapshot by public id', async () => {
    const client = new PickASideApiClient()
    const mockSnapshot = {
      public_id: 'test-match-id',
      status: 'ready',
      mode: 'survival',
      question_limit: 5,
      round_seconds: 8,
      observation_enabled: false,
      current_round_sequence: 1,
      sequence: 2,
      expires_at: null,
      started_at: null,
      finished_at: null,
      pack: {
        slug: 'english-ix-quick-review',
        name: 'English IX',
        subject: 'English',
        grade_level: 'IX',
      },
      current_round: null,
      rounds: [],
    }

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockSnapshot), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const snapshot = await client.snapshot('test-match-id')
    expect(snapshot?.public_id).toBe('test-match-id')
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/matches/test-match-id/snapshot`, expect.anything())
  })

  it('converts nested API error responses to PlayApiError', async () => {
    const client = new PickASideApiClient()
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'Anda belum login ke UtiPlay.' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.packs()).rejects.toMatchObject({
      constructor: PlayApiError,
      status: 401,
      code: 'unauthenticated',
      message: 'Anda belum login ke UtiPlay.',
    })
  })
})
