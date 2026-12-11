import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playApi } from '../services/play-api'
import { utiverseLaunchUrl } from '../auth/useUtiverseSignIn'

const subject = 'f1751c41-ea9b-40b1-8edf-1a2cec9ac198'

describe('MABA application launch', () => {
  beforeEach(() => {
    const browser: Record<string, unknown> = {
      location: { href: `https://play.utiverse.app/?sso=1&sso_subject=${subject}&pin=T123456` },
      history: { replaceState: vi.fn(), state: null },
    }
    browser.top = browser
    browser.self = browser
    vi.stubGlobal('window', browser)
    vi.spyOn(playApi, 'authProviders').mockResolvedValue({ utiverse: true, google: true, uticlass: true })
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

  it('pins the requested central account and removes launch markers from the return destination', async () => {
    vi.spyOn(playApi, 'session').mockResolvedValue(null)
    const result = new URL((await utiverseLaunchUrl())!)
    expect(result.searchParams.get('expected_subject')).toBe(subject)
    expect(result.searchParams.get('return_to')).toBe('/?pin=T123456')
    expect(result.searchParams.has('sso_subject')).toBe(false)
  })

  it('keeps an existing matching player session', async () => {
    vi.spyOn(playApi, 'session').mockResolvedValue({ id: 'old-player', identities: [
      { provider: 'utiverse', issuer: 'https://id.utiverse.app', subject, email: null },
    ] } as Awaited<ReturnType<typeof playApi.session>>)
    expect(await utiverseLaunchUrl()).toBeNull()
  })

  it('asks before replacing a different UtiPlay account', async () => {
    vi.spyOn(playApi, 'session').mockResolvedValue({ id: 'other-player', identities: [] } as unknown as Awaited<ReturnType<typeof playApi.session>>)
    vi.spyOn(playApi, 'logout')
    const recovery = new URL((await utiverseLaunchUrl())!, 'https://play.utiverse.app')
    expect(recovery.searchParams.get('auth_error')).toBe('utiverse_session_changed')
    expect(recovery.searchParams.get('sso_subject')).toBe(subject)
    expect(recovery.searchParams.get('return_to')).toBe('/?pin=T123456')
    expect(playApi.logout).not.toHaveBeenCalled()
  })
})
