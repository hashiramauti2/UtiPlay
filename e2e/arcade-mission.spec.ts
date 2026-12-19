import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

import type { ArcadeMissionSummary, ArcadeSnapshot } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

function mission(overrides: Partial<ArcadeMissionSummary['mission']> = {}): ArcadeMissionSummary {
  return {
    id: 'mission-1', short_code: 'misi123', title: 'Petualangan Tata Surya', description: 'Kenali planet lewat tiga tahap.', subject: 'IPA',
    version: 1, ruleset: 'arcade.mission.v1', cover: { preset: 'cards' }, is_teacher_preview: false, types: ['multiple-choice', 'true-false'], questions_count: 6,
    mission: {
      version: 1, ruleset: 'arcade.mission.v1', title: 'Petualangan Tata Surya', attempts_per_stage: 2, cooldown_minutes: 0,
      stages: [
        { index: 0, id: 'stage-1', title: 'Planet dalam', instructions: 'Kenali planet terdekat Matahari.', seconds: 300, passing_score: 80, questions_count: 2, state: 'available', unlocked: true, passed: false, attempts: 0, attempts_left: 2, best_ratio: null, passed_at: null, cooldown_until: null },
        { index: 1, id: 'stage-2', title: 'Planet luar', instructions: '', seconds: 420, passing_score: 80, questions_count: 2, state: 'locked', unlocked: false, passed: false, attempts: 0, attempts_left: 2, best_ratio: null, passed_at: null, cooldown_until: null },
        { index: 2, id: 'stage-3', title: 'Misi akhir', instructions: '', seconds: 600, passing_score: 90, questions_count: 2, state: 'locked', unlocked: false, passed: false, attempts: 0, attempts_left: 2, best_ratio: null, passed_at: null, cooldown_until: null },
      ],
      completed: false, next_stage: 0, ongoing: null,
      ...overrides,
    },
  }
}

async function mockMissions(page: Page, list: ArcadeMissionSummary[]) {
  await mockUi(page)
  await page.route(`${API}/api/v1/utiplay/arcade/missions`, route => route.fulfill({ json: { data: { missions: list } } }))
  await page.route(`${API}/api/v1/utiplay/arcade/missions/*`, (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop()
    const found = list.find(item => item.id === id)
    return found ? route.fulfill({ json: { data: found } }) : route.fulfill({ status: 404, json: {} })
  })
}

function missionSnapshot(overrides: Partial<ArcadeSnapshot> = {}): ArcadeSnapshot {
  const now = Date.now()
  return {
    id: 'mission-run-1', pack_id: 'mission-1', title: 'Petualangan Tata Surya', version: 1, ruleset: 'arcade.mission.v1', sequence: 1, index: 0, count: 2, phase: 'playing',
    server_now: now, deadline: now + 300_000, remaining_ms: 300_000, score: 0, results: [], feedback: 'start',
    question: { id: 'q1', type: 'multiple-choice', title: 'Planet terdekat Matahari', seconds: 300, prompt: 'Planet manakah yang paling dekat dengan Matahari?', options: ['Merkurius', 'Venus', 'Bumi', 'Mars'], answer: -1 },
    units: 1, puzzle: null, deck: [], order: [0, 1, 2, 3], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
    flow: { mode: 'mission', seconds: 300, bonusSeconds: 0, bonusCapSeconds: 0 }, autoAdvanceAt: null,
    run_kind: 'mission', attempt_number: 1,
    mission: { stage_index: 0, stage_count: 3, stage_title: 'Planet dalam', passing_score: 80, ratio: 0, passed: false, result: null },
    ...overrides,
  }
}

