import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSubmissionId, UtiPlayApiClient } from '../services/utiplay-api'

describe('UtiPlay API client', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('uses the existing UtiClass session with credentials', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      authenticated: true,
      csrf_token: 'csrf-test',
      session_strategy: 'one_time_handoff_session',
      user: { id: 7, name: 'Guru Test', role: 'guru' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const session = await client.session()

    expect(session.user.role).toBe('guru')
    expect(fetchMock).toHaveBeenCalledWith('/api/utiplay/session', expect.objectContaining({
      credentials: 'include',
      cache: 'no-store',
    }))
  })

  it('creates a backend-compatible UUID submission id', () => {
    expect(createSubmissionId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('shares one handoff exchange across simultaneous session consumers', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      authenticated: true,
      csrf_token: 'csrf-test',
      session_strategy: 'one_time_handoff_session',
      user: { id: 7, name: 'Guru Test', role: 'guru' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([
      client.bootstrapSession('one-time-code'),
      client.bootstrapSession('one-time-code'),
    ])

    expect(first.user.id).toBe(7)
    expect(second.user.id).toBe(7)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/api/utiplay/session/exchange', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ handoff: 'one-time-code' }),
    }))
  })

  it('sends CSRF and never needs an answer key to create a match', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        authenticated: true,
        csrf_token: 'csrf-test',
        session_strategy: 'one_time_handoff_session',
        user: { id: 7, name: 'Guru Test', role: 'guru' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ match: { id: 'match-1' } }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }))
    vi.stubGlobal('fetch', fetchMock)

    await client.createMatch('starter-picture-words', 5)

    const [, request] = fetchMock.mock.calls[1]
    expect(request.credentials).toBe('include')
    expect(request.headers['X-CSRF-TOKEN']).toBe('csrf-test')
    expect(JSON.parse(request.body)).toEqual({ pack_slug: 'starter-picture-words', target_pulls: 5 })
  })

  it('loads teacher packs and a privacy-safe match report', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        authenticated: true,
        csrf_token: 'csrf-test',
        session_strategy: 'one_time_handoff_session',
        user: { id: 7, name: 'Guru Test', role: 'guru' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ packs: [{
        slug: 'starter-picture-words', name: 'Starter Picture Words', description: null,
        prompt_count: 20, visual_ready_count: 0, pilot_ready: false,
      }] }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        match: { id: 'match-1', status: 'finished', pack: 'Starter Picture Words', winner_team: 'aurora', target_pulls: 5, setup_seconds: 30, duration_seconds: 180, started_at: null, finished_at: null },
        rounds: { total: 6, correct: 5, timeout: 1 },
        attempts: { total: 8, accepted: 5, wrong: 2, late: 1 },
        teams: [],
        privacy: { personal_names_included: false, submitted_answers_included: false },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const packs = await client.packs()
    const report = await client.report('match-1')

    expect(packs[0].prompt_count).toBe(20)
    expect(report.attempts.wrong).toBe(2)
    expect(report.privacy.personal_names_included).toBe(false)
    expect(fetchMock.mock.calls[1][0]).toBe('/api/utiplay/packs')
    expect(fetchMock.mock.calls[2][0]).toBe('/api/utiplay/matches/match-1/report')
  })

  it('turns API failures into a typed state error', async () => {
    const client = new UtiPlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      message: 'Tim masih berada dalam cooldown.',
      code: 'UTIPLAY_STATE_CONFLICT',
    }), { status: 409, headers: { 'Content-Type': 'application/json' } })))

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

  it('reuses a supplied submission id for a safe attempt retry', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        authenticated: true,
        csrf_token: 'csrf-test',
        session_strategy: 'one_time_handoff_session',
        user: { id: 7, name: 'Guru Test', role: 'guru' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        attempt: { submission_id: '11111111-1111-4111-8111-111111111111', result: 'accepted', submitted_at: '2026-08-29T00:00:00Z' },
        snapshot: {},
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    await client.attempt('match-1', 4, 2, 'apple', '11111111-1111-4111-8111-111111111111')

    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual(expect.objectContaining({
      submission_id: '11111111-1111-4111-8111-111111111111',
      round_sequence: 2,
      answer: 'apple',
    }))
  })

  it('accepts an unchanged snapshot response without parsing an empty body', async () => {
    const client = new UtiPlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      status: 204,
      headers: { 'X-UtiPlay-Sequence': '4' },
    }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.snapshot('match-1', 4)).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/utiplay/matches/match-1/snapshot?after_sequence=4', expect.anything())
  })
})
