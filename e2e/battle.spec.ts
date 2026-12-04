import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { LiveSnapshot } from '../src/services/live-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; battle_pack_id: string; tokens: Record<string, string> }
const fixture = process.env.LIVE_API_FIXTURE ? JSON.parse(readFileSync(process.env.LIVE_API_FIXTURE, 'utf8')) as Fixture : null
async function connect(page: Page, role: string) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens[role] } }))
}
async function call(request: APIRequestContext, role: string, path: string, data?: unknown) {
  const options = { headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' }, data }
  const response = data === undefined ? await request.get(fixture!.api + '/api/v1/utiplay/rooms' + path, options) : await request.post(fixture!.api + '/api/v1/utiplay/rooms' + path, options)
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as LiveSnapshot
}
test('guest Battle link preserves the PIN for login', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/?game=battle&pin=B123456')
  await expect(page).toHaveURL('http://127.0.0.1:5174/join?pin=B123456')
  await expect(page.getByLabel('PIN room', { exact: true })).toHaveValue('B123456')
  await page.getByRole('button', { name: 'Masuk & gabung Battle', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Masuk atau daftar', exact: true })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe('/join?pin=B123456')
})

for (const width of [320, 1280]) test(`Battle guide explains room choices and supports keyboard at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 720 })
  await mockUi(page, 'guest')
  await page.goto('/?game=battle')
  const guide = page.getByRole('button', { name: 'Panduan Battle', exact: true })
  await guide.click()
  const dialog = page.getByRole('dialog', { name: 'Panduan Battle', exact: true })
  await expect(dialog.getByRole('heading', { name: '1. Room private · main dengan teman', exact: true })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: '2. Cari lawan otomatis', exact: true })).toBeVisible()
  await expect(dialog).toContainText('Room pencarian otomatis tidak menerima pemain lewat PIN.')
  await expect(dialog).toContainText('Pembahasan langsung terbuka saat keduanya sudah menjawab')
  expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await page.screenshot({ path: `test-results/battle-guide-${width}.png` })
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(guide).toBeFocused()
})

for (const kind of ['private', 'queue'] as const) test(`Battle ${kind} lobby shows the appropriate invitation`, async ({ page }) => {
  const room: LiveSnapshot = {
    id: 'battle-room', pin: 'B123456', mode: kind === 'queue' ? 'battle-public' : 'battle-private', ruleset: 'battle-private.v1',
    title: 'Paket Battle', role: 'participant', creator: true, lobby_kind: kind, match_level: 'standard',
    status: 'lobby', round_phase: 'waiting', round: 0, count: 3, sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null,
    capacity: 2, question: null, answered_count: 0, me: { id: 'player1', answered: false, choice: null, result: null },
    participants: [{ id: 'player1', name: 'Siswa Pertama', score: 0, answered: false, is_me: true, ready: false }],
  }
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/rooms**', route => {
    const path = new URL(route.request().url()).pathname
    const data = path.endsWith('/packs') ? [{ id: 'pack', title: 'Paket Battle', version: 1, visibility: 'public', count: 3, compatible: true, unsupported: [] }]
      : path.endsWith('/battle') ? { challenges: [], active: null } : room
    return route.fulfill({ json: { data } })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?game=battle')
  await page.getByRole('button', { name: kind === 'queue' ? 'Cari lawan publik' : 'Tantang teman', exact: true }).click()
  await page.getByRole('button', { name: kind === 'queue' ? 'Cari lawan otomatis' : 'Buat Battle private', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
  if (kind === 'queue') {
    await expect(page.getByRole('heading', { name: 'Pencarian lawan', exact: true })).toBeVisible()
    await expect(page.getByText('Room ini dipasangkan oleh sistem tanpa PIN.', { exact: false })).toBeVisible()
    await expect(page.locator('.live-pin-display')).toHaveCount(0)
    await expect(page.getByLabel('Tautan peserta', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('img', { name: 'QR untuk bergabung Battle', exact: true })).toHaveCount(0)
  } else {
    await expect(page.locator('.live-pin-display')).toHaveText(room.pin)
    await expect(page.getByLabel('Tautan peserta', { exact: true })).toHaveValue(/pin=B123456/)
    await expect(page.getByRole('img', { name: 'QR untuk bergabung Battle', exact: true })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Panduan Battle', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.screenshot({ path: `test-results/battle-lobby-${kind}.png`, fullPage: true })
})

test('Battle lobby fits a desktop viewport without page scroll', async ({ page }) => {
  const room: LiveSnapshot = {
    id: 'battle-room', pin: 'B123456', mode: 'battle-private', ruleset: 'battle-private.v1',
    title: 'Paket Battle', role: 'participant', creator: true, lobby_kind: 'private', match_level: 'standard',
    status: 'lobby', round_phase: 'waiting', round: 0, count: 3, sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null,
    capacity: 2, question: null, answered_count: 0, me: { id: 'player1', answered: false, choice: null, result: null },
    participants: [{ id: 'player1', name: 'Siswa Pertama', score: 0, answered: false, is_me: true, ready: false }],
  }
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/rooms**', route => {
    const path = new URL(route.request().url()).pathname
    const data = path.endsWith('/packs') ? [] : path.endsWith('/battle') ? { challenges: [], active: null } : room
    return route.fulfill({ json: { data } })
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/?game=battle&room=battle-room')
  await expect(page.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
  const metrics = await page.evaluate(() => {
    const live = document.querySelector<HTMLElement>('.live-page')!
    return { document: document.documentElement.scrollHeight, viewport: window.innerHeight, live: live.scrollHeight, client: live.clientHeight }
  })
  expect(metrics.document).toBeLessThanOrEqual(metrics.viewport + 1)
  expect(metrics.live).toBeLessThanOrEqual(metrics.client + 1)
  await expect(page.getByRole('button', { name: 'Saya siap', exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Panduan Battle', exact: true })).toBeInViewport()
})

for (const [width, height] of [[320, 568], [390, 844], [568, 320]]) for (const longCopy of [false, true]) test(`Battle phone reading matches Arcade at ${width}x${height}, long=${longCopy}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await mockUi(page)
  const prompt = longCopy ? 'Bacalah soal berikut dengan teliti sebelum menjawab. '.repeat(6) : 'Umat Islam diwajibkan berpuasa sebulan penuh pada bulan?'
  const options = longCopy ? Array.from({ length: 4 }, (_, i) => `Pilihan ${i + 1}: ` + 'Jawaban panjang tetap harus terbaca seluruhnya. '.repeat(3)) : ['Ramadhan', 'Syawal', 'Muharram', 'Dzulhijjah']
  let submitted: unknown
  const room: LiveSnapshot = {
    id: 'reading-room', pin: 'B123456', mode: 'battle-private', ruleset: 'battle-private.v1', title: 'Tes keterbacaan',
    role: 'participant', status: 'active', round_phase: 'answering', round: 0, count: 3, sequence: 1,
    server_now: Date.now(), deadline: Date.now() + 300_000, remaining_ms: 300_000, capacity: 2, answered_count: 0,
    question: { title: 'Soal panjang', type: 'multiple-choice', prompt, options, seconds: 300 },
    me: { id: 'player1', answered: false, choice: null, result: null },
    participants: ['player1', 'player2'].map(id => ({ id, name: id, score: 0, answered: false, is_me: id === 'player1' })),
  }
  await page.route(API + '/api/v1/utiplay/rooms/reading-room/**', route => {
    if (route.request().url().endsWith('/realtime')) return route.fulfill({ status: 503, json: { message: 'Polling only' } })
    if (route.request().url().endsWith('/answers')) submitted = route.request().postDataJSON()
    return route.fulfill({ json: { data: room } })
  })
  await page.goto('/?game=battle&room=reading-room')
  await expect(page.locator('.live-question h1')).toHaveText(prompt.trim())
  const text = page.locator('.live-question h1, .live-choice-label strong')
  await expect(text).toHaveCount(5)
  for (const node of await text.all()) {
    const font = await node.evaluate(el => parseFloat(getComputedStyle(el).fontSize))
    expect(font).toBeGreaterThanOrEqual(15)
    expect(font).toBeLessThanOrEqual(29)
    if (!longCopy && height > width) expect(font).toBeGreaterThanOrEqual(width >= 390 ? 24 : 19)
    expect(await node.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true)
  }
  const arena = page.getByRole('region', { name: 'Arena Battle', exact: true })
  expect(await arena.evaluate(el => el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1)).toBe(true)
  const last = page.locator('.live-options button').last()
  await last.scrollIntoViewIfNeeded()
  // A long option can exceed the landscape stage height; it must remain scrollable and clickable.
  await expect(last).toBeInViewport()
  await last.click()
  await expect.poll(() => submitted).toMatchObject({ round: 0, choice: 3 })
  await expect(page.getByRole('button', { name: 'Menyerah', exact: true })).toBeInViewport()
  await page.screenshot({ path: `test-results/battle-reading-${width}-${longCopy}.png` })
  if (!longCopy && width === 390) {
    room.round_phase = 'revealed'
    room.question!.answer = 0
    await page.reload()
    await expect(page.getByText('Jawaban benar', { exact: true })).toBeVisible()
    await expect(page.locator('.live-options button').last()).toBeInViewport()
    await page.screenshot({ path: 'test-results/battle-reading-revealed.png' })
    room.round_phase = 'answering'
    room.question = { ...room.question!, type: 'image-quiz', imageUrl: '/assets/brand/pwa-192.png', imageAlt: 'Gambar soal' }
    await page.reload()
    await expect(page.getByRole('img', { name: 'Gambar soal', exact: true })).toBeVisible()
    await expect(page.locator('.live-options button').last()).toBeInViewport()
    room.question = { title: 'Benar salah', type: 'true-false', prompt, seconds: 300 }
    await page.reload()
    await page.getByRole('button', { name: 'Benar', exact: true }).click()
    await expect.poll(() => submitted).toMatchObject({ round: 0, choice: true })
  }
})

test.describe('Battle with the isolated API', () => {
  test.skip(!fixture, 'Requires LIVE_API_FIXTURE and isolated API.')
  test('simultaneous join requests consume exactly one rival slot', async ({ request }) => {
    const room = await call(request, 'student1', '', { mode: 'battle-private', pack_id: fixture!.battle_pack_id, version: 1, capacity: 2, command_id: randomUUID() })
    const responses = await Promise.all(['student2', 'student3', 'student4'].map(role => request.post(fixture!.api + '/api/v1/utiplay/rooms/join', { headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' }, data: { pin: room.pin, command_id: randomUUID() } })))
    expect(responses.map(response => response.status()).sort()).toEqual([200, 409, 409])
    const state = await call(request, 'student1', '/' + room.id + '/snapshot')
    expect(state.participants).toHaveLength(2)
    expect(new Set(state.participants.map(player => player.id)).size).toBe(2)
  })
  test('two members create, ready, finish three types, reload, and agree to a fresh rematch', async ({ page, browser }) => {
    test.setTimeout(90000)
    await connect(page, 'student1')
    await page.goto('/?game=battle')
    await page.getByRole('button', { name: 'Tantang teman', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.battle_pack_id)
    await page.getByRole('button', { name: 'Buat Battle private', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
    const pin = await page.locator('.live-pin-display').innerText()
    const original = new URL(page.url()).searchParams.get('room')
    const context = await browser.newContext()
    try {
      const rival = await context.newPage()
      await connect(rival, 'student2')
      await rival.goto('/?view=join&pin=' + pin)
      await rival.getByRole('button', { name: 'Gabung Battle', exact: true }).click()
      await expect(rival.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Peserta (2/2)', exact: true })).toBeVisible({ timeout: 10000 })
      await page.getByRole('button', { name: 'Saya siap', exact: true }).click()
      await expect(rival.locator('.live-participants li').filter({ hasText: 'Peserta Live 1' })).toContainText('Siap')
      await rival.getByRole('button', { name: 'Saya siap', exact: true }).click()
      for (const [index, answers] of [['A. Bumi', 'B. Mars'], ['Salah', 'Benar'], ['A. Ikon', 'B. Buku']].entries()) {
        await expect(page.getByRole('button', { name: answers[0], exact: true })).toBeEnabled({ timeout: 12000 })
        await expect(rival.getByRole('button', { name: answers[1], exact: true })).toBeEnabled()
        if (index === 0) await page.screenshot({ path: 'test-results/battle-active.png' })
        await page.getByRole('button', { name: answers[0], exact: true }).click()
        await expect(page.getByText('Jawaban diterima. Menunggu lawan menjawab atau waktu habis.', { exact: true })).toBeVisible()
        if (index === 0) {
          await page.reload()
          await expect(page.getByText('Jawaban diterima. Menunggu lawan menjawab atau waktu habis.', { exact: true })).toBeVisible({ timeout: 12000 })
        }
        await rival.getByRole('button', { name: answers[1], exact: true }).click()
        if (index === 2) await expect.poll(() => page.locator('.live-question img').evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
        await expect(page.getByRole('button', { name: /Jawaban benar/ })).toHaveCount(1, { timeout: 10000 })
      }
      await expect(page.getByRole('heading', { name: 'Kamu menang!', exact: true })).toBeVisible({ timeout: 10000 })
      await expect(rival.getByRole('heading', { name: 'Lawan menang', exact: true })).toBeVisible()
      await expect(page.getByRole('table')).toContainText('3/3')
      await expect(rival.getByRole('table')).toContainText('0/3')
      await page.screenshot({ path: 'test-results/battle-results.png', fullPage: true })
      await page.getByRole('button', { name: 'Rematch', exact: true }).click()
      await rival.getByRole('button', { name: 'Rematch', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      await expect(rival.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      const next = new URL(page.url()).searchParams.get('room')
      expect(next).not.toBe(original)
      expect(new URL(rival.url()).searchParams.get('room')).toBe(next)
      await expect(page.getByRole('button', { name: 'Saya siap', exact: true })).toBeVisible()
      await expect(page.locator('.live-participants')).toContainText('Belum siap')
    } finally { await context.close() }
  })

  for (const [width, height] of [[320, 568], [568, 320]]) test(`Battle fits ${width}x${height} with surrender recovery`, async ({ page, request }) => {
    const room = await call(request, 'student1', '', { mode: 'battle-private', pack_id: fixture!.battle_pack_id, version: 1, capacity: 2, command_id: randomUUID() })
    await call(request, 'student2', '/join', { pin: room.pin, command_id: randomUUID() })
    for (const role of ['student1', 'student2']) {
      const state = await call(request, role, '/' + room.id + '/snapshot')
      await call(request, role, '/' + room.id + '/commands', { action: 'ready', sequence: state.sequence, command_id: randomUUID() })
    }
    await page.setViewportSize({ width, height })
    await connect(page, 'student1')
    await page.goto('/?game=battle&room=' + room.id)
    await expect(page.getByRole('button', { name: 'A. Bumi', exact: true })).toBeEnabled({ timeout: 10000 })
    const arena = page.getByRole('region', { name: 'Arena Battle', exact: true })
    expect(await arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await page.screenshot({ path: `test-results/battle-${width}.png` })
    await page.getByRole('button', { name: 'Menyerah', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Menyerah', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lawan menang', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Lawan menang', exact: true })).toBeVisible()
  })
})
