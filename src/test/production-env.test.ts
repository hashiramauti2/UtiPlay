import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const PRODUCTION_API_URL = 'https://api-utiplay.utiverse.app'

describe('production API base URL configuration', () => {
  it('pins VITE_PLAY_API_BASE_URL in .env.production so builds never fall back to localhost', () => {
    const path = resolve(process.cwd(), '.env.production')

    expect(existsSync(path)).toBe(true)

    const value = readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('VITE_PLAY_API_BASE_URL='))

    expect(value).toBe(`VITE_PLAY_API_BASE_URL=${PRODUCTION_API_URL}`)
  })

  it('allows the production API and private realtime project in aligned security policies', () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
    }
    const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]))
    const csp = headers['Content-Security-Policy']
    const apacheConfig = readFileSync(resolve(process.cwd(), 'public', '.htaccess'), 'utf8')
    const apacheCsp = apacheConfig.match(/Content-Security-Policy "([^"]+)"/)?.[1]

    expect(apacheCsp).toBe(csp)
    expect(headers['X-Frame-Options']).toBe('SAMEORIGIN')
    expect(apacheConfig).toContain('Header always set X-Frame-Options "SAMEORIGIN"')
    expect(csp).toContain("frame-ancestors 'self'")
    for (const directive of ['connect-src', 'img-src', 'form-action']) {
      const policy = csp.split(';').find((value) => value.trim().startsWith(`${directive} `))
      expect(policy).toContain(PRODUCTION_API_URL)
      expect(policy).not.toContain('127.0.0.1')
    }
    const connections = csp.split(';').find((value) => value.trim().startsWith('connect-src '))!.trim().split(/\s+/).slice(1)
    expect(connections).toContain('https://jwrbqohvydzsolqtrxnw.supabase.co')
    expect(connections).toContain('wss://jwrbqohvydzsolqtrxnw.supabase.co')
    expect(connections.some((source) => source.includes('*') || source === 'https:' || source === 'wss:')).toBe(false)
  })
})
