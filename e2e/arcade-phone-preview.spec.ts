import { expect, test } from '@playwright/test'
import { SAMPLE_MIXED_PACK } from '../src/games/arcade/engine'
import { mockUi } from './fixtures/studio'

const longText = (prefix: string, length: number) =>
  (prefix + ' Siswa menganalisis rumus Excel dan menentukan fungsi yang paling tepat digunakan.'.repeat(10)).slice(0, length)

test('studio single-question phone preview renders directly at 390x844 and 360x640 on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')

  await page.getByRole('tab', { name: /Soal/ }).click()
  const mcIndex = SAMPLE_MIXED_PACK.questions.findIndex((q) => q.type === 'multiple-choice') + 1
  await page.getByRole('button', { name: new RegExp(`Buka soal ${mcIndex} `) }).click()

  const stimulus = longText('Bendahara kelas IX A ingin mencatat iuran kas mingguan secara otomatis.', 340)
  const longOption = longText('Microsoft Excel untuk mencatat data, menghitung otomatis, dan menyajikan tabel/grafik.', 130)
  await page.getByLabel(`Pertanyaan soal ${mcIndex}`, { exact: true }).fill(stimulus)
  await page.getByLabel(`Pilihan A soal ${mcIndex}`, { exact: true }).fill(longOption)

  const phoneButton = page.getByRole('button', { name: 'Pratinjau soal ini di HP', exact: true })
  await expect(phoneButton).toBeVisible()
  await phoneButton.click()

  const dialog = page.getByRole('dialog', { name: `Pratinjau HP · Soal ${mcIndex}`, exact: true })
  await expect(dialog).toBeVisible()

  const iframe = dialog.locator('iframe')
  await expect(iframe).toHaveAttribute('title', 'Pratinjau HP 390×844')
  await expect(iframe).toHaveAttribute('src', '/arcade/phone-preview?game=arcade&view=preview-frame')
  const frame = page.frameLocator('.arcade-phone-bezel iframe')

  // Starts directly on the question without the Mulai putaran screen
  await expect(frame.locator('.arcade-play.ap-phone')).toBeVisible({ timeout: 15000 })
  await expect(frame.getByRole('button', { name: 'Mulai putaran', exact: true })).toHaveCount(0)
  await expect(frame.locator('.mc-prompt')).toContainText(stimulus)
  const longChoice = frame.locator('.mc-answer-slot').filter({ hasText: longOption })
  await expect(longChoice).toBeVisible()

  const phoneMetrics = await frame.locator('.arcade-play.ap-phone').evaluate((arena) => {
    const prompt = arena.querySelector('.mc-prompt [data-fit-text]') as HTMLElement
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      promptSize: parseFloat(getComputedStyle(prompt).fontSize),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    }
  })
  expect(phoneMetrics.innerWidth).toBe(390)
  expect(phoneMetrics.innerHeight).toBe(844)
  expect(phoneMetrics.promptSize).toBeGreaterThanOrEqual(14)
  const choiceSize = await longChoice.locator('[data-fit-text]').evaluate(choice => parseFloat(getComputedStyle(choice).fontSize))
  expect(choiceSize).toBeGreaterThanOrEqual(13)
  expect(phoneMetrics.horizontalOverflow).toBe(false)

  // Switch to compact phone preset (360x640)
  await dialog.getByRole('button', { name: 'HP Kecil (360×640)', exact: true }).click()
  await expect(iframe).toHaveAttribute('title', 'Pratinjau HP 360×640')
  await expect.poll(() => frame.locator('.arcade-play.ap-phone').evaluate(() => window.innerWidth)).toBe(360)
  await expect.poll(() => frame.locator('.arcade-play.ap-phone').evaluate(() => window.innerHeight)).toBe(640)

  // Close restores focus and keeps unsaved edits intact
  await dialog.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect(phoneButton).toBeFocused()
  await expect(page.getByLabel(`Pertanyaan soal ${mcIndex}`, { exact: true })).toHaveValue(stimulus)

  // On an actual phone viewport, the redundant phone-frame trigger is hidden
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(phoneButton).toBeHidden()
  await expect(page.getByRole('button', { name: 'Pratinjau soal ini', exact: true })).toBeVisible()
})
