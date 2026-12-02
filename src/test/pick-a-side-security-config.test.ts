import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Pick A Side document security headers', () => {
  it('configures camera policy and a restrictive CSP for Vercel document responses', () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
    }
    const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]))

    expect(headers['Permissions-Policy']).toBe('camera=(self), microphone=(), geolocation=()')
    expect(headers['Content-Security-Policy']).toContain("default-src 'self'")
    expect(headers['Content-Security-Policy']).toContain("connect-src 'self' https://class.utiverse.app")
    expect(headers['Content-Security-Policy']).toContain("media-src 'self' blob:")
    expect(headers['Content-Security-Policy'].split(';').find((value) => value.trim().startsWith('img-src'))).toContain(' https:')
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'self'")
  })

  it('keeps the Apache fallback policy aligned with the Vercel policy', () => {
    const apacheConfig = readFileSync(resolve(process.cwd(), 'public', '.htaccess'), 'utf8')

    expect(apacheConfig).toContain('Permissions-Policy "camera=(self), microphone=(), geolocation=()"')
    expect(apacheConfig).toContain("connect-src 'self' https://class.utiverse.app")
    expect(apacheConfig).toContain("media-src 'self' blob:")
    expect(apacheConfig).toContain('https://api-utiplay.utiverse.app https:;')
    expect(apacheConfig).toContain('X-Frame-Options "SAMEORIGIN"')
  })
})
