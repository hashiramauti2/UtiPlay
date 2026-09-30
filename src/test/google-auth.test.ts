import { beforeEach, describe, expect, it, vi } from 'vitest'
import { googleLoginUrl, playLoginUrl, PlayApiClient, PLAY_API_BASE_URL, safeLoginReturnTo } from '../services/play-api'

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('Google/member login', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=test-csrf' })
  })

  it.each([null, 'https://evil.test', '//evil.test', '/\\evil.test', '/auth/callback', '/?view=login', 'javascript:alert(1)'])('rejects unsafe or recursive return destination %s', (value) => {
    expect(safeLoginReturnTo(value)).toBe('/')
  })

  it('preserves controller join context through the login chooser and Google redirect', () => {
    const destination = '/?view=controller&online=1&match=test&pin=123456'
    const login = new URL(playLoginUrl(destination), 'http://127.0.0.1:5174')
    const google = new URL(googleLoginUrl(destination))

    expect(login.searchParams.get('return_to')).toBe(destination)
    expect(google.searchParams.get('return_to')).toBe(destination)
    expect(google.pathname).toBe('/auth/google/redirect')
  })

  it('reads provider availability without exposing credentials', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { google: true, uticlass: true } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.authProviders()).resolves.toEqual({ google: true, uticlass: true })
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/auth/providers`, expect.objectContaining({ credentials: 'include' }))
  })

  it('logs out using CSRF/session cookies and discards cached authenticated session', async () => {
    const client = new PlayApiClient()
    const session = { id: 'public-user', name: 'Public Player', identities: [{ provider: 'google' }], memberships: [] }
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: session }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({}, 401))
    vi.stubGlobal('fetch', fetchMock)
    await client.session()

    await client.logout()

    await expect(client.session()).resolves.toBeNull()
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${PLAY_API_BASE_URL}/api/v1/auth/session`, expect.objectContaining({
      method: 'DELETE', credentials: 'include', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'test-csrf' }),
    }))
  })
})
