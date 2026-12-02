import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import readExcelFile from 'read-excel-file/node'
import { strFromU8, unzipSync } from 'fflate'
import { mockUi } from './fixtures/studio'
import { sampleTournamentReport } from '../src/test/fixtures/tournament-report'
import type { TournamentHostReport } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const reportPath = '/?view=studio&section=reports&report=report-room'
async function mockReport(page: Page, report = sampleTournamentReport()) {
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/tournaments/report-room/results', route => route.fulfill({ json: { data: report } }))
}

for (const width of [1440, 390]) test(`report summary, participant answers and complete Excel work at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await mockReport(page)
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message))
  await page.goto(reportPath)
  await expect(page.getByRole('heading', { name: 'Laporan', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('heading', { name: 'COC · Sesi 1', exact: true })).toBeVisible()
  await expect(page.locator('.tr-accuracy strong')).toHaveText('63%')
  await expect(page.locator('.tr-podium h3')).toHaveText(['Nadia', 'Fajar', 'Dimas'])
  await expect(page.locator('.tr-page')).toContainText('Hasil sementara. Peringkat dan poin dapat berubah')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (width === 390) {
    const scopeTabsBox = await page.locator('.studio-scope-tabs button').first().boundingBox()
    expect(scopeTabsBox?.height ?? 0).toBeGreaterThanOrEqual(32)
    const metricCols = await page.locator('.tr-metrics').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
    expect(metricCols).toBe(2)
    await page.locator('.tr-podium').scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath(`reports-podium-${width}.png`) })
    await page.locator('.tr-back').scrollIntoViewIfNeeded()
  }
  await page.screenshot({ path: test.info().outputPath(`reports-summary-${width}.png`), fullPage: true })
  await page.getByRole('button', { name: 'Peserta (5)', exact: true }).click()
  await expect(page.locator('.tr-table tbody tr')).toHaveCount(5)
  await expect(page.locator('.tr-table tbody tr').first()).toContainText('Nadia')
  await page.getByRole('button', { name: 'Lihat jawaban Nadia', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nadia', exact: true })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.tr-answer-detail')).toHaveCount(4)
  await expect(dialog.locator('.tr-answer-detail').first()).toContainText('B. Gorontalo')
  await expect(dialog).toContainText('Dibatalkan')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await page.getByLabel('Cari nama atau kelas', { exact: true }).fill('Nadia')
  await expect(page.locator('.tr-table tbody tr')).toHaveCount(1)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/r3\.xlsx$/)
  if (width === 1440) await download.saveAs(test.info().outputPath('report-sample.xlsx'))
  const sheets = await readExcelFile((await download.path())!)
  expect(sheets.map(sheet => sheet.sheet)).toEqual(['Ringkasan', 'Peringkat', 'Soal', 'Jawaban per Soal'])
  expect(sheets[1].data.slice(4)).toHaveLength(5)
  expect(sheets[1].data[4].slice(0, 5)).toEqual([1, 'Nadia', 'VIII A', 200, 100])
  expect(sheets[3].data.slice(4)).toHaveLength(20)
  await page.getByRole('button', { name: 'Soal (4)', exact: true }).click()
  await expect(page.locator('.tr-question')).toHaveCount(4)
  await page.locator('.tr-question').first().locator('summary').click()
  await expect(page.locator('.tr-question').first()).toContainText('Gorontalo ✓ Kunci jawaban')
  await page.screenshot({ path: test.info().outputPath(`reports-questions-${width}.png`), fullPage: true })
  expect(errors).toEqual([])
})

for (const width of [1440, 390]) test(`reports have their own menu, bank links, search, status filters and pagination at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await mockUi(page)
  const report = sampleTournamentReport()
  const summary = { ...report.event, result_state: report.result_state, result_revision: report.result_revision, participants_count: 5, questions_count: 4 }
  await page.route(API + '/api/v1/utiplay/question-banks', route => route.fulfill({ json: { data: [{ id: 'bank-report', title: 'Bank SOAL COC', subject: 'Umum', published_version: 1, questions_count: 150 }] } }))
  await page.route(API + '/api/v1/utiplay/tournaments/capabilities', route => route.fulfill({ json: { data: { enabled: true, capacity: 100 } } }))
  const searches: string[] = []
  await page.route(API + '/api/v1/utiplay/tournaments/reports?**', route => {
    const params = new URL(route.request().url()).searchParams
    searches.push(params.toString())
    return route.fulfill({ json: { data: { events: params.get('q') === 'kosong' ? [] : [{ ...summary, id: params.has('before') ? 'older-room' : 'report-room', title: params.has('before') ? 'Permainan sebelumnya' : summary.title }], next_before: params.has('before') || params.has('q') ? null : 50 } } })
  })
  await page.goto('/?view=studio&game=question-bank')
  await page.getByRole('link', { name: 'Riwayat & laporan', exact: true }).click()
  await expect(page).toHaveURL(/section=reports&bank=bank-report/)
  await expect(page.getByRole('heading', { name: 'Laporan', exact: true })).toBeVisible()
  if (width === 1440) await expect(page.locator('.studio-sidebar').getByRole('button', { name: 'Laporan', exact: true })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('.tr-session')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath(`reports-list-${width}.png`), fullPage: true })
  await page.getByRole('button', { name: 'Muat permainan sebelumnya', exact: true }).click()
  await expect(page.locator('.tr-session')).toHaveCount(2)
  if (width === 390) {
    const sessionCols = await page.locator('.tr-sessions').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
    expect(sessionCols).toBe(2)
    await page.screenshot({ path: test.info().outputPath(`reports-list-two-cols-${width}.png`) })
  }
  await page.getByLabel('Status permainan', { exact: true }).selectOption('completed')
  await expect.poll(() => searches.some(query => query.includes('status=completed'))).toBe(true)
  await page.getByLabel('Cari permainan atau bank soal', { exact: true }).fill('kosong')
  await page.getByRole('button', { name: 'Cari', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Belum ada permainan yang cocok', exact: true })).toBeVisible()
  expect(searches.some(query => query.includes('bank=bank-report') && query.includes('q=kosong'))).toBe(true)
})

