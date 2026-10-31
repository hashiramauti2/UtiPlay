import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const preview = '/e2e/fixtures/podium-preview.html'

test('Arcade podium reveals in sequence, replays, skips, and returns to the session summary', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto(preview)
  await expect(page.locator('.tp-stage')).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan semua' }).click()
  await expect(page.getByRole('list', { name: 'Tiga pemain teratas' })).toContainText('Nayla Putri')
  await expect(page.locator('.tp-place-0 .tp-score')).toContainText('18.750')
  await expect(page.getByText('Hasil final · Disahkan guru', { exact: true })).toBeVisible()
  await expect(page.locator('.tp-winner')).toHaveCount(3)
  const heading = (await page.locator('.tp-heading').boundingBox())!
  for (const character of await page.locator('.tp-character').all()) {
    expect((await character.boundingBox())!.y).toBeGreaterThanOrEqual(heading.y + heading.height)
  }
  const actions = (await page.locator('.tp-actions').boundingBox())!
  const footer = (await page.locator('.ts-controls').boundingBox())!
  expect(actions.y + actions.height).toBeLessThanOrEqual(footer.y + 1)
  await page.screenshot({ path: 'test-results/podium-laptop.png' })
  await page.getByRole('button', { name: 'Putar perayaan', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Tampilkan semua' })).toBeVisible()
  await expect(page.locator('.tp-stage')).toHaveCount(1)
  await expect.poll(() => page.locator('.tp-place-2').evaluate(el => getComputedStyle(el).opacity)).toBe('1')
  expect(await page.locator('.tp-place-0').evaluate(el => getComputedStyle(el).opacity)).toBe('0')
  await expect.poll(() => page.locator('.tp-place-0').evaluate(el => getComputedStyle(el).opacity), { timeout: 8000 }).toBe('1')
  await page.getByRole('button', { name: 'Ringkasan sesi', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Papan Peringkat Seluruh Peserta', exact: true })).toBeVisible()
  await expect(page.locator('.ts-report-row')).toHaveCount(54)
  await expect(page.locator('.tp-awards canvas')).toHaveCount(0)
  await page.getByRole('tab', { name: '🏆 Podium Juara', exact: true }).click()
  await expect(page.locator('.tp-stage')).toBeVisible()
  expect(errors).toEqual([])
})

for (const [width, height] of [[1920, 1080], [768, 1024], [390, 844], [320, 568]]) {
  test(`Arcade podium fits ${width}×${height} with long names`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(preview + '?long')
    await expect(page.locator('.tp-stage')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    for (const label of await page.locator('.tp-winner').all()) {
      const bounds = (await label.boundingBox())!
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
      expect(await label.locator('.tp-name').innerText()).not.toBe('')
      const heading = (await page.locator('.tp-heading').boundingBox())!
      expect((await label.locator('.tp-character').boundingBox())!.y).toBeGreaterThanOrEqual(heading.y + heading.height)
    }
    await page.getByRole('button', { name: 'Ringkasan sesi', exact: true }).scrollIntoViewIfNeeded()
    await expect(page.getByRole('button', { name: 'Ringkasan sesi', exact: true })).toBeInViewport()
    await page.screenshot({ path: `test-results/podium-${width}.png`, fullPage: true })
  })
}

for (const count of [1, 3]) test(`short laptop keeps ${count} winners and all celebration actions above the host footer`, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(preview + '?count=' + count)
  await expect(page.locator('.tp-winner')).toHaveCount(count)
  const actions = (await page.locator('.tp-actions').boundingBox())!
  const footer = (await page.locator('.ts-controls').boundingBox())!
  expect(actions.y + actions.height).toBeLessThanOrEqual(footer.y + 1)
  for (const button of await page.locator('.tp-actions button').all()) await expect(button).toBeInViewport()
  await page.screenshot({ path: `test-results/podium-short-${count}.png` })
})

test('results animate without WebGL and support replay', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(preview + '?provisional')
  await expect(page.locator('.tp-stage')).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan semua' }).click()
  await expect(page.getByText('Hasil sementara · Belum disahkan guru', { exact: true })).toBeVisible()
  await expect(page.locator('.tp-place-0')).toContainText('Nayla Putri')
  await page.screenshot({ path: 'test-results/podium-fallback.png' })
  await page.getByRole('button', { name: 'Putar perayaan', exact: true }).click()
  await expect(page.locator('.tp-stage')).toBeVisible()
})

for (const count of [0, 1, 2]) {
  test(`podium handles ${count} players without inventing winners`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(preview + '?count=' + count)
    await expect(page.locator('.tp-winner')).toHaveCount(count)
    if (!count) {
      await expect(page.getByRole('heading', { name: 'Belum ada peserta dalam peringkat' })).toBeVisible()
      await expect(page.locator('.tp-awards canvas')).toHaveCount(0)
    } else {
      await expect(page.locator('.tp-stage')).toBeVisible()
      if (count === 1) {
        const winner = (await page.locator('.tp-winner').boundingBox())!
        const stage = (await page.locator('.tp-stage').boundingBox())!
        expect(Math.abs(winner.x + winner.width / 2 - stage.x - stage.width / 2)).toBeLessThan(2)
        await page.screenshot({ path: 'test-results/podium-single.png' })
      }
    }
  })
}

