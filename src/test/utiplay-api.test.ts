import { beforeEach, describe, expect, it, vi } from 'vitest'
import { playApi, PLAY_API_BASE_URL } from '../services/play-api'
import { createSubmissionId, UtiPlayApiClient } from '../services/utiplay-api'

const API = `${PLAY_API_BASE_URL}/api/v1`

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

function sessionPayload(role: 'admin' | 'teacher' | 'student' | 'member' = 'teacher') {
  return {
    data: {
      id: 'usr_7',
      name: 'Guru Test',
      email: 'guru@test.test',
      status: 'active',
      identities: [],
      memberships: role === 'member' ? [] : [{
        organization: { id: 'org_1', name: 'Sekolah', slug: 'sekolah', type: 'school' },
        role,
        status: 'active',
      }],
    },
  }
}

describe('UtiPlay Word Pull API client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=csrf-test-value' })
    playApi.refreshSession()
  })

  it('reads the UtiPlay session and maps memberships to the role vocabulary', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(sessionPayload('teacher')))
    vi.stubGlobal('fetch', fetchMock)

    const session = await client.session()

    expect(session.authenticated).toBe(true)
    expect(session.session_strategy).toBe('utiplay_first_party_session')
    expect(session.user).toEqual({ id: 'usr_7', name: 'Guru Test', role: 'guru' })
    expect(fetchMock).toHaveBeenCalledWith(`${API}/auth/session`, expect.objectContaining({
      credentials: 'include',
      cache: 'no-store',
    }))
  })

  it('maps student and membership-less sessions to siswa and member roles', async () => {
    const student = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(sessionPayload('student'))))
    await expect(student.session()).resolves.toMatchObject({ user: { role: 'siswa' } })

    playApi.refreshSession()
    const guest = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(sessionPayload('member'))))
    await expect(guest.session()).resolves.toMatchObject({ user: { role: 'member' } })
  })

  it('rejects a guest session with a typed 401 error', async () => {
    const client = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'Unauthenticated.' }, 401)))

    await expect(client.session()).rejects.toEqual(expect.objectContaining({
      status: 401,
      code: 'UNAUTHENTICATED',
    }))
  })

  it('shares one session bootstrap across simultaneous consumers', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(sessionPayload()))
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([client.bootstrapSession(), client.bootstrapSession()])

    expect(first.user.id).toBe('usr_7')
    expect(second.user.id).toBe('usr_7')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('bootstraps session and CSRF before creating a match without sending an answer key', async () => {
    const client = new UtiPlayApiClient()
    const snapshot = {
      protocol_version: 'word-pull.v1',
      match: { id: 'match-1', status: 'lobby', sequence: 1 },
      round: { id: 11, sequence: 1, status: 'queued' },
    }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(sessionPayload()))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse(snapshot, 201))
    vi.stubGlobal('fetch', fetchMock)

    const created = await client.createMatch('starter-picture-words', 5)

    expect(created).toEqual(snapshot)
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${API}/auth/session`, expect.anything())
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, expect.objectContaining({
      credentials: 'include',
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${API}/utiplay/matches`, expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ pack_slug: 'starter-picture-words', target_pulls: 5 }),
      headers: expect.objectContaining({
        'X-XSRF-TOKEN': 'csrf-test-value',
        'Content-Type': 'application/json',
      }),
    }))
    expect(JSON.stringify(created)).not.toMatch(/answer|alias|canonical/)
  })

  it('loads teacher packs and a privacy-safe match report', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(sessionPayload()))
      .mockResolvedValueOnce(jsonResponse({
        packs: [{
          slug: 'starter-picture-words',
          name: 'Starter Picture Words',
          description: null,
          source: 'system',
          prompt_count: 20,
          visual_ready_count: 20,
          pilot_ready: true,
        }],
      }))
      .mockResolvedValueOnce(jsonResponse({
        match: { id: 'match-1', status: 'finished', pack: 'Starter Picture Words', winner_team: 'aurora', target_pulls: 5, setup_seconds: 30, duration_seconds: 180, started_at: null, finished_at: null },
        rounds: { total: 6, correct: 5, timeout: 1 },
        attempts: { total: 8, accepted: 5, wrong: 2, late: 1 },
        teams: [],
        privacy: { personal_names_included: false, submitted_answers_included: false },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const packs = await client.packs()
    const report = await client.report('match-1')

    expect(packs[0].prompt_count).toBe(20)
    expect(report.attempts.wrong).toBe(2)
    expect(report.privacy.personal_names_included).toBe(false)
    expect(fetchMock.mock.calls[1][0]).toBe(`${API}/utiplay/packs`)
    expect(fetchMock.mock.calls[2][0]).toBe(`${API}/utiplay/matches/match-1/report`)
  })

  it('submits an attempt with the round id, sequence and supplied submission id', async () => {
    const client = new UtiPlayApiClient()
    const submissionId = '11111111-1111-4111-8111-111111111111'
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(sessionPayload()))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({
        attempt: { submission_id: submissionId, result: 'accepted', submitted_at: '2026-09-29T00:00:00Z' },
        snapshot: { protocol_version: 'word-pull.v1' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await client.attempt('match-1', 4, 2, 'apple', submissionId)

    expect(result.attempt.result).toBe('accepted')
    expect(fetchMock.mock.calls[2][0]).toBe(`${API}/utiplay/matches/match-1/rounds/4/attempts`)
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
      submission_id: submissionId,
      round_sequence: 2,
      answer: 'apple',
    })
  })

  it('accepts an unchanged snapshot response without parsing an empty body', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      status: 204,
      headers: { 'X-UtiPlay-Sequence': '4' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.snapshot('match-1', 4)).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(`${API}/utiplay/matches/match-1/snapshot?after_sequence=4`, expect.anything())
  })

  it('turns API failures into a typed state error', async () => {
    const client = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({
      error: { code: 'UTIPLAY_STATE_CONFLICT', message: 'Tim masih berada dalam cooldown.' },
    }, 409)))

    await expect(client.snapshot('match-1')).rejects.toEqual(expect.objectContaining({
      status: 409,
      code: 'UTIPLAY_STATE_CONFLICT',
    }))
  })

  it('turns a slow aborted request into a retryable timeout error', async () => {
    vi.useFakeTimers()
    const client = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    })))

    const request = client.snapshot('match-slow')
    const assertion = expect(request).rejects.toEqual(expect.objectContaining({
      status: 0,
      code: 'UTIPLAY_NETWORK_TIMEOUT',
    }))
    await vi.advanceTimersByTimeAsync(8000)

    await assertion
    vi.useRealTimers()
  })

  it('retries transient initial pack reads without changing single-shot snapshot failure', async () => {
    vi.useFakeTimers()
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(sessionPayload()))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse({ packs: [{ slug: 'starter', name: 'Starter', description: null, source: 'system', prompt_count: 5, visual_ready_count: 5, pilot_ready: true }] }))
    vi.stubGlobal('fetch', fetchMock)

    const packsPromise = client.packs()
    await vi.advanceTimersByTimeAsync(1_200)
    await expect(packsPromise).resolves.toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('turns an unreachable backend into a UtiPlay connection error', async () => {
    const client = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(client.snapshot('match-1')).rejects.toEqual(expect.objectContaining({
      status: 0,
      code: 'UTIPLAY_NETWORK_ERROR',
      message: expect.stringContaining('Backend UtiPlay'),
    }))
  })

  it('creates a backend-compatible UUID submission id', () => {
    expect(createSubmissionId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})
