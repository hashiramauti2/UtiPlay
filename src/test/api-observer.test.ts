import { describe, expect, it } from 'vitest'
import { classifyApiFailure } from '../services/api-observer'

describe('classifyApiFailure', () => {
  it('separates never-arrived requests from server failures', () => {
    expect(classifyApiFailure(null, false)).toBe('network')
    expect(classifyApiFailure(null, true)).toBe('timeout')
    expect(classifyApiFailure(503, false)).toBe('server')
    expect(classifyApiFailure(429, false)).toBe('rate_limit')
    expect(classifyApiFailure(401, false)).toBe('auth')
    expect(classifyApiFailure(422, false)).toBe('client')
  })
})
