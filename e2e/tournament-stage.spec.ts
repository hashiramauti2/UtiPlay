import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import readExcelFile from 'read-excel-file/node'
import { randomUUID } from 'node:crypto'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; teacher_token: string; bank_id: string }
const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as Fixture : null
async function connect(page: Page, host = false) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), ...(host ? { Authorization: 'Bearer ' + fixture!.teacher_token } : {}) } }))
}
async function create(request: APIRequestContext, display = 'projector') {
  const response = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }, data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Kuis Live Satu Layar', capacity: 2, questions_per_round: 2, reserve_count: 0, round_limit: 1, identity_mode: 'guest', roster_limit: 60, presentation: { display_mode: display } } })
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as TournamentSnapshot
}
async function join(page: Page, pin: string, name: string) {
  await page.goto('/?game=live-tournament&pin=' + pin)
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  await page.getByLabel('Nama peserta', { exact: true }).fill(name)
  await page.getByLabel('Kelas asal', { exact: true }).fill('VIII A')
  await page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tunggu guru memulai', exact: true })).toBeVisible()
}
test.describe('Panggung live dengan API nyata', () => {
  test.skip(!fixture, 'Requires the isolated tournament fixture.')
  test('one host screen runs LCD game, automatically reveals, advances and retains report', async ({ page, browser, request }) => {
    test.setTimeout(150000)
    const event = await create(request)
    await connect(page, true)
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto('/?game=live-tournament&room=' + event.id)
    const contexts = await Promise.all([browser.newContext({ viewport: { width: 390, height: 844 } }), browser.newContext({ viewport: { width: 390, height: 844 } })])
    try {
      const students = await Promise.all(contexts.map(context => context.newPage()))
      for (const [i, student] of students.entries()) { await connect(student); await join(student, event.pin, 'Pemain ' + (i + 1)) }
      await expect(page.locator('.ts-player-grid .ts-player')).toHaveCount(2)
      await expect(page.getByRole('button', { name: 'Mulai soal ▶', exact: true })).toBeEnabled()
      await expect(page.getByRole('banner')).toHaveCount(1)
      await page.screenshot({ path: test.info().outputPath('live-lobby-real.png') })
      await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click()
      await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true })).toBeVisible({ timeout: 15000 })
      await expect(students[0].getByRole('heading', { name: 'Lihat soal di LCD', exact: true })).toBeVisible()
      await expect(students[0].getByText('Lima', { exact: true })).toHaveCount(0)
      await page.screenshot({ path: test.info().outputPath('live-question-laptop.png') })
      await students[0].screenshot({ path: test.info().outputPath('live-phone-controller.png') })
      await students[0].getByRole('button', { name: 'Pilih A', exact: true }).click()
      await expect(students[0].getByText('Jawaban A diterima. Menunggu hasil…')).toBeVisible()
      await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toHaveCount(0)
      await students[1].getByRole('button', { name: 'Pilih B', exact: true }).click()
      await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toBeVisible({ timeout: 10000 })
      await expect(page.getByText('Jawaban benar: A', { exact: true })).toBeVisible()
      await page.screenshot({ path: test.info().outputPath('live-reveal-laptop.png') })
      const next = page.getByRole('button', { name: 'Soal berikutnya →', exact: true })
      const bounds = await next.boundingBox()
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(768)
      await next.click()
      await expect(students[0].getByRole('button', { name: 'Pilih A', exact: true })).toBeEnabled({ timeout: 15000 })
      await students[0].getByRole('button', { name: 'Pilih A', exact: true }).click()
      await students[1].getByRole('button', { name: 'Pilih A', exact: true }).click()
      await page.getByRole('button', { name: 'Lihat hasil akhir →', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Laporan peserta', exact: true })).toBeVisible()
      await expect(page.locator('.ts-report-row')).toHaveCount(2)
      await page.locator('.ts-report-row').filter({ hasText: 'Pemain 1' }).click()
      await expect(page.getByRole('dialog', { name: 'Jawaban Pemain 1', exact: true })).toContainText('200 poin')
      await expect(page.locator('.ts-answer-review')).toHaveCount(2)
      await page.getByRole('button', { name: 'Tutup Jawaban Pemain 1', exact: true }).click()
      await page.reload()
      await expect(page.locator('.ts-report-row')).toHaveCount(2)
      await page.screenshot({ path: test.info().outputPath('live-report-laptop.png') })
      const history = await request.get(fixture!.api + '/api/v1/utiplay/question-banks/' + fixture!.bank_id + '/history', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
      expect((await history.json()).data.events.some((row: { id: string; participants_count: number }) => row.id === event.id && row.participants_count === 2)).toBe(true)
      await page.goto('/?view=studio&game=question-bank')
      await page.locator('.studio-pack-card').filter({ hasText: 'Bank Tournament QA 150' }).getByRole('link', { name: 'Riwayat & laporan', exact: true }).click()
      await page.locator('.tr-session').filter({ hasText: 'Kuis Live Satu Layar' }).getByRole('link', { name: 'Buka laporan', exact: true }).first().click()
      await expect(page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Peserta (2)', exact: true }).click()
      await expect(page.locator('.tr-table tbody tr')).toHaveCount(2)
      const downloaded = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true }).click()
      const workbook = await readExcelFile((await (await downloaded).path())!)
      const actualResults = await request.get(fixture!.api + '/api/v1/utiplay/tournaments/' + event.id + '/results', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
      const actualRecords = (await actualResults.json()).data.records as { rank: number; name: string; class_name: string; score: number; tie_score: number }[]
      expect(workbook[1].data.slice(4).map(row => row.slice(0, 5))).toEqual(actualRecords.map(record => [record.rank, record.name, record.class_name, record.score, record.tie_score]))
    } finally { await Promise.all(contexts.map(context => context.close())) }
  })
  test('without LCD students see full question, and teacher chooses the mode before opening lobby', async ({ page, browser, request }) => {
    test.setTimeout(90000)
    await connect(page, true)
    await page.goto('/?game=live-tournament&host=1&bank=' + fixture!.bank_id)
    await page.getByRole('radio', { name: 'Tanpa LCD', exact: false }).check()
    await page.getByLabel('Batas pemain', { exact: true }).fill('1')
    await page.getByRole('button', { name: 'Buka lobby live →', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Siapa yang siap bermain?', exact: true })).toBeVisible()
    const event = new URL(page.url()).searchParams.get('room')!
    const snapshot = await request.get(fixture!.api + '/api/v1/utiplay/tournaments/' + event + '/snapshot', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
    const value = (await snapshot.json()).data as TournamentSnapshot
    expect(value.presentation!.display_mode).toBe('devices')
    expect(value.identity_mode).toBe('guest')
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    try { const student = await context.newPage(); await connect(student); await join(student, value.pin, 'Siswa Tanpa LCD'); await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click(); await expect(student.getByRole('heading', { name: /Soal contoh/ })).toBeVisible({ timeout: 15000 }); await expect(student.getByRole('button', { name: 'Pilih A', exact: true })).toContainText('Lima'); await student.screenshot({ path: test.info().outputPath('live-phone-with-question.png') }) } finally { await context.close() }
  })
  test('teacher saves a three-minute question and enforces login from bank settings', async ({ page, request }) => {
    test.setTimeout(90000)
    const response = await request.post(fixture!.api + '/api/v1/utiplay/question-banks', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }, data: { request_id: randomUUID(), title: 'Kuis Matematika Wajib Akun', subject: 'Matematika', requires_login: false, questions: [{ id: 'math-one', type: 'multiple-choice', prompt: 'Hitung luas persegi dengan sisi 12 cm.', options: ['144 cm²', '48 cm²'], answer: 0, seconds: 20, topic: 'Bangun datar', difficulty: 'medium', image_id: null, image_alt: '', explanation: 'Luas = sisi × sisi.' }] } })
    expect(response.ok(), await response.text()).toBe(true)
    const bank = (await response.json()).data as { id: string }
    await connect(page, true)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/?view=studio&game=question-bank&pack=' + bank.id)
    await page.getByRole('button', { name: 'Properti soal', exact: true }).click()
    await page.getByLabel('Waktu (detik)', { exact: true }).fill('180')
    await page.getByRole('button', { name: 'Tutup properti soal', exact: true }).click()
    await page.getByText('Pengaturan bank', { exact: false }).first().click()
    await page.getByLabel('Wajib login Google / UtiClass untuk bermain', { exact: true }).check()
    await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
    await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
    await page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.', { exact: true }).check()
    await page.getByRole('button', { name: 'Terbitkan versi bank', exact: true }).click()
    await expect(page.getByText('Versi 1 terbit. Siap dipilih untuk Tournament.', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Mainkan live', exact: true }).click()
    await expect(page.getByText('Bank ini mewajibkan login Google / UtiClass sesuai pengaturan editor.', { exact: false })).toBeVisible()
    await expect(page.getByLabel('Cara peserta masuk', { exact: true })).toHaveValue('account')
    await expect(page.getByLabel('Cara peserta masuk', { exact: true })).toBeDisabled()
    const saved = await request.get(fixture!.api + '/api/v1/utiplay/question-banks/' + bank.id, { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
    expect((await saved.json()).data).toMatchObject({ requires_login: true, questions: [{ seconds: 180 }] })
  })
})

test('54 synthetic players fit as 24 cards on a laptop with the rest in More', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await mockUi(page)
  const snapshot: TournamentSnapshot = { id: 'stage-room', title: 'Lomba Sumpah Pemuda', pin: 'T123456', role: 'host', status: 'lobby', phase: 'waiting', sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0, count: 0, kind: null, remaining_questions: 150, reserve_count: 0, capacity: 54, questions_per_round: 20, identity_mode: 'guest', result_state: 'provisional', result_revision: 1, joined_count: 54, expected_count: 54, ready_count: 54, answered_count: 0, question: null, ranking: [], me: null, presentation: { display_mode: 'projector', total_questions: 150 }, participants: Array.from({ length: 54 }, (_, i) => ({ id: 'student-' + i, name: 'Siswa ' + String(i + 1).padStart(2, '0'), class_name: 'VIII ' + String.fromCharCode(65 + Math.floor(i / 3)), joined: true, ready: true, revoked: false, connected: true })) }
  await page.route(API + '/api/v1/utiplay/tournaments/stage-room/snapshot', route => route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=live-tournament&room=stage-room')
  await expect(page.locator('.ts-player-grid .ts-player')).toHaveCount(24)
  const more = page.getByRole('button', { name: '+30 lainnya · Lihat semua pemain', exact: true })
  await expect(more).toBeVisible()
  expect((await more.boundingBox())!.y).toBeLessThan(650)
  await page.screenshot({ path: 'test-results/live-stage-54-laptop.png' })
  await more.click()
  await expect(page.getByRole('dialog', { name: 'Semua pemain', exact: true }).locator('.ts-player')).toHaveCount(54)
  await expect(page.getByRole('dialog', { name: 'Semua pemain', exact: true })).toContainText('Siswa 54')
  await page.getByRole('button', { name: 'Tutup Semua pemain', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Semua pemain', exact: true })).not.toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
