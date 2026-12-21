import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as { api: string; teacher_token: string; bank_id: string } : null

function lobby(id: string, count: number): TournamentSnapshot {
  return { id, title: 'Tournament 100 pemain', pin: 'T123456', role: 'host', status: 'lobby', phase: 'waiting', sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0, count: 0, kind: null, remaining_questions: 150, reserve_count: 0, capacity: 100, questions_per_round: 20, identity_mode: 'guest', result_state: 'provisional', result_revision: 1, joined_count: count, expected_count: count, ready_count: count, answered_count: 0, question: null, ranking: [], me: null, presentation: { display_mode: 'projector', reading_seconds: 3, total_questions: 20 }, can_change_display: true, participants: Array.from({ length: count }, (_, index) => ({ id: 'student-' + index, name: 'Siswa ' + String(index + 1).padStart(3, '0'), class_name: 'Kelas ' + (Math.floor(index / 3) + 1), joined: true, ready: true, revoked: false, connected: true })) }
}

for (const viewport of [{ width: 1366, height: 768, visible: 24 }, { width: 1920, height: 1080, visible: 54 }]) test(`100 players stay accessible in the lobby at ${viewport.width}px`, async ({ page }) => {
  await page.setViewportSize(viewport)
  await mockUi(page)
  const snapshot = lobby('hundred-room', 100)
  await page.route(API + '/api/v1/utiplay/tournaments/hundred-room/snapshot', route => route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=live-tournament&room=hundred-room')
  await expect(page.locator('.ts-head-count')).toHaveText('100/100 pemain')
  await expect(page.locator('.ts-player-grid .ts-player')).toHaveCount(viewport.visible)
  await expect(page.getByRole('button', { name: 'Mulai soal ▶', exact: true })).toBeInViewport()
  await page.screenshot({ path: test.info().outputPath(`lobby-100-${viewport.width}.png`) })
  await page.getByRole('button', { name: `+${100 - viewport.visible} lainnya · Lihat semua pemain`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Semua pemain', exact: true })
  await expect(dialog.locator('.ts-player')).toHaveCount(100)
  await expect(dialog).toContainText('Siswa 100')
})

test('host setup sends the configured hundred-player limit and question-reading duration', async ({ page }) => {
  await mockUi(page)
  const snapshot = lobby('setup-room', 0)
  let sent: Record<string, unknown> | undefined
  await page.route(API + '/api/v1/utiplay/tournaments**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/capabilities')) await route.fulfill({ json: { data: { enabled: true, capacity: 100, presentation: true, account_join: true, question_intro: true } } })
    else if (route.request().method() === 'POST') { sent = route.request().postDataJSON(); await route.fulfill({ json: { data: snapshot } }) }
    else await route.fulfill({ json: { data: path.endsWith('/snapshot') ? snapshot : [] } })
  })
  await page.route(API + '/api/v1/utiplay/question-banks', route => route.fulfill({ json: { data: [{ id: 'bank-100', title: 'Bank IPA', subject: 'IPA', revision: 1, published_version: 1, questions_count: 150 }] } }))
  await page.goto('/?game=live-tournament&host=1')
  await page.getByLabel('Bank soal', { exact: true }).selectOption('bank-100')
  await expect(page.getByLabel('Batas pemain', { exact: true })).toHaveAttribute('max', '100')
  await page.getByLabel('Batas pemain', { exact: true }).fill('100')
  await page.locator('.tor-setup-advanced summary').click()
  await page.getByLabel('Waktu membaca sebelum hitung mundur (opsional, detik)', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Buka lobby live →', exact: true }).click()
  await expect(page.locator('.ts-head-count')).toHaveText('0/100 pemain')
  expect(sent).toMatchObject({ capacity: 100, roster_limit: 100, presentation: { display_mode: 'projector', reading_seconds: 5 } })
})

test('device questions preserve complete readable copy on a phone', async ({ page }) => {
  await mockUi(page)
  await page.setViewportSize({ width: 320, height: 568 })
  const prompt = 'Baca kalimat ini dan pilih jawaban yang sesuai. '.repeat(10).trim()
  const state: TournamentSnapshot = {
    ...lobby('phone-question', 1), role: 'participant', status: 'active', phase: 'answering', count: 1,
    presentation: { display_mode: 'devices' }, deadline: Date.now() + 60000,
    me: { id: 'student-0', name: 'Siswa', class_name: 'VII', ready: true, answered: false, choice: null, can_answer: true },
    question: { id: 'q1', type: 'multiple-choice', prompt, options: ['A', 'B', 'C', 'D'], seconds: 60, difficulty: 'easy', topic: '', image_url: null },
  }
  await page.route(API + '/api/v1/utiplay/tournaments/phone-question/snapshot', route => route.fulfill({ json: { data: state } }))
  await page.goto('/?game=live-tournament&room=phone-question')
  await expect(page.locator('.ts-prompt h1')).toHaveText(prompt)
  for (const text of await page.locator('.ts-prompt h1, .ts-answer strong').all()) {
    expect(await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(15)
  }
  const last = page.getByRole('button', { name: 'Pilih D', exact: true })
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport()
})

async function connect(page: Page, host = false) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), ...(host ? { Authorization: 'Bearer ' + fixture!.teacher_token } : {}) } }))
}

