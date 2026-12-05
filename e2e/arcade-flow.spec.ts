import { addArcadeQuestion, closeArcadeFlow, closeArcadeProperties, openArcadeFlow, openArcadeProperties, openArcadeQuestion } from './fixtures/arcade-editor'
import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

async function editor(page: Page, mode: 'sprint' | 'staged' | 'learn') {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await openArcadeFlow(page)
  await expect(page.getByLabel('Mode permainan', { exact: true })).toHaveValue('sprint', { timeout: 15_000 })
  await page.getByLabel('Mode permainan', { exact: true }).selectOption(mode)
  await closeArcadeFlow(page)
  for (let i = 1; i <= 3; i++) await addArcadeQuestion(page, { id: `truth-${i}`, type: 'true-false', title: 'Pernyataan', seconds: 30, prompt: 'Bumi mengelilingi Matahari.', answer: true })
  await openArcadeQuestion(page, 1)
  await openArcadeProperties(page, 1)
  await page.getByLabel('Pembahasan soal 1 (opsional)', { exact: true }).fill('Bumi berevolusi mengelilingi Matahari.')
  await closeArcadeProperties(page)
}
async function preview(page: Page, sprint = false) {
  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  if (sprint) {
    await expect(page.getByRole('heading', { name: 'Are you ready?' })).toBeVisible()
    await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
    await expect(page.locator('.arcade-play')).toBeVisible()
  }
}

test('Sprint skips per-question pauses and opens the wrong-answer discussion after finishing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await editor(page, 'sprint')
  await expect(page.getByLabel('Waktu awal soal 1 (detik)', { exact: true })).toHaveCount(0)
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  await openArcadeFlow(page)
  await page.getByLabel('Waktu total (detik)', { exact: true }).fill('180')
  await closeArcadeFlow(page)
  await preview(page, true)
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await expect(page.locator('.am-answer-review')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Lanjut ke soal/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Perjuanganmu bernilai!', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  const review = page.getByRole('dialog', { name: 'Pembahasan putaran', exact: true })
  await expect(review).toContainText('Bumi berevolusi mengelilingi Matahari.')
  await expect(review).toContainText('Jawabanmu: Salah')
  await expect(review.getByRole('listitem')).toHaveCount(3)
  await page.screenshot({ path: 'test-results/arcade-sprint-review-390.png' })
})

test('Per Babak advances within a stage and waits only at the Creator boundary', async ({ page }) => {
  await editor(page, 'staged')
  await openArcadeQuestion(page, 3)
  await page.getByLabel('Mulai babak baru di soal 3', { exact: true }).check()
  await page.getByLabel('Waktu babak mulai soal 3 (detik)', { exact: true }).fill('90')
  await preview(page)
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mulai babak berikutnya', exact: true })).toBeVisible()
  await expect(page.locator('.am-answer-review')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/arcade-stage-break.png' })
  await page.getByRole('button', { name: 'Mulai babak berikutnya', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
  await expect(page.locator('.ws-timer')).toContainText(/01:2[89]|01:30/)
})

test('Belajar reveals the answer and explanation immediately and preserves the setting after save', async ({ page }) => {
  await editor(page, 'learn')
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeFlow(page)
  await expect(page.getByLabel('Mode permainan', { exact: true })).toHaveValue('learn')
  await closeArcadeFlow(page)
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Pembahasan soal 1 (opsional)', { exact: true })).toHaveValue('Bumi berevolusi mengelilingi Matahari.')
  await preview(page)
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await expect(page.locator('.am-answer-review')).toContainText('Jawaban benar: Benar')
  await expect(page.locator('.am-answer-review')).toContainText('Bumi berevolusi mengelilingi Matahari.')
  await expect(page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/arcade-learning-review.png' })
})

test('ranked Sprint refreshes the server transition and opens review from its saved result', async ({ page }) => {
  await mockUi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
  const questions = [0, 1].map(i => ({ id: 'q-' + i, type: 'true-false' as const, title: 'Pernyataan ' + (i + 1), prompt: 'Bumi mengelilingi Matahari.', answer: true, seconds: 30, explanation: 'Bumi berevolusi.' }))
  const actions: string[] = []
  let snapshot: ArcadeSnapshot = { id: 'flow-run', pack_id: 'flow-pack', title: 'Sprint tersimpan', version: 1, ruleset: 'arcade.competitive.v4', sequence: 1, phase: 'playing', index: 0, count: 2,
    server_now: Date.now(), deadline: Date.now() + 180000, remaining_ms: 180000, score: 0, results: [], feedback: 'start', question: { ...questions[0], answer: undefined } as unknown as ArcadeSnapshot['question'],
    units: 1, puzzle: null, deck: [], order: [], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
    flow: { mode: 'sprint', seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 }, autoAdvanceAt: null, review: [], solution: null }
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    if (new URL(route.request().url()).pathname.endsWith('/leaderboard')) return route.fulfill({ json: { data: { entries: [], me: null, version: 1, ruleset: snapshot.ruleset } } })
    const now = Date.now()
    snapshot = { ...snapshot, server_now: now }
    if (snapshot.phase === 'round-result' && snapshot.autoAdvanceAt! <= now) {
      snapshot = snapshot.index === 0 ? { ...snapshot, phase: 'playing', index: 1, question: { ...questions[1], answer: undefined } as unknown as ArcadeSnapshot['question'], autoAdvanceAt: null }
        : { ...snapshot, phase: 'finished', deadline: null, autoAdvanceAt: null, review: questions }
    }
    if (route.request().method() === 'POST') {
      const data = route.request().postDataJSON()
      actions.push(data.action)
      const q = questions[snapshot.index]
      snapshot = { ...snapshot, sequence: snapshot.sequence + 1, phase: 'round-result', autoAdvanceAt: now + 700,
        results: [...snapshot.results, { questionId: q.id, questionType: q.type, title: q.title, status: 'incorrect', score: 0, remainingMs: 180000, found: 0, total: 1, submitted: 'Salah' }] }
    }
    return route.fulfill({ json: { data: snapshot } })
  })
  await page.goto('/?game=arcade&view=play&run=flow-run')
  for (let i = 0; i < 2; i++) {
    await expect(page.getByRole('button', { name: 'Salah (False)', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
    await expect(page.locator('.am-answer-review')).toHaveCount(0)
  }
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
  expect(actions).toEqual(['challenge', 'challenge'])
  await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Pembahasan putaran', exact: true })).toContainText('Bumi berevolusi.')
  await expect(page.getByRole('list', { name: 'Pembahasan setiap soal' }).getByRole('listitem')).toHaveCount(2)
})
