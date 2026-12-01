import { beforeEach, describe, expect, it, vi } from 'vitest'
import { googleLoginUrl, playLoginUrl, PlayApiClient, PLAY_API_BASE_URL, profileSettingsUrl, safeLoginReturnTo, utiClassLinkUrl, utiClassLoginUrl, utiverseLinkUrl, utiverseLoginUrl } from '../services/play-api'

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('Google/member login', () => {
  it('preserves the join PIN through Utiverse and opens linked account settings at the center', () => {
    const url = new URL(utiverseLoginUrl('/join?pin=T123456'))
    expect(url.pathname).toBe('/auth/utiverse/redirect')
    expect(url.searchParams.get('return_to')).toBe('/?pin=T123456&view=join')
    expect(profileSettingsUrl({ id: 'player', name: 'Player', status: 'active', email: null, memberships: [], profile_provider: 'utiverse',
      identities: [{ provider: 'utiverse', issuer: 'https://id.utiverse.app', subject: 'central-id', email: null }] })).toBe('https://account.utiverse.app/account')
  })
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.stubGlobal('document', { cookie: 'XSRF-TOKEN=test-csrf' })
  })

  it.each([null, 'https://evil.test', '//evil.test', '/\\evil.test', '/auth/callback', '/?view=login', '/join?view=login', '/join/../auth/callback', '/join.evil.test', 'javascript:alert(1)'])('rejects unsafe or recursive return destination %s', (value) => {
    expect(safeLoginReturnTo(value)).toBe('/')
  })

  it.each(['/join', '/join?pin=B123456', '/join?pin=L123456', '/join?pin=T123456'])('preserves the shared participant entrance %s through login providers', destination => {
    expect(safeLoginReturnTo(destination)).toBe(destination)
    expect(new URL(playLoginUrl(destination), 'http://127.0.0.1:5174').searchParams.get('return_to')).toBe(destination)
    for (const url of [googleLoginUrl(destination), utiClassLoginUrl(destination)]) {
      const returnTo = new URL(url).searchParams.get('return_to')!
      expect(returnTo).toMatch(/^\/\?/)
      const params = new URLSearchParams(returnTo.split('?')[1])
      expect(params.get('view')).toBe('join')
      expect(params.get('pin')).toBe(new URL(destination, 'http://127.0.0.1:5174').searchParams.get('pin'))
    }
  })

  it('preserves controller join context through the login chooser and Google redirect', () => {
    const destination = '/?view=controller&online=1&match=test&pin=123456'
    const login = new URL(playLoginUrl(destination), 'http://127.0.0.1:5174')
    const google = new URL(googleLoginUrl(destination))

    expect(login.searchParams.get('return_to')).toBe(destination)
    expect(google.searchParams.get('return_to')).toBe(destination)
    expect(google.pathname).toBe('/auth/google/redirect')
  })

  it('builds account linking URLs that keep the current game context', () => {
    const destination = '/?game=arcade&view=studio'
    for (const [url, path] of [[utiverseLinkUrl(destination), '/auth/utiverse/link'], [utiClassLinkUrl(destination), '/auth/uticlass/link']] as const) {
      const parsed = new URL(url)
      expect(parsed.pathname).toBe(path)
      expect(parsed.searchParams.get('return_to')).toBe(destination)
    }
  })

  it('reads provider availability without exposing credentials', async () => {
    const client = new PlayApiClient()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { google: true, uticlass: true } }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.authProviders()).resolves.toEqual({ google: true, uticlass: true })
    expect(fetchMock).toHaveBeenCalledWith(`${PLAY_API_BASE_URL}/api/v1/auth/providers`, expect.objectContaining({ credentials: 'include' }))
  })

  it('logs out using CSRF/session cookies, returns the SSO logout URL, and discards the cached session', async () => {
    const client = new PlayApiClient()
    const session = { id: 'public-user', name: 'Public Player', identities: [{ provider: 'google' }], memberships: [] }
    const logoutUrl = 'https://api.example.test/auth/logout/start?flow=abc'
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ data: session }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ logout_url: logoutUrl }))
      .mockResolvedValueOnce(jsonResponse({}, 401))
    vi.stubGlobal('fetch', fetchMock)
    await client.session()

    await expect(client.logout()).resolves.toBe(logoutUrl)

    await expect(client.session()).resolves.toBeNull()
    expect(fetchMock).toHaveBeenNthCalledWith(3, `${PLAY_API_BASE_URL}/api/v1/auth/session`, expect.objectContaining({
      method: 'DELETE', credentials: 'include', headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'test-csrf' }),
    }))
  })

  it('passes a post-logout destination to the coordinator', async () => {
    const client = new PlayApiClient()
    const logoutUrl = 'https://api.example.test/auth/logout/start?flow=xyz'
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ logout_url: logoutUrl }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(client.logout('/?sso=1&sso_subject=abc')).resolves.toBe(logoutUrl)
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `${PLAY_API_BASE_URL}/api/v1/auth/session?return_to=${encodeURIComponent('/?sso=1&sso_subject=abc')}`,
      expect.objectContaining({ method: 'DELETE' }),
    )
  })
})