test('real API shows the question before options and switches LCD to full phone content without losing an answer', async ({ page, browser, request }) => {
  test.skip(!fixture, 'Requires the isolated tournament API fixture.')
  test.setTimeout(90000)
  expect(fixture!.api).toMatch(/^http:\/\/127\.0\.0\.1:8014$/)
  const response = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }, data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Baca soal, siap, jawab!', capacity: 100, questions_per_round: 1, reserve_count: 0, round_limit: 1, identity_mode: 'guest', roster_limit: 100, presentation: { display_mode: 'projector', reading_seconds: 3 } } })
  expect(response.ok(), await response.text()).toBe(true)
  const event = (await response.json()).data as TournamentSnapshot
  await connect(page, true)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/?game=live-tournament&room=' + event.id)
  const contexts = await Promise.all([browser.newContext({ viewport: { width: 390, height: 844 } }), browser.newContext({ viewport: { width: 390, height: 844 } })])
  try {
    const students = await Promise.all(contexts.map(context => context.newPage()))
    for (const [index, student] of students.entries()) {
      await connect(student)
      await student.goto('/?game=live-tournament&pin=' + event.pin)
      await student.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
      await student.getByLabel('Nama peserta', { exact: true }).fill('Pemain uji ' + (index + 1))
      await student.getByLabel('Kelas asal', { exact: true }).fill('VIII A')
      await student.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
      await expect(student.getByRole('heading', { name: 'Tunggu guru memulai', exact: true })).toBeVisible()
    }
    await expect(page.locator('.ts-player-grid .ts-player')).toHaveCount(2)
    await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click()
    await expect(page.locator('.ts-question.is-intro .ts-prompt h1')).toContainText('pilih Lima.')
    await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true })).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath('live-question-reading.png') })
    await expect(page.locator('.ts-intro-message > span')).toHaveText('Bersiap menjawab', { timeout: 10000 })
    await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true })).toHaveCount(0)
    await page.screenshot({ path: test.info().outputPath('live-question-countdown.png') })
    await expect(students[0].getByRole('button', { name: 'Pilih A', exact: true })).toBeEnabled({ timeout: 10000 })
    await students[0].getByRole('button', { name: 'Pilih A', exact: true }).click()
    await expect(students[0].getByText('Jawaban A diterima. Menunggu hasil…', { exact: true })).toBeVisible()
    await expect(students[1].getByRole('heading', { name: 'Lihat soal di LCD', exact: true })).toBeVisible()
    await students[1].screenshot({ path: test.info().outputPath('live-phone-lcd.png') })
    await page.getByRole('button', { name: 'Kelola permainan', exact: true }).click()
    await page.getByLabel('Soal di layar siswa', { exact: true }).selectOption('devices')
    await expect(students[1].locator('.ts-prompt h1')).toContainText('pilih Lima.', { timeout: 10000 })
    await expect(students[1].getByRole('button', { name: 'Pilih A', exact: true })).toContainText('Lima')
    await expect(students[0].getByRole('button', { name: 'Pilih A', exact: true })).toBeDisabled()
    await expect(students[0].getByText('Jawaban A diterima. Menunggu hasil…', { exact: true })).toBeVisible()
    await students[1].screenshot({ path: test.info().outputPath('live-phone-full-question.png') })
    await page.getByLabel('Soal di layar siswa', { exact: true }).selectOption('projector')
    await expect(students[1].getByRole('heading', { name: 'Lihat soal di LCD', exact: true })).toBeVisible({ timeout: 10000 })
    await page.getByRole('button', { name: 'Tutup Kelola permainan', exact: true }).click()
    await students[1].getByRole('button', { name: 'Pilih B', exact: true }).click()
    await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toBeVisible({ timeout: 10000 })
    await page.getByRole('button', { name: 'Lihat hasil akhir →', exact: true }).click()
    await expect(page.locator('.ts-report-row')).toHaveCount(2)
    await expect(page.locator('.ts-report-row').filter({ hasText: 'Pemain uji 1' })).toContainText('100')
    await expect(page.locator('.ts-report-row').filter({ hasText: 'Pemain uji 2' })).toContainText('0')
  } finally {
    await Promise.all(contexts.map(context => context.close()))
  }
})
