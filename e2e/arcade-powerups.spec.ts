import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { ArcadePack, ChoiceQuestion } from '../src/games/arcade/content'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const choice: ChoiceQuestion = { id: 'choice', type: 'multiple-choice', title: 'Planet kita', seconds: 120, prompt: 'Di planet mana kita tinggal?', options: ['Bumi', 'Mars', 'Venus', 'Jupiter'], answer: 0 }
const pairs = [{ id: 'cat', left: 'Cat', right: 'Kucing' }, { id: 'dog', left: 'Dog', right: 'Anjing' }]
const pack: ArcadePack = {
  id: 'power-up-fixture', revision: 1, title: 'Streak dan Bantuan', description: 'Paket pengujian streak dan empat bantuan.',
  questions: [
    ...Array.from({ length: 9 }, (_, i) => ({ ...choice, id: `warmup-${i}`, title: `Pemanasan ${i + 1}` })),
    { id: 'memory', type: 'memory', title: 'Intip pasangan', seconds: 120, pairs },
    { id: 'words', type: 'word-search', title: 'Cari dengan petunjuk', seconds: 120, difficulty: 'easy', words: ['HUTAN', 'LAUT', 'BUMI'] },
    { id: 'matching', type: 'matching', title: 'Sambungkan pasangan', seconds: 120, pairs },
    { ...choice, id: 'final', title: 'Pilihan terakhir' },
  ],
}
const hud = (page: Page) => page.getByRole('region', { name: 'Streak dan power-up' })
async function answer(page: Page) {
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Bumi/ }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
}
async function next(page: Page, number: number) {
  await page.getByRole('button', { name: `Lanjut ke soal ${number}`, exact: true }).click()
}
async function word(page: Page, target: string, real: boolean) {
  const candidates = await page.locator('.ws-board').evaluate((board, word) => {
    const cells = Array.from(board.querySelectorAll<HTMLElement>('[data-ws-cell]'))
    const size = Math.sqrt(cells.length)
    const result: { row: number; col: number }[][] = []
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
      const path = Array.from(word, (_, i) => ({ row: row + dr * i, col: col + dc * i }))
      if (path.every((p, i) => p.row >= 0 && p.col >= 0 && p.row < size && p.col < size && cells[p.row * size + p.col].textContent === word[i])) result.push([path[0], path.at(-1)!])
    }
    return result
  }, target)
  expect(candidates.length).toBeGreaterThan(0)
  for (const [first, last] of candidates) {
    await page.locator(`[data-ws-cell="${first.row}:${first.col}"]`).press('Enter')
    const received = real ? page.waitForResponse((response) => response.url().includes('/commands') && response.request().method() === 'POST') : null
    await page.locator(`[data-ws-cell="${last.row}:${last.col}"]`).press('Enter')
    if (received) {
      const body = await (await received).json() as { data: { found: string[] } }
      if (body.data.found.includes(target)) return
    }
    if (!await page.locator('.ws-board').isVisible() || await page.getByRole('list', { name: 'Daftar kata' }).locator('[role=listitem].is-found').filter({ hasText: target }).count()) break
  }
}
async function playPowers(page: Page, real: boolean) {
  if (!real) {
    await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
    await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  }
  for (let i = 0; i < 9; i++) { await answer(page); await next(page, i + 2) }
  await expect(hud(page)).toContainText('3 / 3 charge')
  await expect(hud(page)).toContainText('Streak 0/3')
  await page.setViewportSize({ width: 320, height: 740 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await hud(page).getByRole('button', { name: /Intip Memory/ }).click()
  await expect(hud(page)).toContainText('2 / 3 charge')
  const cards = page.getByRole('group', { name: 'Kartu Memory' }).getByRole('button')
  await expect(cards).toHaveCount(4)
  await expect(cards.nth(0)).toHaveAttribute('aria-label', /^Kartu 1: /)
  await expect(cards.nth(0)).toBeDisabled()
  const exposed = await cards.evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')!))
  expect(exposed.every((text) => text.includes(': '))).toBe(true)
  await page.screenshot({ path: `test-results/arcade-powerups-${real ? 'api' : 'practice'}-mobile.png`, fullPage: true })
  if (!real) await page.clock.fastForward(2200)
  await expect(cards.nth(0)).toHaveAttribute('aria-label', 'Kartu 1, tertutup')
  if (real) {
    await page.reload()
    await expect(hud(page)).toContainText('2 / 3 charge')
    await expect(cards.nth(0)).toHaveAttribute('aria-label', 'Kartu 1, tertutup')
  }
  for (const [left, right] of [['Cat', 'Kucing'], ['Dog', 'Anjing']]) {
    const li = exposed.findIndex((text) => text.endsWith(': ' + left))
    const ri = exposed.findIndex((text) => text.endsWith(': ' + right))
    await cards.nth(li).click(); await cards.nth(ri).click()
  }
  await next(page, 11)
  const hint = hud(page).getByRole('button', { name: /Petunjuk Cari Kata/ })
  await hint.click()
  await expect(hint).toBeDisabled()
  await expect(page.locator('.ws-cell.am-hinted-cell')).toHaveCount(1)
  await expect(hud(page)).toContainText('1 / 3 charge')
  for (const text of ['HUTAN', 'LAUT', 'BUMI']) await word(page, text, real)
  await next(page, 12)
  await page.getByRole('group', { name: 'Sisi kiri' }).getByRole('button', { name: 'Cat', exact: true }).click()
  await hud(page).getByRole('button', { name: /Bantu Matching/ }).click()
  await expect(page.getByRole('group', { name: 'Sisi kiri' }).getByRole('button', { name: 'Cat', exact: true })).toBeDisabled()
  await expect(page.getByRole('group', { name: 'Sisi kanan' }).getByRole('button', { name: 'Anjing', exact: true })).toBeDisabled()
  await page.getByRole('group', { name: 'Sisi kiri' }).getByRole('button', { name: 'Dog', exact: true }).click()
  await page.getByRole('group', { name: 'Sisi kanan' }).getByRole('button', { name: 'Anjing', exact: true }).click()
  await next(page, 13)
  await expect(hud(page)).toContainText('1 / 3 charge')
  await hud(page).getByRole('button', { name: /50:50/ }).click()
  await expect(hud(page).getByRole('button', { name: /50:50/ })).toBeDisabled()
  await expect(page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button')).toHaveCount(4)
  await expect(page.getByRole('group', { name: 'Pilihan jawaban' }).locator('button:enabled')).toHaveCount(2)
  await expect(hud(page)).toContainText('0 / 3 charge')
  await answer(page)
  await page.getByRole('button', { name: real ? 'Simpan dan lihat hasil' : 'Lihat hasil putaran', exact: true }).click()
  if (real) await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  await expect(page.getByText('4 power-up dipakai · 0 charge tersisa', { exact: true })).toBeVisible()
}

test('practice earns charges and applies four powers with a compact mobile HUD', async ({ page }) => {
  await mockUi(page)
  await page.addInitScript((value) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([value])), pack)
  await page.goto('/?game=arcade&view=play&draft=' + pack.id)
  const now = Date.now(); await page.clock.install({ time: now }); await page.clock.pauseAt(now + 100)
  await playPowers(page, false)
})

test('real API retains charges across refresh and records all accepted powers', async ({ page, request }) => {
  test.skip(!process.env.ARCADE_API_FIXTURE, 'Requires isolated backend browser fixture.')
  test.setTimeout(120_000)
  page.setDefaultTimeout(10_000)
  const fixture = JSON.parse(readFileSync(process.env.ARCADE_API_FIXTURE!, 'utf8')) as { tokens: Record<string, string> }
  const realApi = 'http://127.0.0.1:8011'
  const saved = await request.post(realApi + '/api/v1/utiplay/arcade/packs', { headers: { Authorization: 'Bearer ' + fixture.tokens.teacher, Accept: 'application/json' }, data: { title: pack.title, description: pack.description, questions: pack.questions, subject: 'IPA', visibility: 'public' } })
  expect(saved.ok()).toBe(true)
  const cloud = (await saved.json()).data as { id: string; revision: number }
  const published = await request.post(realApi + '/api/v1/utiplay/arcade/packs/' + cloud.id + '/publish', { headers: { Authorization: 'Bearer ' + fixture.tokens.teacher, Accept: 'application/json' }, data: { revision: cloud.revision } })
  expect(published.ok()).toBe(true)
  await page.route(API + '/**', (route) => route.continue({ url: route.request().url().replace(API, realApi), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture.tokens.first } }))
  await page.goto('/?game=arcade&view=play&pack=' + cloud.id)
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  await playPowers(page, true)
})
