import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { expectArcadeFittedText, expectArcadeViewport } from './fixtures/viewport'
import { PRACTICE_QUESTIONS, validateArcadePack, type ArcadeQuestion, type ChoiceQuestion } from '../src/games/arcade/content'
import { createArcadeRun, totalUnits } from '../src/games/arcade/engine'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const long = (prefix: string, length: number) => (prefix + ' Bacalah seluruh kalimat sebelum memilih jawaban.'.repeat(20)).slice(0, length)
const choices = (type: ChoiceQuestion['type']): ChoiceQuestion => ({ ...PRACTICE_QUESTIONS[type], prompt: long('Pertanyaan', 500), options: Array.from({ length: 4 }, (_, i) => long(`Pilihan ${i + 1}`, 200)), answer: 0, seconds: 300 })

async function practice(page: Page, question: ArcadeQuestion) {
  await mockUi(page)
  const pack = validateArcadePack({ id: 'font-floor', revision: 1, title: 'Tes teks panjang', description: '', questions: [question] })
  await page.addInitScript(pack => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto('/?game=arcade&view=play&draft=font-floor')
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
}

for (const [width, height] of [[320, 568], [390, 844], [568, 320]]) for (const type of ['multiple-choice', 'image-quiz', 'audio-quiz'] as const) {
  test(`${type}: 10px floor preserves full reading and original answer at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const question = choices(type)
    await practice(page, question)
    await expectArcadeViewport(page)
    await expectArcadeFittedText(page)
    await expect(page.locator('.am-question-prompt')).toHaveText(question.prompt)
    await expect(page.locator('.ap-prompt .ap-read-button, .ap-overflow-read')).toHaveCount(0)
    await page.locator('.am-choice').filter({ hasText: question.options[0] }).click()
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
    await expectArcadeViewport(page)
  })
}

test('category reading remains available while disabled and invokes the original group after selecting an item', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 })
  const question: ArcadeQuestion = { id: 'group-floor', type: 'grouping', title: 'Kategori panjang', seconds: 300, groups: Array.from({ length: 4 }, (_, i) => ({ id: `g${i}`, title: long(`Kategori ${i + 1}`, 80), items: [`Item ${i + 1}`] })) }
  await practice(page, question)
  await expectArcadeFittedText(page)
  const tile = page.locator('.am-sort-target').filter({ hasText: question.groups[0].title }).locator('..')
  const target = tile.getByRole('button', { name: `Taruh di ${question.groups[0].title}`, exact: true })
  await expect(target).toBeDisabled()
  await expect(target).toHaveText(question.groups[0].title)
  await page.getByRole('button', { name: 'Item 1', exact: true }).click()
  await target.click()
  await expect(page.getByRole('button', { name: `Lihat isi kategori ${question.groups[0].title}`, exact: true })).toHaveText('1')
  await expectArcadeViewport(page)
})

test('practice pauses while hidden and resumes the same inline choice', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const question = choices('audio-quiz')
  await practice(page, question)
  const choice = page.locator('.am-choice').filter({ hasText: question.options[0] })
  await expect(choice).toBeVisible()
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await choice.click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
})

test('online reading keeps its timer and retries the same original answer command', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await mockUi(page)
  const question = choices('audio-quiz')
  const run = createArcadeRun({ id: 'online-floor', revision: 1, title: 'Tes online', description: '', questions: [question] })
  let snapshot: ArcadeSnapshot = { id: 'online-floor', pack_id: run.pack.id, title: run.pack.title, version: 1, ruleset: 'arcade.competitive.v2', sequence: 1, phase: 'playing', index: 0, count: 1, server_now: Date.now(), deadline: Date.now() + 300_000, remaining_ms: 300_000, score: 0, results: [], feedback: '', question, units: totalUnits(question), puzzle: null, deck: [], order: run.orders[0], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false }
  const commands: { command_id: string; command: { kind: string; index: number } }[] = []
  await page.route('**/api/v1/utiplay/arcade/runs/online-floor', route => route.fulfill({ json: { data: snapshot } }))
  await page.route('**/api/v1/utiplay/arcade/runs/online-floor/commands', route => {
    commands.push(route.request().postDataJSON())
    if (commands.length === 1) return route.abort('connectionfailed')
    snapshot = { ...snapshot, sequence: 2, phase: 'round-result', feedback: 'complete', results: [{ questionId: question.id, title: question.title, questionType: question.type, status: 'complete', found: 1, total: 1, remainingMs: 290_000, score: 300 }] }
    return route.fulfill({ json: { data: snapshot } })
  })
  await page.goto('/?game=arcade&view=play&run=online-floor')
  await expectArcadeFittedText(page)
  await expect(page.locator('.ws-timer')).toBeVisible()
  await expect(page.locator('.am-question-prompt')).toHaveText(question.prompt)
  expect(commands).toHaveLength(0)
  await page.locator('.am-choice').filter({ hasText: question.options[0] }).click()
  await page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
  expect(commands).toHaveLength(2)
  expect(commands[0].command).toEqual({ kind: 'choice', index: 0 })
  expect(commands[1]).toEqual(commands[0])
})

test('authoring limits keep all four choices on the phone without scrolling', async ({ page }) => {
  for (const [width, height] of [[320, 568], [430, 780], [568, 320]]) for (const type of ['multiple-choice', 'image-quiz', 'audio-quiz'] as const) {
    await page.setViewportSize({ width, height })
    const question = { ...choices(type), prompt: long('Pertanyaan', type === 'multiple-choice' ? 240 : 120), options: Array.from({ length: 4 }, (_, i) => long('Pilihan ' + i, type === 'multiple-choice' ? 80 : 60)) }
    await practice(page, question)
    await expectArcadeFittedText(page)
    await expect.poll(() => page.locator('.ap-input').evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true)
    await expect(page.locator('.mc-answer-slot').last()).toBeInViewport({ ratio: 1 })
  }
})
