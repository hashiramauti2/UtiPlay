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
  await expect(page.getByRole('heading', { name: 'Masuk untuk bergabung', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Masuk ke akun', exact: true })).toHaveAttribute('href', /B123456/)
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
        await rival.getByRole('button', { name: answers[1], exact: true }).click()
        await expect(page.getByText('Jawaban diterima. Menunggu pembahasan otomatis.', { exact: true })).toBeVisible()
        if (index === 0) {
          await page.reload()
          await expect(page.getByText('Jawaban diterima. Menunggu pembahasan otomatis.', { exact: true })).toBeVisible()
        }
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
