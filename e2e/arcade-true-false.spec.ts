import { expect, test, type Page } from '@playwright/test'
import { openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'
import { mockUi } from './fixtures/studio'
import { expectArcadeViewport } from './fixtures/viewport'
import { SAMPLE_TRUE_FALSE_PACK, validateArcadePack, type ArcadePack, type TrueFalseQuestion } from '../src/games/arcade/content'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const statement: TrueFalseQuestion = { id: 'truth', type: 'true-false', title: 'Benar atau Salah', seconds: 120, prompt: 'Laba-laba memiliki enam kaki.', answer: false }
const longPrompt = 'Bacalah pernyataan ini dengan teliti. '.repeat(14).slice(0, 500)
async function freeze(page: Page) { const now = Date.now(); await page.clock.install({ time: now }); await page.clock.pauseAt(now + 1000) }
async function local(page: Page, prompt: string) {
  await mockUi(page)
  const pack = validateArcadePack({ id: 'truth-fixture', revision: 1, title: 'Latihan Benar atau Salah', description: '', questions: [{ ...statement, prompt }] })
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto('/?game=arcade&view=play&draft=' + pack.id)
  await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
}

test('true-false practice answers both values, finishes and replays', async ({ page }) => {
  await mockUi(page)
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), SAMPLE_TRUE_FALSE_PACK)
  await page.goto('/?game=arcade&view=play&draft=' + SAMPLE_TRUE_FALSE_PACK.id)
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  for (const [index, answer] of [true, false, true].entries()) {
    await page.getByRole('button', { name: answer ? 'Benar (True)' : 'Salah (False)', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    await expect(page.locator('.am-answer-review')).toHaveText('Jawaban benar: ' + (answer ? 'Benar' : 'Salah'))
    await page.getByRole('button', { name: index < 2 ? `Lanjut ke soal ${index + 2}` : 'Lihat hasil putaran', exact: true }).click()
  }
  await expect(page.getByRole('heading', { name: 'Perjuanganmu bernilai!' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Hasil setiap soal' }).locator('li')).toHaveCount(3)
  await expect(page.getByText('0 power-up dipakai · 1 charge tersisa', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Main lagi', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Belum tepat. Terus berjuang!' })).toBeVisible()
  await expect(page.locator('.am-final-score')).toContainText('+0')
})

test('Studio saves a false key, reloads it and previews it inside a mixed pack', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await setArcadeFlowMode(page, 'learn')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Jenis permainan soal 1', { exact: true }).selectOption('true-false')
  await page.getByLabel('Pernyataan soal 1', { exact: true }).fill(statement.prompt)
  await page.getByRole('group', { name: 'Tandai jawaban benar soal 1', exact: true }).getByRole('button', { name: /^Salah/ }).click()
  await expect(page.getByLabel('Pilihan jawaban soal 1', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Pernyataan soal 1', { exact: true })).toHaveValue(statement.prompt, { timeout: 15_000 })
  await expect(page.getByRole('group', { name: 'Tandai jawaban benar soal 1', exact: true }).getByRole('button', { name: /^Salah/ })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Kartu Memory', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Kembali ke editor', exact: true }).click()
  await page.getByRole('button', { name: 'Keluar latihan', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Tandai jawaban benar soal 1', exact: true }).getByRole('button', { name: /^Salah/ })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden')
})

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [844, 390], [768, 1024], [1366, 650]]) {
  for (const [kind, prompt] of [['short', statement.prompt], ['long', longPrompt]]) {
    test(`true-false ${kind} statement fits ${width}x${height} without scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await local(page, prompt)
      await expectArcadeViewport(page)
      await expect(page.getByRole('group', { name: 'Benar atau Salah', exact: true }).getByRole('button')).toHaveCount(2)
      await expect(page.locator('.tf-card').nth(0)).toHaveAccessibleName('Benar (True)')
      await expect(page.locator('.tf-card').nth(1)).toHaveAccessibleName('Salah (False)')
      await expect.poll(() => page.locator('.tf-prompt').evaluate((area) => {
        const text = area.querySelector<HTMLElement>('[data-fit-text]')!
        return parseFloat(getComputedStyle(text).fontSize) >= 10 && text.scrollHeight <= area.clientHeight + 1 && text.scrollWidth <= area.clientWidth + 1
      })).toBe(true)
      const geometry = await page.locator('.arcade-play').evaluate((arena) => {
        const errors: string[] = []
        for (const node of Array.from(arena.querySelectorAll<HTMLElement>('.tf-challenge,.tf-statement-panel,.tf-prompt,.tf-options,.tf-card'))) {
          const box = node.getBoundingClientRect()
          if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1) errors.push(node.className)
        }
        return { errors, height: arena.getBoundingClientRect().height, viewport: visualViewport!.height }
      })
      expect(geometry.errors).toEqual([])
      expect(geometry.height).toBeCloseTo(geometry.viewport, 0)
      await page.mouse.wheel(0, 500)
      await page.clock.runFor(50)
      expect(await page.evaluate(() => scrollY)).toBe(0)
      if (width === 390 || width === 1366) await page.screenshot({ path: `test-results/arcade-true-false-${kind}-${width}.png`, animations: 'disabled' })
      if (width <= 700 || height <= 480) {
        await expect(page.locator('.tf-prompt')).toHaveText(prompt)
        await expect(page.locator('.tf-prompt .ap-read-button')).toHaveCount(0)
      } else if (kind === 'long') {
        await page.getByRole('button', { name: 'Baca pernyataan', exact: true }).click()
        await expect(page.getByRole('dialog')).toContainText(prompt)
        await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
      }
      await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    })
  }
}

test.describe('mobile touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  test('keeps the statement visible as the viewport changes and accepts touch after pause', async ({ page }) => {
    await local(page, longPrompt)
    for (const viewport of [{ width: 390, height: 844 }, { width: 390, height: 650 }, { width: 844, height: 390 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(viewport)
      await page.clock.runFor(50)
      await expectArcadeViewport(page)
      const size = await page.locator('.arcade-play').evaluate((arena) => ({ arena: arena.getBoundingClientRect().height, viewport: visualViewport!.height, scroll: scrollY, scrollWidth: document.documentElement.scrollWidth, width: innerWidth }))
      expect(size.arena).toBeCloseTo(size.viewport, 0)
      expect(size.scroll).toBe(0)
      expect(size.scrollWidth).toBeLessThanOrEqual(size.width)
    }
    await page.getByRole('button', { name: 'Jeda permainan', exact: true }).tap()
    await expect(page.locator('.tf-false')).toBeDisabled()
    await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).tap()
    await page.getByRole('button', { name: 'Salah (False)', exact: true }).tap()
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  })
})

test('online sends a boolean false and preserves the same command on retry', async ({ page }) => {
  await mockUi(page)
  const now = Date.now()
  // Active keys are redacted by the API. The renderer does not use them until the result.
  let snapshot: ArcadeSnapshot = { id: 'truth-online', pack_id: 'truth-pack', title: 'Pernyataan daring', version: 1, ruleset: 'arcade.competitive.v3', sequence: 1, index: 0, count: 1, phase: 'playing', server_now: now, deadline: now + 120_000, remaining_ms: 120_000, score: 0, results: [], feedback: 'start', question: { ...statement, answer: null } as unknown as ArcadePack['questions'][number], units: 1, puzzle: null, deck: [], order: [], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false, streak: 2, charges: 1, powerUpsUsed: 0, roundPowerUpsUsed: 0 }
  const commands: { command_id: string; command: { kind: string; value: unknown } }[] = []
  await page.route('**/api/v1/utiplay/arcade/runs/truth-online', (route) => route.fulfill({ json: { data: snapshot } }))
  await page.route('**/api/v1/utiplay/arcade/runs/truth-online/commands', async (route) => {
    commands.push(route.request().postDataJSON())
    if (commands.length === 1) { await route.abort('connectionfailed'); return }
    snapshot = { ...snapshot, sequence: 2, phase: 'round-result', question: statement, score: 400, feedback: 'complete', streak: 0, charges: 2, results: [{ questionId: statement.id, questionType: 'true-false', title: statement.title, status: 'complete', found: 1, total: 1, score: 400, remainingMs: 120_000 }] }
    await route.fulfill({ json: { data: snapshot } })
  })
  await page.goto('/?game=arcade&view=play&run=truth-online')
  const hud = page.getByRole('region', { name: 'Streak dan power-up' })
  await expect(hud).toContainText('1 / 3 charge')
  await expect(hud.getByRole('button')).toBeDisabled()
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  expect(commands).toHaveLength(2)
  expect(commands[0].command).toEqual({ kind: 'truth', value: false })
  expect(commands[1]).toEqual(commands[0])
  await expect(page.locator('.ap-result')).toContainText('Jawaban benar: Salah')
  await expect(page.locator('.am-result-power')).toContainText('2/3 charge')
})
