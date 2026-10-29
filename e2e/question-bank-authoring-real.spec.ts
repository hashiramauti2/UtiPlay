import { expect, test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { mockUi } from './fixtures/studio'
import type { BankQuestion } from '../src/services/tournament-api'

const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as { api: string; teacher_token: string } : null
const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

test('500 real stored questions remain editable, recoverable and publishable through the editor', async ({ page, request }, testInfo) => {
  test.skip(!fixture, 'Requires the isolated local API fixture.')
  test.setTimeout(150000)
  expect(fixture!.api).toBe('http://127.0.0.1:8014')
  const questions: BankQuestion[] = Array.from({ length: 500 }, (_, i) => ({ id: randomUUID(), type: 'multiple-choice', prompt: `Soal sintetis ${i + 1}: ${'Pertanyaan panjang untuk mengukur penyuntingan bank. '.repeat(4).trim()}`, options: ['Jawaban A untuk soal sintetis', 'Jawaban B untuk soal sintetis', 'Jawaban C untuk soal sintetis', 'Jawaban D untuk soal sintetis'], answer: i % 4, seconds: 30, topic: 'Pengukuran editor', difficulty: 'easy', image_id: null, image_alt: '', explanation: 'Pembahasan contoh. '.repeat(20).trim() }))
  const created = await request.post(fixture!.api + '/api/v1/utiplay/question-banks', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token }, data: { request_id: randomUUID(), title: 'Bank QA 500 soal nyata', subject: 'QA', requires_login: false, questions } })
  expect(created.ok(), await created.text()).toBe(true)
  const bank = (await created.json()).data as { id: string }
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.teacher_token } }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  const loadStart = performance.now()
  await page.goto('/?view=studio&game=question-bank&pack=' + bank.id)
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toBeVisible({ timeout: 20000 })
  const loadMs = performance.now() - loadStart
  await page.getByLabel('Cari soal atau topik', { exact: true }).fill('Soal sintetis 500:')
  await page.getByRole('button', { name: /^Edit soal 500:/ }).click()
  const editStart = performance.now()
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Soal ke-500 disunting melalui API nyata')
  const editMs = performance.now() - editStart
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  const saveStart = performance.now()
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible({ timeout: 20000 })
  const saveMs = performance.now() - saveStart
  await page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.').check()
  await page.getByRole('button', { name: 'Terbitkan versi bank', exact: true }).click()
  await expect(page.getByText('Versi 1 terbit. Siap dipilih untuk Tournament.')).toBeVisible({ timeout: 20000 })
  const stored = await request.get(fixture!.api + '/api/v1/utiplay/question-banks/' + bank.id, { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
  const data = (await stored.json()).data as { questions: BankQuestion[]; published_version: number }
  expect(data.questions).toHaveLength(500); expect(data.published_version).toBe(1)
  expect(data.questions[499].prompt).toBe('Soal ke-500 disunting melalui API nyata')
  expect(data.questions[0]).toMatchObject(questions[0])
  await page.getByRole('button', { name: 'Pratinjau soal', exact: true }).click()
  await expect(page.locator('.qb-live-preview .ts-prompt')).toContainText('Soal ke-500 disunting melalui API nyata')
  await page.screenshot({ path: testInfo.outputPath('editor-500-projector.png') })
  writeFileSync(testInfo.outputPath('editor-500-metrics.json'), JSON.stringify({ questions: 500, initial_load_ms: Math.round(loadMs), edit_ms: Math.round(editMs), save_ms: Math.round(saveMs), published_version: 1, limitation: 'Desktop browser on development computer with local PHP/SQLite, not a physical phone or hosting benchmark.' }, null, 2))
})
