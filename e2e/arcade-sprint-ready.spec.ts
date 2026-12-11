import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const url = '/?game=arcade&view=play&pack=sprint-ready'
const flow = { mode: 'sprint', seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 }
const pack = { id: 'sprint-ready', title: 'Sprint Sumpah Pemuda', subject: 'Sejarah', description: '', version: 2, questions_count: 20, types: ['multiple-choice'], ruleset: 'arcade.competitive.v6', flow }
const entries = [
  { rank: 1, name: 'WULANDARI KURUNE', class_name: 'IX A', score: 2000, active_ms: 95327, is_me: false },
  { rank: 2, name: 'Hasir Y Uti', class_name: 'Kelas IX B', score: 2000, active_ms: 95328, is_me: true },
  { rank: 3, name: 'FERDI MAKUTA', score: 2000, active_ms: 605681, is_me: false },
  { rank: 4, name: 'Pemain keempat', class_name: null, score: 1900, active_ms: 605123, is_me: false },
]

async function setup(page: Page, failStart = false) {
  await mockUi(page)
  const actions: string[] = []
  let playing = false
  const snapshot = () => ({ id: 'ready-run', pack_id: pack.id, title: pack.title, version: 2, ruleset: pack.ruleset, sequence: playing ? 1 : 0, phase: playing ? 'playing' : 'ready', index: 0, count: 20, server_now: Date.now(), deadline: playing ? Date.now() + 180000 : null, remaining_ms: playing ? 180000 : 0, score: 0, results: [], feedback: playing ? 'start' : 'ready', flow, question: { id: 'q1', type: 'multiple-choice', title: 'Sumpah Pemuda', prompt: 'Kapan Sumpah Pemuda diperingati?', options: ['28 Oktober', '17 Agustus'], answer: -1, seconds: 30 }, units: 1, puzzle: null, deck: [], order: [0, 1], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false })
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/commands')) {
      actions.push(route.request().postDataJSON().action)
      if (failStart) return route.fulfill({ status: 503, json: { message: 'Koneksi belum siap' } })
      playing = true
    }
    const data = path.endsWith('/leaderboard') ? { version: 2, ruleset: pack.ruleset, entries, me: { ...entries[1], gap: null } } : path.endsWith('/catalog') ? [pack] : path.endsWith('/' + pack.id) ? pack : snapshot()
    return route.fulfill({ json: { data, ...(Array.isArray(data) ? { meta: { page: 1, last_page: 1, total: 1, subjects: ['Sejarah'] } } : {}) } })
  })
  return actions
}

test('Sprint Jumat shows final standings but only renders a claim button for a winner', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await setup(page)
  const date = '2026-12-11'
  const claim = 'https://link.dana.id/kaget?c=fixture'
  let myRank: number | null = null
  await page.route(`${API}/api/v1/utiplay/arcade/catalog/${pack.id}`, route => route.fulfill({
    json: { data: { ...pack, friday_prize_date: date } },
  }))
  await page.route(`${API}/api/v1/utiplay/arcade/catalog/${pack.id}/friday-prize`, route => route.fulfill({
    json: { data: { date, closed: true, winners: entries.slice(0, 3), my_rank: myRank, link_ready: true, claim_url: myRank ? claim : null } },
  }))

  await page.goto(url)
  const prize = page.getByRole('region', { name: 'Hadiah Sprint Jumat' })
  await expect(prize).toBeVisible({ timeout: 20_000 })
  await expect(prize.getByText('Jumat, 11 Desember 2026 · 13.00–22.00 WITA')).toBeVisible()
  await expect(prize.getByRole('listitem')).toHaveCount(3)
  await expect(prize.getByRole('link', { name: 'Klaim DANA Kaget' })).toHaveCount(0)

  myRank = 2
  await page.reload()
  await expect(prize.getByText('Selamat, kamu juara 2!')).toBeVisible()
  await expect(prize.getByRole('link', { name: 'Klaim DANA Kaget' })).toHaveAttribute('href', claim)
})

for (const [width, height] of [[320, 568], [390, 844], [1440, 900], [568, 320]]) test(`Sprint robot preparation and millisecond podium fit ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const actions = await setup(page)
  await page.goto(url)
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
  const podium = page.getByRole('list', { name: 'Podium tiga pemain teratas' })
  await expect(podium.locator('.am-time-badge')).toHaveCount(3)
  await expect(podium.locator('.am-time-value')).toHaveText(['1:35,327', '1:35,328', '10:05'])
  await expect(podium.locator('.am-player-class')).toHaveText(['Kelas IX A', 'Kelas IX B'])
  const rows = page.getByRole('list', { name: 'Peringkat pemain' })
  await expect(rows.locator('.am-time-value')).toHaveText(['1:35,327', '1:35,328', '10:05', '10:05'])
  await expect(rows.locator('.am-player-class')).toHaveText(['Kelas IX A', 'Kelas IX B'])
  await expect(page.locator('.am-personal-record .am-time-value')).toHaveText('1:35,328')
  await expect(page.locator('.am-personal-record')).not.toContainText('Rekormu berada di peringkat teratas!')
  await expect.poll(() => podium.evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true)
  await expect.poll(() => podium.locator('li').evaluateAll(cards => cards.every(card => card.scrollWidth <= card.clientWidth))).toBe(true)
  await page.screenshot({ path: `test-results/arcade-time-podium-${width}.png` })
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Persiapan Sprint' })
  await expect(dialog.getByRole('heading', { name: 'Are you ready?' })).toBeVisible()
  await expect(dialog.getByRole('img', { name: 'Robot UtiPlay menyemangatimu' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Yes, aku siap!' })).toBeFocused()
  await expect.poll(() => dialog.evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true)
  await dialog.getByRole('button', { name: 'Belum siap' }).scrollIntoViewIfNeeded()
  await expect(dialog.getByRole('button', { name: 'Belum siap' })).toBeInViewport()
  await page.screenshot({ path: `test-results/arcade-sprint-ready-${width}.png` })
  expect(actions).toEqual([])
  await dialog.getByRole('button', { name: 'Belum siap' }).click()
  await expect(dialog).toHaveCount(0)
  expect(actions).toEqual([])
})

test('Sprint sends start exactly once after all three countdown seconds; reload of an active run does not restart', async ({ page }) => {
  const actions = await setup(page)
  await page.goto(url)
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

test('Escape during countdown cancels without starting; saved ready run can be reopened', async ({ page }) => {
  const actions = await setup(page)
  await page.goto(url + '&run=ready-run')
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.am-sprint-count')).toHaveText('3')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(3200)
  expect(actions).toEqual([])
  await expect(page.locator('.arcade-play')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: pack.title, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Are you ready?' })).toBeVisible()
  expect(actions).toEqual([])
})

test('failed start retains the saved run and exposes the idempotent retry', async ({ page }) => {
  const actions = await setup(page, true)
  await page.goto(url + '&run=ready-run')
  await page.clock.install()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.clock.runFor(3000)
  await expect(page.getByRole('button', { name: 'Kirim ulang tindakan' })).toBeVisible()
  expect(actions).toEqual(['start'])
  await expect(page.getByRole('heading', { name: 'Are you ready?' })).toHaveCount(0)
})
