import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const PRODUCTION_API_URL = 'https://api-play.utiverse.app'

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

  it('allows the production API origin in the Vercel CSP connect-src', () => {
    const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
      headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
    }
    const headers = Object.fromEntries(config.headers[0].headers.map(({ key, value }) => [key, value]))
    const connectSrc = headers['Content-Security-Policy'].match(/connect-src[^;]*/)?.[0] ?? ''

    expect(connectSrc).toContain(PRODUCTION_API_URL)
    expect(connectSrc).not.toContain('127.0.0.1')
  })
})
