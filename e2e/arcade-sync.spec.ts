import { expect, test, type Page } from '@playwright/test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import type { ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const path = API + '/api/v1/utiplay/arcade/runs/sync-run'
const url = '/?game=arcade&view=play&run=sync-run'
const question = { id: 'q1', type: 'true-false' as const, title: 'Bumi', prompt: 'Bumi mengelilingi Matahari.', answer: true, seconds: 300 }

function snapshot(now: number): ArcadeSnapshot {
  return {
    id: 'sync-run', pack_id: 'sync-pack', title: 'Sinkronisasi Arcade', version: 1, ruleset: 'arcade.competitive.v6',
    sequence: 1, index: 0, count: 1, phase: 'playing', server_now: now, deadline: now + 300_000, remaining_ms: 300_000,
    score: 0, results: [], feedback: 'start', question, units: 1, puzzle: null, deck: [], order: [], presentation: {},
    found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
  }
}

async function prepare(page: Page) {
  await mockUi(page)
  await page.clock.install()
  await page.route(API + '/api/v1/utiplay/arcade/catalog/*/leaderboard', route => route.fulfill({
    json: { data: { version: 1, ruleset: 'arcade.competitive.v6', entries: [], me: null } },
  }))
}

test('an idle player uses four fallback reads per minute and stops reading after finishing', async ({ page }) => {
  await prepare(page)
  let reads = 0
  let current = snapshot(Date.now())
  await page.route(path, route => { reads++; return route.fulfill({ json: { data: current } }) })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  expect(reads).toBe(1)
  for (let index = 0; index < 4; index++) {
    await page.clock.runFor(15_050)
    await expect.poll(() => reads).toBe(index + 2)
  }
  current = { ...current, phase: 'finished', deadline: null, server_now: current.server_now + 60_200, review: [question] }
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
  const finishedReads = reads
  await page.clock.runFor(60_000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  expect(reads).toBe(finishedReads)
})

test('a confirmed answer updates immediately and restarts the fallback interval', async ({ page }) => {
  await prepare(page)
  let reads = 0
  let commands = 0
  let current = snapshot(Date.now())
  await page.route(path, route => { reads++; return route.fulfill({ json: { data: current } }) })
  await page.route(path + '/commands', async route => {
    commands++
    const now = await page.evaluate(() => Date.now())
    current = { ...current, phase: 'round-result', sequence: 2, server_now: now, deadline: null, score: 100, feedback: 'complete',
      results: [{ questionId: question.id, questionType: question.type, title: question.title, status: 'complete', found: 1, total: 1, score: 100, remainingMs: 290_000 }] }
    await route.fulfill({ json: { data: current } })
  })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.clock.runFor(10_000)
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
  expect(commands).toBe(1)
  await page.clock.runFor(10_000)
  expect(reads).toBe(1)
  await page.clock.runFor(5100)
  await expect.poll(() => reads).toBe(2)
})

test('the server timeout is fetched at the deadline while details are open', async ({ page }) => {
  await prepare(page)
  const current = snapshot(Date.now())
  current.deadline = current.server_now + 4000
  let reads = 0
  await page.route(path, route => {
    reads++
    const data = reads === 1 ? current : { ...current, phase: 'round-result', deadline: null, feedback: 'timeout',
      results: [{ questionId: question.id, questionType: question.type, title: question.title, status: 'timeout', found: 0, total: 1, score: 0, remainingMs: 0 }] }
    return route.fulfill({ json: { data } })
  })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.clock.runFor(4200)
  await expect(page.getByRole('heading', { name: 'Waktu habis. Terus berjuang!', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(reads).toBe(2)
})

test('a slow snapshot is shared by reconnect events and cannot overwrite a confirmed answer with an error', async ({ page }) => {
  await prepare(page)
  const current = snapshot(Date.now())
  let reads = 0
  let release: () => void = () => {}
  const waiting = new Promise<void>(resolve => { release = resolve })
  await page.route(path, async route => {
    reads++
    if (reads === 1) return route.fulfill({ json: { data: current } })
    await waiting
    await route.abort('connectionfailed')
  })
  await page.route(path + '/commands', route => route.fulfill({ json: { data: { ...current, phase: 'finished', sequence: 2, deadline: null, review: [question] } } }))
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect.poll(() => reads).toBe(2)
  await page.clock.runFor(5000)
  expect(reads).toBe(2)
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
  release()
  await page.clock.runFor(1000)
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('failed reads back off and an online event recovers the saved board immediately', async ({ page }) => {
  await prepare(page)
  const current = snapshot(Date.now())
  let reads = 0
  const requestedAt: number[] = []
  let offline = true
  await page.route(path, async route => {
    requestedAt.push(await page.evaluate(() => Date.now()))
    reads++
    return offline ? route.abort('connectionfailed') : route.fulfill({ json: { data: current } })
  })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Sambungkan kembali', exact: true })).toBeVisible()
  expect(reads).toBe(1)
  for (const [index, delay] of [2000, 4000, 8000, 15_000].entries()) {
    await page.clock.runFor(delay + 200)
    await expect.poll(() => reads).toBe(index + 2)
    expect(requestedAt[index + 1] - requestedAt[index]).toBeGreaterThanOrEqual(delay)
  }
  offline = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(reads).toBe(6)
})

test('a failed command shows a prominent recovery card and auto-retries when online fires', async ({ page }) => {
  await prepare(page)
  const current = snapshot(Date.now())
  const commandIds: string[] = []
  let offline = true
  await page.route(path, route => route.fulfill({ json: { data: current } }))
  await page.route(path + '/commands', async route => {
    const body = route.request().postDataJSON() as { command_id: string }
    commandIds.push(body.command_id)
    if (offline) return route.abort('connectionfailed')
    return route.fulfill({ json: { data: {
      ...current,
      phase: 'round-result',
      sequence: 2,
      deadline: null,
      score: 100,
      feedback: 'complete',
      results: [{ questionId: question.id, questionType: question.type, title: question.title, status: 'complete', found: 1, total: 1, score: 100, remainingMs: 290_000 }],
    } } })
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  const card = page.locator('.ap-network-card')
  await expect(card).toBeVisible()
  await expect(card).toContainText('Koneksi terputus — tindakan belum terkirim')
  await expect(card.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/arcade-network-card-desktop.png' })
  await page.setViewportSize({ width: 360, height: 640 })
  await expect(card.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'test-results/arcade-network-card-mobile.png' })
  expect(commandIds).toHaveLength(1)

  offline = false
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
  await expect(card).toHaveCount(0)
  expect(commandIds).toHaveLength(2)
  expect(commandIds[0]).toBe(commandIds[1])
})

test('an already due Sprint transition is fetched immediately after receiving the snapshot', async ({ page }) => {
  await prepare(page)
  const current = { ...snapshot(Date.now()), phase: 'round-result', autoAdvanceAt: Date.now() - 10 }
  let reads = 0
  await page.route(path, route => {
    reads++
    const data = reads === 1 ? current : { ...current, phase: 'finished', autoAdvanceAt: null, deadline: null, review: [question] }
    return route.fulfill({ json: { data } })
  })
  await page.goto(url)
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
  expect(reads).toBe(2)
})

test('a hidden tab skips fallback reads but still settles a scheduled Sprint finish', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, 'hidden', { value: true }))
  await prepare(page)
  const now = Date.now()
  const current = { ...snapshot(now), phase: 'round-result', autoAdvanceAt: now + 20_000 }
  let reads = 0
  await page.route(path, route => {
    reads++
    const data = reads === 1 ? current : { ...current, phase: 'finished', autoAdvanceAt: null, deadline: null, review: [question] }
    return route.fulfill({ json: { data } })
  })
  await page.goto(url)
  await expect(page.getByText('Lanjut otomatis…', { exact: true })).toBeVisible()
  await page.clock.runFor(15_200)
  expect(reads).toBe(1)
  await page.clock.runFor(5100)
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
  expect(reads).toBe(2)
})

test('Chrome reuses one preflight for ten real API client commands and receives ten fresh results', async ({ page }) => {
  let preflights = 0
  let commands = 0
  const tokens: string[] = []
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5174')
    response.setHeader('Access-Control-Allow-Credentials', 'true')
    response.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'accept, content-type, x-xsrf-token')
    response.setHeader('Access-Control-Max-Age', '600')
    response.setHeader('Cache-Control', 'private, no-store')
    if (request.method === 'OPTIONS') {
      preflights++
      response.writeHead(204).end()
    } else if (request.url?.endsWith('/commands')) {
      commands++
      tokens.push(String(request.headers['x-xsrf-token']))
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ data: { sequence: commands } }))
    } else response.writeHead(204).end()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test API address')
  try {
    // No routing interception here, since it disables the browser cache under test.
    await page.goto('/robots.txt')
    const sequences = await page.evaluate(async base => {
      const modulePath = '/src/services/play-api.ts'
      const { PlayApiClient } = await import(modulePath)
      const nativeFetch = window.fetch.bind(window)
      window.fetch = (input, init) => nativeFetch(base + new URL(String(input)).pathname, init)
      document.cookie = 'XSRF-TOKEN=cors-fixture; path=/'
      const client = new PlayApiClient()
      const results: number[] = []
      try {
        for (let index = 0; index < 10; index++) {
          const response = await client.writeArcade('/runs/cors-run/commands', { command_id: 'command-' + index, sequence: index })
          results.push(response.data.sequence)
        }
      } finally { window.fetch = nativeFetch }
      return results
    }, 'http://127.0.0.1:' + address.port)
    expect(sequences).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(commands).toBe(10)
    expect(preflights).toBe(1)
    expect(tokens).toEqual(Array(10).fill('cors-fixture'))
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  }
})