test('mission map lists stages, locks the next ones and starts an available stage', async ({ page }) => {
  await mockMissions(page, [mission()])
  let createBody: Record<string, unknown> | null = null
  await page.route(`${API}/api/v1/utiplay/arcade/catalog/mission-1/runs`, async (route) => {
    createBody = route.request().postDataJSON()
    await route.fulfill({ status: 201, json: { data: missionSnapshot() } })
  })
  await page.route(`${API}/api/v1/utiplay/arcade/runs/mission-run-1`, route => route.fulfill({ json: { data: missionSnapshot() } }))

  await page.goto('/?game=arcade&view=missions')
  await expect(page.getByRole('heading', { name: 'Petualangan bertahap' })).toBeVisible({ timeout: 25_000 })
  await expect(page.getByRole('button', { name: /Misi Saya/ })).toHaveCount(0)
  const map = page.getByRole('list', { name: 'Peta tahap misi' })
  await expect(map.locator('> li')).toHaveCount(3)
  await expect(map.locator('> li').nth(0)).toContainText('Siap dikerjakan')
  await expect(map.locator('> li').nth(1)).toContainText('Terkunci')
  await expect(map.locator('> li').nth(2)).toContainText('Terkunci')
  await expect(map.locator('> li').nth(0)).toContainText('Ambang lulus80%')
  await expect(map.locator('> li').nth(1).getByRole('button')).toBeDisabled()
  await page.screenshot({ path: 'test-results/arcade-mission-map-desktop.png', fullPage: true })
  await map.locator('> li').nth(0).getByRole('button', { name: /Mulai tahap: tahap 1 Planet dalam/ }).click()

  await expect(page).toHaveURL(/run=mission-run-1/)
  expect(createBody).toMatchObject({ stage: 0 })
  expect(createBody).not.toHaveProperty('action')
  await expect(page.locator('.arcade-play')).toBeVisible()
  await expect(page.locator('.ap-heading')).toContainText('Misi · Planet dalam')
  await expect(page.locator('.mc-round')).toHaveText('1 / 2')
  await expect(page.getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible()
})

test('mission map shows passed stages, completed mission and resume ongoing stage', async ({ page }) => {
  const passed = mission({
    stages: [
      { index: 0, id: 'stage-1', title: 'Planet dalam', instructions: '', seconds: 300, passing_score: 80, questions_count: 2, state: 'passed', unlocked: true, passed: true, attempts: 1, attempts_left: 1, best_ratio: 1, passed_at: '2026-12-19T10:00:00+08:00', cooldown_until: null },
      { index: 1, id: 'stage-2', title: 'Planet luar', instructions: '', seconds: 420, passing_score: 80, questions_count: 2, state: 'available', unlocked: true, passed: false, attempts: 1, attempts_left: 1, best_ratio: 0.5, passed_at: null, cooldown_until: null },
      { index: 2, id: 'stage-3', title: 'Misi akhir', instructions: '', seconds: 600, passing_score: 90, questions_count: 2, state: 'locked', unlocked: false, passed: false, attempts: 0, attempts_left: 2, best_ratio: null, passed_at: null, cooldown_until: null },
    ],
    next_stage: 1,
    ongoing: { id: 'mission-run-9', stage_index: 1, phase: 'playing', expires_at: '2099-01-01T00:00:00+08:00' },
  })
  await mockMissions(page, [passed])
  await page.route(`${API}/api/v1/utiplay/arcade/runs/mission-run-9`, route => route.fulfill({ json: { data: missionSnapshot({ id: 'mission-run-9', mission: { stage_index: 1, stage_count: 3, stage_title: 'Planet luar', passing_score: 80, ratio: 0, passed: false, result: null } }) } }))
  await page.goto('/?game=arcade&view=missions')
  const map = page.getByRole('list', { name: 'Peta tahap misi' })
  await expect(map.locator('> li')).toHaveCount(3, { timeout: 25_000 })
  await expect(map.locator('> li').nth(0)).toContainText('Lulus')
  await expect(map.locator('> li').nth(0)).toContainText('100%')
  await expect(map.locator('> li').nth(1)).toContainText('Siap dikerjakan')
  await expect(map.locator('> li').nth(1)).toContainText('50%')
  await expect(map.locator('> li').nth(1)).toContainText('sisa 1')
  await expect(page.getByRole('status').filter({ hasText: 'Tahap 2 sedang berjalan' })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjutkan tahap 2' }).click()
  await expect(page).toHaveURL(/run=mission-run-9/)
})

test('finished mission stage shows accuracy ratio, pass state and returns to the map', async ({ page }) => {
  const snapshot = missionSnapshot({
    phase: 'finished', deadline: null, remaining_ms: 0, score: 0, feedback: 'finish',
    results: [
      { questionId: 'q1', questionType: 'multiple-choice', title: 'Planet terdekat Matahari', status: 'complete', found: 1, total: 1, score: 100, remainingMs: 0 },
      { questionId: 'q2', questionType: 'true-false', title: 'Mars planet merah', status: 'timeout', found: 0, total: 1, score: 0, remainingMs: 0 },
    ],
    mission: { stage_index: 0, stage_count: 3, stage_title: 'Planet dalam', passing_score: 50, ratio: 0.5, passed: true, result: { passed: true, ratio: 0.5, attempts: 1, passed_at: '2026-12-19T10:00:00+08:00', next_stage: 1 } },
    review_available: true,
    review: [
      { id: 'q1', type: 'multiple-choice', title: 'Planet terdekat Matahari', seconds: 300, prompt: 'Planet?', options: ['Merkurius', 'Venus', 'Bumi', 'Mars'], answer: 0 },
      { id: 'q2', type: 'true-false', title: 'Mars planet merah', seconds: 300, prompt: 'Mars planet merah.', answer: true },
    ],
  })
  await mockUi(page)
  await page.route(`${API}/api/v1/utiplay/arcade/runs/mission-run-1`, route => route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=arcade&view=play&run=mission-run-1')
  await expect(page.getByRole('heading', { name: 'Tahap lulus!' })).toBeVisible()
  await expect(page.getByText('Misi · Tahap 1 / 3')).toBeVisible()
  await expect(page.locator('.am-finish-score')).toContainText('50')
  await expect(page.locator('.am-finish-score')).toContainText('AMBANG LULUS 50%')
  await expect(page.getByText('Tahap 2 sudah terbuka di peta misi.')).toBeVisible()
  await expect(page.getByText('Percobaan ke-1 · lulus.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Leaderboard', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Main lagi, kejar rekor', exact: true })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/arcade-mission-finish-desktop.png', fullPage: true })
  await expect(page.getByRole('button', { name: 'Lihat pembahasan', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Kembali ke peta misi', exact: true }).click()
  await expect(page).toHaveURL(/view=missions/)
})

test('mission map fits phone and desktop without horizontal overflow', async ({ page }) => {
  await mockMissions(page, [mission()])
  for (const [width, height] of [[390, 844], [320, 568], [1366, 768]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/?game=arcade&view=missions')
    await expect(page.getByRole('list', { name: 'Peta tahap misi' }).locator('> li')).toHaveCount(3, { timeout: 25_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
    const action = page.getByRole('button', { name: /Mulai tahap: tahap 1 Planet dalam/ })
    await action.scrollIntoViewIfNeeded()
    await expect(action).toBeInViewport()
    if (width === 390) await page.screenshot({ path: 'test-results/arcade-mission-map-phone.png', fullPage: true })
  }
})

test('teacher authors a mission in Studio: add stages, assign questions, save and preview', async ({ page }) => {
  test.setTimeout(90_000)
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await expect(page.getByLabel('Deskripsi', { exact: true })).toHaveValue('', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Ubah alur permainan', exact: true }).click()
  const flowDialog = page.getByRole('dialog', { name: 'Atur alur permainan', exact: true })
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('mission')
  await flowDialog.locator('footer').getByRole('button', { name: 'Selesai', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal', exact: true }).click()
  await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
  await page.getByRole('dialog', { name: 'Tambah soal', exact: true }).getByRole('button', { name: 'Tambah soal Benar atau Salah', exact: true }).click()
  await page.getByLabel('Pernyataan soal 1', { exact: true }).fill('Merkurius planet terdekat Matahari.')
  await page.getByRole('group', { name: 'Tandai jawaban benar soal 1', exact: true }).getByRole('button', { name: /^Benar/ }).click()
  await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
  await page.getByRole('dialog', { name: 'Tambah soal', exact: true }).getByRole('button', { name: 'Tambah soal Benar atau Salah', exact: true }).click()
  await page.getByLabel('Pernyataan soal 2', { exact: true }).fill('Venus lebih dingin dari Merkurius.')
  await page.getByRole('group', { name: 'Tandai jawaban benar soal 2', exact: true }).getByRole('button', { name: /^Salah/ }).click()

  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  // Editor mission builder lives in the flow dialog.
  await page.getByRole('button', { name: 'Ubah alur permainan', exact: true }).click()
  const builder = flowDialog.locator('.arcade-mission-builder')
  await expect(builder).toBeVisible()
  // First stage auto-includes all questions once created via mode change default.
  await expect(builder.getByRole('region', { name: /^Tahap 1/ })).toContainText('2 soal di tahap ini')
  await builder.getByLabel('Nama tahap 1', { exact: true }).fill('Dasar')
  await builder.getByLabel('Ambang lulus tahap 1 (%)', { exact: true }).fill('80')
  await builder.getByRole('button', { name: 'Tambah tahap', exact: true }).click()
  await expect(builder.getByRole('region', { name: /^Tahap 2/ })).toBeVisible()
  await builder.getByLabel('Nama tahap 2', { exact: true }).fill('Lanjut')
  // Move question 2 into stage 2.
  await builder.getByRole('region', { name: /^Tahap 2/ }).getByRole('button', { name: /^Soal 2 / }).click()
  await expect(builder.getByRole('region', { name: /^Tahap 1/ })).toContainText('1 soal di tahap ini')
  await expect(builder.getByRole('region', { name: /^Tahap 2/ })).toContainText('1 soal di tahap ini')
  await builder.getByLabel('Batas percobaan per tahap', { exact: true }).fill('3')
  await builder.getByLabel('Jeda sebelum mencoba ulang (menit)', { exact: true }).fill('15')
  expect(await flowDialog.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await page.screenshot({ path: 'test-results/arcade-mission-studio-desktop.png' })
  await flowDialog.locator('footer').getByRole('button', { name: 'Selesai', exact: true }).click()
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await expect(page).not.toHaveURL(/pack=new$/)
  await expect(page.getByRole('status').filter({ hasText: 'Draf tersimpan di browser ini.' })).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  await page.getByRole('button', { name: 'Ubah alur permainan', exact: true }).click()
  await expect(flowDialog.locator('.arcade-mission-builder').getByLabel('Nama tahap 1', { exact: true })).toHaveValue('Dasar')
  await expect(builder.getByLabel('Nama tahap 2', { exact: true })).toHaveValue('Lanjut')
  await expect(builder.getByLabel('Ambang lulus tahap 1 (%)', { exact: true })).toHaveValue('80')
  await expect(builder.getByLabel('Batas percobaan per tahap', { exact: true })).toHaveValue('3')
  await expect(builder.getByLabel('Jeda sebelum mencoba ulang (menit)', { exact: true })).toHaveValue('15')
})
