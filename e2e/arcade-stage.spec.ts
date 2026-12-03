import { expect, test, type Page } from '@playwright/test'
import type { ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const lobby = '/?game=arcade&view=play'
const pack = { id: 'stage-pack', title: 'Misi Spreadsheet: IF, COUNTIF, dan SUMIF', description: 'Lima tantangan Informatika MTs: menentukan hasil IF, menghitung data dengan COUNTIF, dan menjumlahkan data bersyarat dengan SUMIF.', subject: 'Informatika', version: 2, questions_count: 5, types: ['multiple-choice'], ruleset: 'arcade.competitive.v3', cover: { preset: 'calculator' } }
const champion = 'Nama Pemain Sangat Panjang yang Harus Tetap Terbaca Seluruhnya'

async function setup(page: Page, failStart = false) {
  await mockUi(page)
  const posts: string[] = []
  let phase: ArcadeSnapshot['phase'] = 'ready'
  const snapshot = () => ({ id: 'stage-run', pack_id: pack.id, title: pack.title, version: 2, ruleset: pack.ruleset, sequence: phase === 'playing' ? 1 : 0, phase, index: 0, count: 5, server_now: Date.now(), deadline: phase === 'playing' ? Date.now() + 30000 : null, remaining_ms: 30000, score: 0, results: [], feedback: 'start', question: { id: 'q1', type: 'multiple-choice', title: 'Hasil IF', prompt: 'Hasil IF bernilai benar?', options: ['Ya', 'Tidak'], answer: 0, seconds: 30 }, units: 1, puzzle: null, deck: [], order: [], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false, streak: 0, charges: 0, powerUpsUsed: 0, roundPowerUpsUsed: 0 })
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST') {
      posts.push(path)
      if (path.endsWith('/commands')) {
        if (failStart) { await route.fulfill({ status: 503, json: { message: 'Coba mulai lagi' } }); return }
        phase = 'playing'
      }
    }
    const data = path.endsWith('/leaderboard') ? { version: 2, ruleset: pack.ruleset, entries: [{ rank: 1, name: champion, score: 4230, is_me: false }], me: null } : path.endsWith('/catalog') ? [pack] : path.endsWith('/' + pack.id) ? pack : snapshot()
    await route.fulfill({ json: { data, ...(Array.isArray(data) ? { meta: { page: 1, last_page: 1, total: 1, subjects: ['Informatika'] } } : {}) } })
  })
  return posts
}

for (const [width, height] of [[320, 568], [390, 844], [1440, 900], [568, 320]]) test(`challenge launch fits ${width}x${height} and popups do not start a run`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const posts = await setup(page)
  await page.goto(lobby + '&pack=' + pack.id)
  await expect(page.getByRole('heading', { name: pack.title, exact: true })).toBeVisible()
  await expect(page.locator('.am-record-badge')).toContainText(champion)
  await expect(page.locator('.am-record-badge')).toContainText('4.230')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => page.locator('.am-stage-content').evaluate(root => Array.from(root.querySelectorAll('h1, button, .am-stage-eyebrow')).every(node => { const box = node.getBoundingClientRect(); return box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 }))).toBe(true)
  await page.screenshot({ path: `test-results/arcade-launch-${width}.png` })
  await page.getByRole('button', { name: 'Lihat rekor tertinggi dan leaderboard', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Leaderboard', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await expect(page.getByRole('button', { name: 'Lihat rekor tertinggi dan leaderboard', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Info dan cara main' }).click()
  await expect(page.getByRole('dialog', { name: 'Info dan cara main' })).toContainText(pack.description)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Info dan cara main' })).toBeFocused()
  expect(posts).toEqual([])
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toHaveCount(0)
  expect(posts).toEqual([`/api/v1/utiplay/arcade/catalog/${pack.id}/runs`, '/api/v1/utiplay/arcade/runs/stage-run/commands'])
  expect(new URL(page.url()).searchParams.get('pack')).toBe(pack.id)
  expect(new URL(page.url()).searchParams.get('run')).toBe('stage-run')
})

test('failed automatic start leaves the saved ready run reachable', async ({ page }) => {
  const posts = await setup(page, true)
  await page.goto(lobby + '&pack=' + pack.id)
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/run=stage-run/)
  expect(posts.filter(path => path.endsWith('/runs'))).toHaveLength(1)
})

test('a maximum length challenge title stays readable above the play button on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await setup(page)
  const title = 'Misi Spreadsheet: IF, COUNTIF, dan SUMIF untuk Melatih Ketelitian dan Logika Bersama Teman Sekelas dalam Tantangan Informatika'.slice(0, 120)
  await page.route(API + '/api/v1/utiplay/arcade/catalog/' + pack.id, route => route.fulfill({ json: { data: { ...pack, title } } }))
  await page.goto(lobby + '&pack=' + pack.id)
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeInViewport({ ratio: 1 })
  await expect.poll(() => page.locator('.am-launch').evaluate(root => { const box = root.getBoundingClientRect(); return box.top >= 60 && box.bottom <= innerHeight && root.scrollWidth <= root.clientWidth })).toBe(true)
})

