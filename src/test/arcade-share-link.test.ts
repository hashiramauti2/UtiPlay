import { describe, expect, it } from 'vitest'
import { arcadeChallengePath } from '../services/arcade-api'
import { playLoginUrl, safeLoginReturnTo, utiClassLoginUrl } from '../services/play-api'

describe('arcadeChallengePath and short link auth return_to', () => {
  it('uses /a/<code> when short_code is valid and falls back to query path otherwise', () => {
    expect(arcadeChallengePath('01JPACK1234567890ABCDEFGHJK', 'k7m9x2p')).toBe('/a/k7m9x2p')
    expect(arcadeChallengePath('01JPACK1234567890ABCDEFGHJK', 'K7M9X2P')).toBe('/a/k7m9x2p')
    expect(arcadeChallengePath('01JPACK1234567890ABCDEFGHJK', null)).toBe('/?game=arcade&view=play&pack=01JPACK1234567890ABCDEFGHJK')
    expect(arcadeChallengePath('01JPACK1234567890ABCDEFGHJK', '../bad')).toBe('/?game=arcade&view=play&pack=01JPACK1234567890ABCDEFGHJK')
  })

  it('keeps /a/<code> safe in playLoginUrl and translates it for backend OAuth providers', () => {
    expect(safeLoginReturnTo('/a/k7m9x2p')).toBe('/a/k7m9x2p')
    expect(safeLoginReturnTo('/a/bad/nested')).toBe('/')
    expect(playLoginUrl('/a/k7m9x2p')).toBe('/?view=login&return_to=%2Fa%2Fk7m9x2p')

    const redirect = new URL(utiClassLoginUrl('/a/k7m9x2p'))
    expect(redirect.searchParams.get('return_to')).toBe('/?game=arcade&view=play&pack=k7m9x2p')
  })
})
