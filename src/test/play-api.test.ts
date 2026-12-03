import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { arcadeApi } from '../services/arcade-api'
import { playApi, PlayApiClient, PlayApiError, PLAY_API_BASE_URL, utiClassLoginUrl } from '../services/play-api'

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('UtiPlay Studio API client', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=csrf-test-value' })
  })

  afterEach(() => {
    vi.useRealTimers()
    playApi.refreshSession()
  })

  it('reads the wrapped session payload and shares one bootstrap request', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      data: { id: 'usr_1', name: 'Guru Test', email: null, status: 'active', identities: [], memberships: [] },
    }))
    vi.stubGlobal('fetch', fetchMock)

    const [first, second] = await Promise.all([client.session(), client.session()])

    expect(first?.name).toBe('Guru Test')
    expect(second?.name).toBe('Guru Test')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/auth/session`, expect.objectContaining({
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    }))
  })

  it('treats a 401 session response as a guest', async () => {
    const client = new PlayApiClient()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'Unauthenticated.' }, 401)))

    await expect(client.session()).resolves.toBeNull()
  })

  it('retries a transient network or 503 failure on initial session and CSRF bootstrap', async () => {
    vi.useFakeTimers()
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse({
        data: { id: 'usr_1', name: 'Guru Test', email: null, status: 'active', identities: [], memberships: [] },
      }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'pk_1', slug: 'pack-1', name: 'Pack 1', status: 'draft' } }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const sessionPromise = client.session()
    await vi.advanceTimersByTimeAsync(1_500)
    await expect(sessionPromise).resolves.toMatchObject({ id: 'usr_1' })

    const createPromise = client.createPack({ name: 'Pack 1' })
    await vi.advanceTimersByTimeAsync(700)
    await expect(createPromise).resolves.toMatchObject({ slug: 'pack-1' })
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it.each([
    { method: 'session' as const, data: { id: 'usr_1', name: 'Guru Test', email: null, status: 'active', identities: [], memberships: [] } },
    { method: 'authProviders' as const, data: { google: true, uticlass: true } },
  ])('allows a slow $method check to finish after the former eight-second limit', async ({ method, data }) => {
    vi.useFakeTimers()
    const client = new PlayApiClient()
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
      const responseTimer = setTimeout(() => resolve(jsonResponse({ data })), 10_000)
      init?.signal?.addEventListener('abort', () => {
        clearTimeout(responseTimer)
        reject(new DOMException('Aborted', 'AbortError'))
      }, { once: true })
    })))

    const check = expect(client[method]()).resolves.toEqual(data)
    await vi.advanceTimersByTimeAsync(10_000)
    await check
    expect(vi.getTimerCount()).toBe(0)
  })

  it('times out a stalled account check at fifteen seconds and allows another attempt', async () => {
    vi.useFakeTimers()
    const client = new PlayApiClient()
    let aborted = false
    const fetchMock = vi.fn()
      .mockImplementationOnce((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted = true
          reject(new DOMException('Aborted', 'AbortError'))
        }, { once: true })
      }))
      .mockResolvedValueOnce(jsonResponse({}, 401))
    vi.stubGlobal('fetch', fetchMock)

    const check = expect(client.session()).rejects.toMatchObject({ status: 0, code: 'UTIPLAY_NETWORK_TIMEOUT' })
    await vi.advanceTimersByTimeAsync(14_999)
    expect(aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await check
    expect(aborted).toBe(true)
    await expect(client.session()).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('bootstraps CSRF before creating a pack and unwraps the resource', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({
        data: { id: 'pk_1', slug: 'latihan-tenses', name: 'Latihan Tenses', status: 'draft' },
      }, 201))
    vi.stubGlobal('fetch', fetchMock)

    const pack = await client.createPack({ name: 'Latihan Tenses' })

    expect(pack.slug).toBe('latihan-tenses')
    expect(fetchMock).toHaveBeenNthCalledWith(1, `${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, expect.objectContaining({
      credentials: 'include',
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(2, `${PLAY_API_BASE_URL}/api/v1/utiplay/pick-a-side/packs`, expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ name: 'Latihan Tenses' }),
      headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'csrf-test-value', 'Content-Type': 'application/json' }),
    }))
  })

  it('loads the public library without authentication', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [{ id: 'pk_9', status: 'published' }] }))
    vi.stubGlobal('fetch', fetchMock)

    const packs = await client.library('public')

    expect(packs).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledWith(
      `${PLAY_API_BASE_URL}/api/v1/utiplay/library?scope=public`,
      expect.objectContaining({ credentials: 'include' }),
    )
  })

  it('allows cached preflight permission for Arcade commands while reads and other writes stay fresh', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockImplementation((url: string) => Promise.resolve(
      url.endsWith('/sanctum/csrf-cookie') ? new Response(null, { status: 204 }) : jsonResponse({ data: {} }),
    ))
    vi.stubGlobal('fetch', fetchMock)
    const action = { command_id: 'same-retry-id', sequence: 2, round: 0, action: 'challenge', command: { type: 'answer', value: true } }

    await client.writeArcade('/runs/run-1/commands', action)
    await client.writeArcade('/runs/run-1/commands', action)
    await client.readArcade('/runs/run-1')
    await client.writeArcade('/catalog/pack-1/runs', { request_id: 'new-run' })
    await client.writeArcade('/packs/pack-1', { revision: 1 }, 'PUT')

    const commands = fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/commands'))
    expect(commands).toHaveLength(2)
    for (const [, init] of commands) expect(init).toMatchObject({
      method: 'POST', cache: 'default', credentials: 'include', body: JSON.stringify(action),
      headers: { 'X-XSRF-TOKEN': 'csrf-test-value', 'Content-Type': 'application/json' },
    })
    const otherRequests = fetchMock.mock.calls.filter(([url]) => !String(url).endsWith('/commands'))
    for (const [, init] of otherRequests) expect(init).toMatchObject({ cache: 'no-store', credentials: 'include' })
  })

  it('sends an Arcade question image as a multipart file', async () => {
    const file = new File([new Uint8Array(53 * 1024)], 'lembar-kerja.png', { type: 'image/png' })
    const path = '/api/v1/utiplay/arcade/images'
    const asset = { id: 'image-1', imageUrl: `${path}/image-1`, bytes: file.size }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: asset }, 201))
    vi.stubGlobal('fetch', fetchMock)

    await expect(arcadeApi.uploadImage(file)).resolves.toEqual(asset)

    const [url, init] = fetchMock.mock.calls[1] as [string, RequestInit]
    const request = new Request(url, init)
    expect(request.url).toBe(`${PLAY_API_BASE_URL}${path}`)
    expect(request.method).toBe('POST')
    expect(request.credentials).toBe('include')
    expect(request.headers.get('X-XSRF-TOKEN')).toBe('csrf-test-value')
    expect(request.headers.get('Content-Type')).toMatch(/^multipart\/form-data; boundary=/)
    const form = await request.formData()
    expect(form.get('image')).toMatchObject({ name: file.name, type: file.type, size: file.size })
  })

  it('times out stalled live Arcade commands at five seconds without automatic retries', async () => {
    vi.useFakeTimers()
    let aborted = 0
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/sanctum/csrf-cookie')) return Promise.resolve(new Response(null, { status: 204 }))
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted++
          reject(new DOMException('Aborted', 'AbortError'))
        }, { once: true })
      })
    })
    vi.stubGlobal('fetch', fetchMock)
    const run = { id: 'run-timeout', sequence: 1, index: 0 } as Parameters<typeof arcadeApi.command>[0]

    const attempt = expect(arcadeApi.command(run, 'challenge', 'cmd-1', { kind: 'truth', value: true })).rejects.toMatchObject({ status: 0, code: 'UTIPLAY_NETWORK_TIMEOUT' })
    await vi.advanceTimersByTimeAsync(4_999)
    expect(aborted).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    await attempt
    expect(aborted).toBe(1)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/commands'))).toHaveLength(1)
  })

  it('surfaces the backend error envelope as a typed failure', async () => {
    const client = new PlayApiClient()
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({
        error: { code: 'pack_not_published', message: 'Minimal 5 soal aktif untuk menerbitkan paket.' },
      }, 422)))

    const failure = await client.publishPack('pk_1').catch((error: unknown) => error)

    expect(failure).toBeInstanceOf(PlayApiError)
    expect((failure as PlayApiError).status).toBe(422)
    expect((failure as PlayApiError).code).toBe('pack_not_published')
  })

  it('points the guest login at the UtiPlay API redirect route', () => {
    expect(utiClassLoginUrl()).toBe(`${PLAY_API_BASE_URL}/auth/uticlass/redirect`)
  })
})