for (const [width, height] of [[608, 780], [390, 760]]) {
  test(`locked scheduled launch keeps history in action row and fits 100dvh at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await setup(page)
    const lockedPack = {
      ...pack,
      title: 'KISI-KISI SUMATIF AKHIR INFORMATIKA',
      questions_count: 50,
      ruleset: 'arcade.competitive.v6',
      is_locked: true,
      opens_at: '2026-12-05T07:00:00+08:00',
      schedule_status: 'scheduled',
      my_access: {
        is_locked: true,
        schedule_status: 'scheduled',
        blocked_reason: 'pack_locked',
        can_start_new: false,
        can_abandon_and_start: false,
        max_attempts: null,
        used_attempts: 0,
        remaining_attempts: null,
        extra_attempts: 0,
        extended_until: null,
        ongoing_run: null,
      },
    }
    await page.route(API + '/api/v1/utiplay/arcade/catalog/' + pack.id, route => route.fulfill({ json: { data: lockedPack } }))
    await page.goto(lobby + '&pack=' + pack.id)
    await expect(page.getByRole('button', { name: 'Sedang dikunci guru', exact: true })).toBeDisabled()
    await expect(page.locator('.am-stage-header .am-stage-history')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Riwayat belajar', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Leaderboard', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Info dan cara main', exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByText('Tantangan ini sedang dikunci oleh guru. Tunggu hingga dibuka kembali.', { exact: true })).toBeInViewport({ ratio: 1 })
    await expect.poll(() => page.locator('.am-launch').evaluate(root => { const box = root.getBoundingClientRect(); return box.top >= 50 && box.bottom <= innerHeight + 1 && root.scrollWidth <= root.clientWidth })).toBe(true)
    await page.screenshot({ path: `test-results/arcade-launch-locked-${width}x${height}.png` })
  })
}

for (const [width, height] of [[1280, 620], [1366, 706], [390, 844]]) {
  test(`exhausted competitive cover fits 100dvh without scroll at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await setup(page)
    const exhaustedPack = {
      ...pack,
      title: 'Evaluasi Informatika: Microsoft Excel - Kelas IX',
      questions_count: 30,
      ruleset: 'arcade.competitive.v6',
      attempt_limit: 3,
      my_access: {
        is_locked: false,
        schedule_status: 'always',
        blocked_reason: 'attempt_limit_reached',
        can_start_new: false,
        can_abandon_and_start: false,
        max_attempts: 3,
        used_attempts: 4,
        remaining_attempts: 0,
        extra_attempts: 0,
        extended_until: null,
        ongoing_run: null,
      },
    }
    await page.route(API + '/api/v1/utiplay/arcade/catalog/' + pack.id, route => route.fulfill({ json: { data: exhaustedPack } }))
    await page.goto(lobby + '&pack=' + pack.id)
    const content = page.locator('.am-stage-content')
    await expect(content).toHaveClass(/arcade-scrollbar/)
    await expect(page.getByRole('button', { name: 'Kesempatan habis (4/3×)', exact: true })).toBeDisabled()
    await expect.poll(() => content.evaluate(node => node.scrollHeight <= node.clientHeight + 1 && node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await expect.poll(() => content.evaluate(root => Array.from(root.querySelectorAll('h1, button, .am-stage-eyebrow, .am-access-panel')).every(node => {
      const box = node.getBoundingClientRect()
      return box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1
    }))).toBe(true)
    if (width > 640) {
      const boxes = await page.evaluate(() => ({
        art: document.querySelector('.am-launch-art')!.getBoundingClientRect(),
        title: document.querySelector('.am-launch h1')!.getBoundingClientRect(),
        copy: document.querySelector('.am-launch-copy')!.getBoundingClientRect(),
      }))
      expect(boxes.title.top).toBeGreaterThanOrEqual(boxes.art.bottom - 1)
      expect(boxes.title.right).toBeLessThanOrEqual(boxes.copy.left + 1)
    }
  })
}

test('landing enables native root scroll for pull-to-refresh while other pages keep body locked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockUi(page, 'guest')
  await page.goto('/')
  const landingScroll = await page.evaluate(() => ({
    htmlOverflow: getComputedStyle(document.documentElement).overflowY,
    htmlOverscroll: getComputedStyle(document.documentElement).overscrollBehaviorY,
    bodyOverflow: getComputedStyle(document.body).overflowY,
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }))
  expect(landingScroll.bodyOverflow).toBe('visible')
  expect(landingScroll.htmlOverscroll).toBe('auto')
  expect(landingScroll.scrollHeight).toBeGreaterThan(landingScroll.innerHeight)

  await page.evaluate(() => window.scrollTo(0, 120))
  await expect(page.locator('.arcade-shell')).toHaveClass(/arcade-is-scrolled/)

  await page.route(API + '/api/v1/utiplay/arcade/catalog?**', route => route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, subjects: [] } } }))
  await page.goto(lobby)
  expect(await page.evaluate(() => getComputedStyle(document.body).overflowY)).toBe('hidden')
})
