import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const url = '/?game=arcade&view=play&pack=learn-ready'
const flow = { mode: 'learn' as const, seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 }
const pack = { id: 'learn-ready', title: 'Kisi-Kisi ASAS Bahasa Inggris Kelas IX', subject: 'Bahasa Inggris', description: '', version: 1, questions_count: 40, types: ['multiple-choice'], ruleset: 'arcade.competitive.v6', flow }

async function setup(page: Page) {
  await mockUi(page)
  const actions: string[] = []
  let playing = false
  const snapshot = () => ({ id: 'learn-run', pack_id: pack.id, title: pack.title, version: 1, ruleset: pack.ruleset, sequence: playing ? 1 : 0, phase: playing ? 'playing' : 'ready', index: 0, count: 40, server_now: Date.now(), deadline: playing ? Date.now() + 30000 : null, remaining_ms: playing ? 30000 : 0, score: 0, results: [], feedback: playing ? 'start' : 'ready', flow, question: { id: 'q1', type: 'multiple-choice', title: 'Kosakata', prompt: 'Apa arti kata "buku" dalam bahasa Inggris?', options: ['Book', 'Chair'], answer: 0, seconds: 30 }, units: 1, puzzle: null, deck: [], order: [0, 1], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false })
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/commands')) {
      actions.push(route.request().postDataJSON().action)
      playing = true
    }
    const data = path.endsWith('/leaderboard') ? { version: 1, ruleset: pack.ruleset, entries: [], me: null } : path.endsWith('/catalog') ? [pack] : path.endsWith('/' + pack.id) ? pack : snapshot()
    return route.fulfill({ json: { data, ...(Array.isArray(data) ? { meta: { page: 1, last_page: 1, total: 1, subjects: ['Bahasa Inggris'] } } : {}) } })
  })
  return actions
}

test('learn pack asks for readiness instead of opening the first question', async ({ page }) => {
  const actions = await setup(page)
  await page.goto(url)
  await expect(page.getByRole('heading', { name: pack.title, exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Info dan cara main' }).click()
  await expect(page.getByRole('dialog', { name: 'Info dan cara main' })).toContainText('konfirmasi kesiapan, lalu ikuti hitung mundur 3–2–1')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Persiapan Belajar' })
  await expect(dialog.getByRole('heading', { name: 'Are you ready?' })).toBeVisible()
  await expect(dialog.locator('.am-sprint-chip')).toHaveText('BELAJAR · 40 SOAL')
  await expect(page.locator('.arcade-play')).toHaveCount(0)
  expect(actions).toEqual([])
  await page.screenshot({ path: 'test-results/arcade-learn-ready.png' })
  await dialog.getByRole('button', { name: 'Belum siap' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  expect(actions).toEqual([])
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Persiapan Belajar' })).toBeVisible()
  expect(actions).toEqual([])
})

test('learn sends start exactly once after all three countdown seconds; reload of an active run does not restart', async ({ page }) => {
  const actions = await setup(page)
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await page.clock.install()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.am-sprint-count')).toHaveText('3')
  expect(actions).toEqual([])
  await page.clock.runFor(1000)
  await expect(page.locator('.am-sprint-count')).toHaveText('2')
  expect(actions).toEqual([])
  await page.clock.runFor(1000)
  await expect(page.locator('.am-sprint-count')).toHaveText('1')
  expect(actions).toEqual([])
  await page.clock.runFor(1000)
  await expect(page.locator('.arcade-play')).toBeVisible()
  expect(actions).toEqual(['start'])
  await page.reload()
  await expect(page.locator('.arcade-play')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(actions).toEqual(['start'])
})

test('escape during the learn countdown cancels without starting', async ({ page }) => {
  const actions = await setup(page)
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.am-sprint-count')).toHaveText('3')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(3200)
  expect(actions).toEqual([])
  await expect(page.locator('.arcade-play')).toHaveCount(0)
})
