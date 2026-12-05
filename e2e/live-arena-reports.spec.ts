import { expect, test } from '@playwright/test'
import type { LiveReportDetail, LiveReportRoom } from '../src/services/live-api'
import { mockUi } from './fixtures/studio'

const api = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const reports = `${api}/api/v1/utiplay/rooms/reports`
const reportPage = '/?view=studio&section=reports&kind=live'

const room: LiveReportRoom = {
  id: 'race-report', title: 'Race IPA', mode: 'arcade-race', ruleset: 'arcade-race.v1', status: 'finished',
  is_live: false, is_host: true, host_name: 'Guru Uji', participant_count: 1, student_count: 1,
  question_count: 1, top_score: 300, winner_names: ['Sari'], class_names: ['IX A'], outcome: null,
  created_at: '2026-12-04T17:00:00Z', finished_at: '2026-12-04T17:05:00Z', expires_at: null,
}

const detail: LiveReportDetail = {
  room: { ...room, current_round: 1 },
  participants: [{
    id: 'student', name: 'Sari', class_name: 'IX A', account_source: 'uticlass', account_role: 'student', is_student: true,
    score: 300, correct: 1, answered: 1, total: 1, completed: 1, lives: null, practice_score: null, contribution: null,
    is_winner: true, rank: 1, rounds: [{ round: 1, answered: true, correct: true, points: 300, practice_points: 0 }],
  }],
}

for (const width of [1440, 390]) {
  test(`a host can filter rooms and open the Race result at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await mockUi(page)
    await page.route(/\/api\/v1\/utiplay\/tournaments\/reports(?:\?.*)?$/, (route) =>
      route.fulfill({ json: { data: { events: [], next_before: null } } }))
    await page.route(`${reports}**`, (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith(`/${room.id}`)) return route.fulfill({ json: { data: detail } })
      return route.fulfill({ json: { data: [room], meta: { page: 1, last_page: 1, total: 1, per_page: 20, classes: ['IX A'] } } })
    })

    await page.goto('/?view=studio&section=reports')
    await page.getByRole('button', { name: 'Live Arena & Battle', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Race IPA' })).toBeVisible()

    const filtered = page.waitForRequest((request) => new URL(request.url()).searchParams.get('class_name') === 'IX A')
    await page.getByRole('combobox', { name: 'Kelas', exact: true }).selectOption('IX A')
    await filtered
    const dated = page.waitForRequest((request) => new URL(request.url()).searchParams.get('from') === '2026-12-05')
    await page.getByLabel('Dari tanggal (WITA)').fill('2026-12-05')
    await dated

    await page.getByRole('link', { name: 'Lihat laporan' }).click()
    await expect(page).toHaveURL(/report=race-report/)
    await expect(page.getByRole('heading', { name: 'Race IPA' })).toBeVisible()
    await expect(page.getByRole('row', { name: /Sari/ })).toContainText('Pemenang')
    await page.locator('summary').filter({ hasText: '1/1 benar' }).click()
    await expect(page.getByText('R1', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    await page.goBack()
    await expect(page.getByRole('link', { name: 'Race IPA' })).toBeVisible()
  })
}

test('the report tab can retry when the reporting migration is pending', async ({ page }) => {
  await mockUi(page)
  let ready = false
  await page.route(reports, (route) => ready
    ? route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, per_page: 20, classes: [] } } })
    : route.fulfill({ status: 503, json: { message: 'Laporan Live Arena sedang disiapkan. Permainan tetap tersedia.' } }))

  await page.goto(reportPage)
  await expect(page.getByRole('alert')).toContainText('Laporan Live Arena sedang disiapkan', { timeout: 12000 })
  ready = true
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page.getByRole('heading', { name: 'Belum ada sesi yang cocok' })).toBeVisible()
})
