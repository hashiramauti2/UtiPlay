import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const catalogUrl = '/?game=arcade&view=play'
const url = catalogUrl + '&pack=learn-ready'
const flow = { mode: 'learn' as const, seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 }
const coverImage = '/assets/brand/utiplay-icon.png'
const pack = { id: 'learn-ready', title: 'Kisi-Kisi ASAS Bahasa Inggris Kelas IX', subject: 'Bahasa Inggris', description: '', version: 1, questions_count: 40, types: ['multiple-choice'], ruleset: 'arcade.competitive.v6', flow, cover: { preset: 'controller', image: coverImage } }
const entry = { rank: 1, name: 'Pemain Uji', score: 4000, active_ms: 114000, is_me: false }

async function setup(page: Page, { owner = false, rejectFirstStart = false }: { owner?: boolean; rejectFirstStart?: boolean } = {}) {
  await mockUi(page)
  const actions: string[] = []
  const access = { can_start_new: true, is_owner_preview: owner, is_teacher: owner, schedule_status: 'always' }
  const detail = { ...pack, my_access: access }
  let playing = false
  const snapshot = () => ({ id: 'learn-run', pack_id: pack.id, title: pack.title, version: 1, ruleset: pack.ruleset, sequence: playing ? 1 : 0, phase: playing ? 'playing' : 'ready', index: 0, count: 40, server_now: Date.now(), deadline: playing ? Date.now() + 30000 : null, remaining_ms: playing ? 30000 : 0, score: 0, results: [], feedback: playing ? 'start' : 'ready', flow, question: { id: 'q1', type: 'multiple-choice', title: 'Kosakata', prompt: 'Apa arti kata "buku" dalam bahasa Inggris?', options: ['Book', 'Chair'], answer: 0, seconds: 30 }, units: 1, puzzle: null, deck: [], order: [0, 1], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false })
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/commands')) {
      actions.push(route.request().postDataJSON().action)
      if (rejectFirstStart && actions.length === 1) return route.fulfill({ status: 403, json: {
        message: 'Tantangan ini sedang dikunci oleh guru atau pembuat paket.',
        error: { code: 'pack_locked' },
        data: { access: { ...access, can_start_new: false, is_locked: true, blocked_reason: 'pack_locked' } },
      } })
      playing = true
    }
    const data = path.endsWith('/leaderboard') ? { version: 1, ruleset: pack.ruleset, entries: [entry], me: null } : path.endsWith('/catalog') ? [detail] : path.endsWith('/' + pack.id) ? detail : { ...snapshot(), access }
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
  await expect(page.getByRole('heading', { name: pack.title, exact: true })).toBeVisible()
  expect(actions).toEqual([])
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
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

test('the teacher readiness dialog closes in place over the same PNG and leaderboard', async ({ page }) => {
  const actions = await setup(page, { owner: true })
  await page.goto(url)
  const launch = page.getByRole('button', { name: 'Uji coba paket', exact: true })
  const cover = page.locator('.am-launch')
  await expect(cover.locator('img')).toHaveAttribute('data-cover-loaded', 'true')
  await expect(cover.locator('.am-record-badge')).toContainText(entry.name)
  await launch.click()
  const dialog = page.getByRole('dialog', { name: 'Persiapan Belajar' })
  await expect(dialog).toBeVisible()
  await expect(cover).toHaveCSS('animation-name', 'none')
  await expect(cover.locator('img')).toHaveAttribute('src', coverImage)
  await expect(cover.locator('.am-record-badge')).toContainText('4.000')
  await cover.evaluate(node => { node.setAttribute('data-test-cover', 'mounted') })
  await dialog.getByRole('button', { name: 'Belum siap', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(cover).toHaveAttribute('data-test-cover', 'mounted')
  await expect(page.locator('.am-hub')).toHaveCount(0)
  await expect(launch).toBeFocused()
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Leaderboard' })).toContainText(entry.name)
  expect(actions).toEqual([])
})

for (const owner of [true, false]) test(`cancelling preparation returns to the catalog with one ${owner ? 'cover arrow' : 'browser Back'}`, async ({ page }) => {
  const actions = await setup(page, { owner })
  await page.goto(catalogUrl + '&search=Bahasa+Inggris')
  const card = page.getByRole('button', { name: owner ? `Uji coba ${pack.title}` : 'Main Sekarang', exact: true })
  await card.click()
  await page.getByRole('button', { name: owner ? 'Uji coba paket' : 'Mainkan', exact: true }).click()
  await page.getByRole('dialog', { name: 'Persiapan Belajar' }).getByRole('button', { name: 'Belum siap' }).click()
  await expect(page.locator('.am-launch img')).toHaveAttribute('src', coverImage)

  if (owner) await page.getByRole('button', { name: 'Kembali ke lobby', exact: true }).click()
  else await page.goBack()
  await expect(page.locator('.am-launch')).toHaveCount(0)
  await expect(card).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan' })).toHaveValue('Bahasa Inggris')
  expect(actions).toEqual([])
})

test('the cover arrow returns to the catalog after cancelling a directly opened package', async ({ page }) => {
  const actions = await setup(page, { owner: true })
  await page.goto(url)
  await page.getByRole('button', { name: 'Uji coba paket', exact: true }).click()
  await page.getByRole('dialog', { name: 'Persiapan Belajar' }).getByRole('button', { name: 'Belum siap' }).click()
  await page.getByRole('button', { name: 'Kembali ke lobby', exact: true }).click()
  await expect(page).toHaveURL(catalogUrl)
  await expect(page.locator('.am-launch')).toHaveCount(0)
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan' })).toBeVisible()
  expect(actions).toEqual([])
})

test('a direct pack link never renders the catalog while its cover is loading', async ({ page }) => {
  await setup(page)
  let releaseDetail!: () => void
  const delay = new Promise<void>(resolve => { releaseDetail = resolve })
  await page.route(API + '/api/v1/utiplay/arcade/catalog/' + pack.id, async route => {
    await delay
    await route.fallback()
  })
  await page.goto(url)
  try {
    await expect(page.getByRole('status', { name: '' }).filter({ hasText: 'Memuat cover paket…' })).toBeVisible()
    await expect(page.locator('.am-hub')).toHaveCount(0)
  } finally {
    releaseDetail()
  }
  await expect(page.locator('.am-launch img')).toHaveAttribute('src', coverImage)
})

test('a refused start stays on the cover and can start after reconnecting', async ({ page }) => {
  const actions = await setup(page, { rejectFirstStart: true })
  await page.goto(url)
  const launch = page.getByRole('button', { name: 'Mainkan', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Persiapan Belajar' })
  await launch.click()
  await page.clock.install()
  await dialog.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.clock.runFor(3000)
  await expect(page.getByRole('alert')).toContainText('Tantangan ini sedang dikunci')
  await expect(page.getByRole('button', { name: 'Terkunci', exact: true })).toBeDisabled()
  await expect(page.locator('.am-launch img')).toHaveAttribute('src', coverImage)
  await page.getByRole('button', { name: 'Sambungkan kembali', exact: true }).click()
  await expect(launch).toBeEnabled()
  await launch.click()
  await dialog.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.clock.runFor(3000)
  await expect(page.locator('.arcade-play')).toBeVisible()
  expect(actions).toEqual(['start', 'start'])
})
