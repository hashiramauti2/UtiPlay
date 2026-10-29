import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; teacher_token: string; bank_id: string }
const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as Fixture : null
async function connect(page: Page, host = false) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), ...(host ? { Authorization: 'Bearer ' + fixture!.teacher_token } : {}) } }))
}

test('bank cycle survives new games, exhausts the short final game and resets only on the following game', async ({ page, browser, request }) => {
  test.skip(!fixture, 'Requires the isolated Tournament API fixture.')
  test.setTimeout(180000)
  const headers = { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }
  const saved = await request.post(fixture!.api + '/api/v1/utiplay/question-banks', { headers, data: { request_id: randomUUID(), title: 'Siklus browser QA', subject: 'Matematika', questions: Array.from({ length: 5 }, (_, i) => ({ id: 'cycle-' + i, type: 'multiple-choice', prompt: `Soal siklus ${i + 1}: pilih Lima.`, options: ['Lima', 'Enam'], answer: 0, seconds: 60, topic: 'Uji', difficulty: 'easy', explanation: 'Lima adalah jawaban benar.' })) } })
  expect(saved.ok(), await saved.text()).toBe(true)
  const bank = (await saved.json()).data as { id: string; revision: number }
  const published = await request.post(fixture!.api + '/api/v1/utiplay/question-banks/' + bank.id + '/publish', { headers, data: { revision: bank.revision, reviewed: true } })
  expect(published.ok(), await published.text()).toBe(true)
  await connect(page, true)
  await page.goto('/?game=live-tournament&host=1&bank=' + bank.id)
  const seen: string[] = []
  for (const [game, count] of [2, 2, 1].entries()) {
    await expect(page.getByRole('checkbox', { name: 'Lanjutkan siklus bank antar permainan' })).toBeChecked()
    await expect(page.locator('.tor-bank-cycle')).toContainText(`${5 - game * 2} tersisa`)
    if (game > 0) await expect(page.getByLabel('Soal per babak', { exact: true })).toHaveValue('2')
    await page.getByLabel('Soal per babak', { exact: true }).fill('2')
    await page.getByRole('button', { name: 'Buka lobby live →', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Siapa yang siap bermain?', exact: true })).toBeVisible()
    const pin = await page.locator('.tor-pin').count() ? await page.locator('.tor-pin').textContent() : await page.locator('.ts-pin strong').textContent()
    const studentContext = await browser.newContext()
    try {
      const student = await studentContext.newPage()
      await connect(student)
      await student.goto('/?game=live-tournament&pin=' + pin?.trim())
      await student.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
      await student.getByLabel('Nama peserta', { exact: true }).fill('Siswa Siklus ' + game)
      await student.getByLabel('Kelas asal', { exact: true }).fill('VIII A')
      await student.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
      await expect(student.getByRole('heading', { name: 'Tunggu guru memulai', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click()
      for (let i = 0; i < count; i++) {
        await expect(student.getByRole('button', { name: 'Pilih A', exact: true })).toBeEnabled({ timeout: 15000 })
        const prompt = await page.locator('.ts-prompt h1').textContent()
        expect(seen).not.toContain(prompt)
        seen.push(prompt!)
        await student.getByRole('button', { name: 'Pilih A', exact: true }).click()
        await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toBeVisible({ timeout: 12000 })
        await page.getByRole('button', { name: i + 1 === count ? 'Lihat hasil akhir →' : 'Soal berikutnya →', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Permainan selesai!', exact: true })).toBeVisible()
      await page.reload()
      await expect(page.locator('.ts-cycle-summary')).toContainText(`Siklus 1 · ${Math.max(0, 3 - game * 2)} dari 5 soal belum diundi`)
      await page.getByRole('link', { name: game === 2 ? 'Main lagi · mulai siklus baru →' : 'Main lagi dari sisa bank →', exact: true }).click()
    } finally { await studentContext.close() }
  }
  expect(new Set(seen).size).toBe(5)
  await expect(page.locator('.tor-bank-cycle')).toContainText('Berikutnya siklus 2')
  await page.getByRole('button', { name: 'Buka lobby live →', exact: true }).click()
  await expect(page.locator('.ts-cycle-summary')).toContainText('Siklus 2 · 5 dari 5 soal belum diundi')
  await page.screenshot({ path: test.info().outputPath('bank-cycle-second.png') })
})
