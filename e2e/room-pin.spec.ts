import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; pack_id: string; battle_pack_id: string; tokens: Record<string, string> }
const fixture = process.env.LIVE_API_FIXTURE ? JSON.parse(readFileSync(process.env.LIVE_API_FIXTURE, 'utf8')) as Fixture : null

test('landing PIN form detects the typed mode and explains missing rooms on mobile', async ({ page }) => {
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/rooms/join', route => {
    expect(route.request().postDataJSON().pin).toBe('B123456')
    return route.fulfill({ status: 404, json: { error: { code: 'not_found', message: 'Resource not found.' } } })
  })
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await page.getByRole('link', { name: 'Gabung dengan PIN', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Gabung room. Masukkan PIN-mu.', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Host Live Arena', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Battle publik', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Gabung room', exact: true })).toBeDisabled()
  const pin = page.getByLabel('PIN room', { exact: true })
  await pin.fill('123456')
  await expect(page.getByRole('button', { name: 'Gabung room', exact: true })).toBeDisabled()
  await pin.fill('l123456')
  await expect(page.getByRole('button', { name: 'Gabung Live Arena', exact: true })).toBeEnabled()
  await expect(page.getByRole('status')).toContainText('Terdeteksi: Live Arena.')
  await pin.fill('b 123 456')
  await expect(page.getByRole('status')).toContainText('Terdeteksi: Battle private.')
  await page.getByRole('button', { name: 'Gabung Battle', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Room tidak ditemukan atau tidak tersedia lewat PIN.')
  await expect(pin).toHaveValue('B 123 456')
  expect(await page.locator('.live-page').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('join-room-mobile.png'), fullPage: true })
})

for (const pin of ['B123456', 'L123456']) test(`shared PIN link preserves ${pin} through login`, async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/?view=join&pin=' + pin)
  await expect(page.getByRole('link', { name: 'Masuk ke akun', exact: true })).toHaveAttribute('href', new RegExp(pin))
  await expect(page.getByRole('heading', { name: 'Masuk untuk bergabung', exact: true })).toBeVisible()
})

test.describe('Shared PIN form with the isolated API', () => {
  test.skip(!fixture, 'Requires LIVE_API_FIXTURE and isolated API.')
  for (const mode of ['battle-private', 'live-quiz'] as const) test(`landing PIN joins ${mode} without choosing a game`, async ({ page, request }) => {
    const battle = mode === 'battle-private'
    const response = await request.post(fixture!.api + '/api/v1/utiplay/rooms', {
      headers: { Authorization: 'Bearer ' + fixture!.tokens[battle ? 'student1' : 'teacher'], Accept: 'application/json' },
      data: { mode, pack_id: battle ? fixture!.battle_pack_id : fixture!.pack_id, version: 1, capacity: battle ? 2 : 30, command_id: randomUUID() },
    })
    expect(response.ok(), await response.text()).toBe(true)
    const room = (await response.json()).data as { id: string; pin: string }
    await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.student2 } }))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.getByRole('link', { name: 'Gabung dengan PIN', exact: true }).click()
    await page.getByLabel('PIN room', { exact: true }).fill(room.pin.toLowerCase())
    await page.getByRole('button', { name: battle ? 'Gabung Battle' : 'Gabung Live Arena', exact: true }).click()
    await expect(page.getByRole('heading', { name: battle ? 'Lobby Battle' : 'Lobby Live Quiz', exact: true })).toBeVisible({ timeout: 12000 })
    await expect(page).toHaveURL(new RegExp('game=' + (battle ? 'battle' : 'live-arena') + '&room=' + room.id))
    await expect(page.getByRole('button', { name: 'Saya siap', exact: true })).toHaveCount(battle ? 1 : 0)
  })
})