test('a failed list request can be retried and private participant data cannot open the teacher report', async ({ page }) => {
  await mockUi(page)
  let unavailable = true
  await page.route(API + '/api/v1/utiplay/tournaments/reports?**', route => unavailable ? route.fulfill({ status: 503, json: { message: 'Coba beberapa saat lagi.' } }) : route.fulfill({ json: { data: { events: [], next_before: null } } }))
  await page.goto('/?view=studio&section=reports')
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 10000 })
  unavailable = false
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Belum ada permainan yang cocok', exact: true })).toBeVisible()
  await page.route(API + '/api/v1/utiplay/tournaments/report-room/results', route => route.fulfill({ json: { data: { ...sampleTournamentReport(), role: 'participant' } } }))
  await page.goto(reportPath)
  await expect(page.getByRole('alert')).toContainText('hanya tersedia untuk guru yang menjadi host')
  await expect(page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true })).toHaveCount(0)
})

test('the Reports menu returns from detail to the list and browser Back restores the report', async ({ page }) => {
  await mockReport(page)
  await page.route(API + '/api/v1/utiplay/tournaments/reports?**', route => route.fulfill({ json: { data: { events: [], next_before: null } } }))
  await page.goto(reportPath)
  await expect(page.getByRole('heading', { name: 'COC · Sesi 1', exact: true })).toBeVisible({ timeout: 20000 })
  await page.locator('.studio-sidebar').getByRole('button', { name: 'Laporan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Belum ada permainan yang cocok', exact: true })).toBeVisible()
  await expect(page).not.toHaveURL(/report=report-room/)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'COC · Sesi 1', exact: true })).toBeVisible()
})

test('a hundred-player five-hundred-question workbook completes without blocking report navigation', async ({ page }) => {
  test.setTimeout(120000)
  const report = sampleTournamentReport()
  report.questions = Array.from({ length: 500 }, (_, index) => ({ ...report.questions[1], id: 'large-' + index, prompt: `Soal ${index + 1}: pilih jawaban yang benar.`, kind: 'main', round: Math.floor(index / 50) + 1 }))
  report.records = Array.from({ length: 100 }, (_, index) => ({ ...report.records[2], id: 'large-player-' + index, name: `Peserta ${index + 1}`, rank: 1, tie_score: 0, score: 50000, correct: 500, wrong: 0, blank: 0, void: 0, answers: Object.fromEntries(report.questions.map(question => [question.id, { choice: 0, kind: 'main', round: question.round!, received_at: Date.parse('2026-10-30T15:20:00Z') }])) })) as TournamentHostReport['records']
  await mockReport(page, report)
  await page.goto(reportPath)
  await expect(page.getByRole('button', { name: 'Soal (500)', exact: true })).toBeVisible()
  const promise = page.waitForEvent('download', { timeout: 90000 })
  const start = performance.now()
  await page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true }).click()
  await page.getByRole('button', { name: 'Peserta (100)', exact: true }).click()
  await expect(page.locator('.tr-table tbody tr')).toHaveCount(100)
  const download = await promise
  const files = unzipSync(new Uint8Array(readFileSync((await download.path())!)))
  const answers = strFromU8(files['xl/worksheets/sheet4.xml'])
  expect(answers).toContain('A1:N50004')
  expect(answers).toContain('Peserta 100')
  expect(answers).toContain('Soal 500:')
  expect(answers.match(/<row /g)).toHaveLength(50003)
  console.log(JSON.stringify({ participants: 100, questions: 500, detail_rows: 50000, export_ms: Math.round(performance.now() - start), bytes: (await download.path()) ? readFileSync((await download.path())!).byteLength : 0 }))
})