test('tied ranks retain server ranks and tie scores on the projection', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(preview + '?count=3&ties&projection')
  await expect(page.locator('.tp-stage')).toBeVisible()
  await expect(page.locator('.tp-rank')).toHaveText(['1', '1', '1'])
  await expect(page.locator('.tp-tie')).toHaveText(['+100 pemecah seri', '+100 pemecah seri', '+100 pemecah seri'])
  await expect(page.getByText('Peringkat sama mengikuti hasil seri dari sesi.', { exact: true })).toBeVisible()
})

test('characters move, can pause, and respect reduced motion without replaying on updates', async ({ page }) => {
  await page.goto(preview + '?poll')
  await expect(page.locator('.tp-stage.is-complete')).toBeVisible()
  await expect(page.locator('.tp-place-0 [data-character="momo"]')).toBeVisible()
  expect(await page.locator('.tp-place-0 .tc-body').evaluate(el => getComputedStyle(el).animationName)).toBe('tc-sway')
  await page.getByRole('button', { name: 'Jeda gerakan', exact: true }).click()
  expect(await page.locator('.tp-place-0 .tc-body').evaluate(el => getComputedStyle(el).animationPlayState)).toBe('paused')
  await page.getByRole('button', { name: 'Lanjutkan gerakan', exact: true }).click()
  const score = await page.locator('.tp-place-0 .tp-score').innerText()
  await expect.poll(() => page.locator('.tp-place-0 .tp-score').innerText()).not.toBe(score)
  await expect(page.locator('.tp-stage.is-complete')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tampilkan semua' })).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await page.locator('.tp-place-0 .tc-body').evaluate(el => getComputedStyle(el).animationName)).toBe('none')
  await expect(page.getByRole('button', { name: 'Tampilkan semua' })).toHaveCount(0)
})

for (const role of ['host', 'participant', 'projection'] as const) {
  test(`app result route renders the Arcade podium for ${role}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mockUi(page)
    const ranking = ['Nayla Putri', 'Rizky Pratama', 'Aisyah Zahra'].map((name, i) => ({ id: 'player-' + i, name, class_name: 'IX A', rank: i + 1, score: 2000 - i * 100, tie_score: 0 }))
    const snapshot: TournamentSnapshot = { id: 'podium-route', title: 'Podium melalui rute aplikasi', pin: 'T123456', role, status: 'finished', phase: 'finished', sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 1, index: 19, count: 20, kind: 'main', remaining_questions: 130, reserve_count: 0, capacity: 60, questions_per_round: 20, identity_mode: 'guest', result_state: 'final', result_revision: 1, joined_count: 3, expected_count: 3, ready_count: 3, answered_count: 3, question: null, ranking, participants: [], me: null, presentation: { display_mode: 'projector', total_questions: 20 } }
    const api = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
    await page.route(api + '/api/v1/utiplay/tournaments/podium-route/**', async route => {
      const path = new URL(route.request().url()).pathname
      const data = path.endsWith('/snapshot') ? snapshot : path.endsWith('/results') ? { records: (role === 'participant' ? ranking.slice(0, 1) : ranking).map(p => ({ ...p, revoked: false, correct: 20, wrong: 0, blank: 0, answers: {}, round_scores: {} })), questions: [], result_state: 'final', result_revision: 1 } : { enabled: false }
      await route.fulfill({ json: { data } })
    })
    await page.goto((process.env.PODIUM_PRODUCTION_URL || '') + '/?game=live-tournament&room=podium-route' + (role === 'projection' ? '&projection=1' : ''))
    await expect(page.locator('.tp-stage')).toBeVisible()
    await expect(page.locator('.tp-winner')).toHaveCount(3)
    await expect(page.locator('.tp-place-0')).toContainText('Nayla Putri')
    await page.getByRole('button', { name: 'Ringkasan sesi', exact: true }).click()
    if (role === 'projection') await expect(page.locator('.ts-report-row')).toHaveCount(0)
    else await expect(page.locator('.ts-report-row')).toHaveCount(role === 'participant' ? 1 : 3)
    expect(errors).toEqual([])
  })
}
