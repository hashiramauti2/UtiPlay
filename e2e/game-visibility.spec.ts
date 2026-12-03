import { expect, test } from '@playwright/test'
import { GAME_NAMES, type GameStatus, type ManagedGame } from '../src/games/game-visibility'
import { mockUi } from './fixtures/studio'
import { gameVisibilityFixture } from './fixtures/game-visibility'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const visibility = API + '/api/v1/utiplay/game-visibility'

test('guest sees SpeakQuest preview and cannot start it from a direct URL', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.route(visibility, route => route.fulfill({ json: { data: gameVisibilityFixture({ 'language-lab': 'admin_only' }) } }))
  const runtime: string[] = []
  page.on('request', request => { if (request.url().includes('/api/v1/utiplay/language-lab/')) runtime.push(request.url()) })
  await page.goto('/#games')
  const card = page.locator('[data-mode="language-lab"]')
  await expect(card.getByText('Segera Hadir')).toBeVisible()
  await expect(card.getByRole('link')).toHaveCount(0)
  await expect(card.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Mainkan Arcade' })).toBeVisible()

  await page.goto('/?game=language-lab&pack=starter')
  await expect(page.getByRole('heading', { name: 'SpeakQuest' })).toBeVisible()
  await expect(page.getByText('Game ini masih dalam pengembangan.')).toBeVisible()
  expect(runtime).toEqual([])
})

test('teacher sees the Studio lock and cannot open a closed classroom game', async ({ page }) => {
  await mockUi(page)
  await page.route(visibility, route => route.fulfill({ json: { data: gameVisibilityFixture({
    'language-lab': 'admin_only', 'mystery-board': 'locked',
  }) } }))
  await page.goto('/?view=studio&game=language-lab&pack=starter')
  await expect(page.getByText('Game ini masih dalam pengembangan.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Akses Game', exact: true })).toHaveCount(0)
  await page.goto('/?game=classroom-action')
  const mystery = page.getByRole('article', { name: 'Mystery Board' })
  await expect(mystery.getByText('Terkunci')).toBeVisible()
  await expect(mystery.getByRole('link', { name: 'Mainkan Mystery Board' })).toHaveCount(0)
  await page.goto('/?game=papan-kuis-kejutan')
  await expect(page.getByText('Game ini sedang ditutup.')).toBeVisible()
})

test('superadmin can update the card and manage every mode in Studio on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockUi(page)
  const statuses: Partial<Record<ManagedGame, GameStatus>> = { 'language-lab': 'admin_only' }
  await page.route(visibility, route => route.fulfill({ json: { data: gameVisibilityFixture(statuses, true) } }))
  await page.route(visibility + '/*', route => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const game = new URL(route.request().url()).pathname.split('/').at(-1) as ManagedGame
    statuses[game] = route.request().postDataJSON().status
    return route.fulfill({ json: { data: gameVisibilityFixture(statuses, true) } })
  })
  await page.goto('/#games')
  const card = page.locator('[data-mode="language-lab"]')
  await expect(card.getByText('Pratinjau admin', { exact: true }).first()).toBeVisible()
  await expect(card.getByRole('link', { name: 'Jelajahi SpeakQuest' })).toBeVisible()
  await card.getByRole('combobox', { name: 'Akses SpeakQuest' }).selectOption('locked')
  await card.getByRole('button', { name: 'Simpan' }).click()
  await expect(card.getByText('Tersimpan.')).toBeVisible()
  await expect(card.getByRole('link', { name: 'Jelajahi SpeakQuest' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Kelola akses semua game' }).click()
  await expect(page.getByRole('heading', { name: 'Akses Game' })).toBeVisible()
  await expect(page.getByRole('combobox')).toHaveCount(Object.keys(GAME_NAMES).length)
  await expect(page.getByRole('combobox', { name: 'Akses SpeakQuest' })).toHaveValue('locked')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391)
})
