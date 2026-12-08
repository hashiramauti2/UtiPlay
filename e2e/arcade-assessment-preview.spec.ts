import { addArcadeQuestion, closeArcadeFlow, openArcadeFlow } from './fixtures/arcade-editor'
import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

async function assessmentDraft(page: Page) {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await openArcadeFlow(page)
  await expect(page.getByLabel('Mode permainan', { exact: true })).toHaveValue('sprint', { timeout: 15_000 })
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('assessment')
  await closeArcadeFlow(page)
  for (let i = 1; i <= 2; i++) await addArcadeQuestion(page, { id: `truth-${i}`, type: 'true-false', title: `Pernyataan ${i}`, seconds: 30, prompt: 'Bumi mengelilingi Matahari.', answer: true })
}

test('teacher assessment preview follows the student score, average, and attempt count', async ({ page }) => {
  await assessmentDraft(page)
  await page.getByRole('button', { name: 'Pratinjau asesmen', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Siap mulai Asesmen?', exact: true })).toContainText('Pratinjau guru')
  await page.screenshot({ path: 'test-results/arcade-assessment-ready.png' })
  await page.getByRole('button', { name: 'Mulai percobaan 1', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible({ timeout: 10_000 })
  await page.screenshot({ path: 'test-results/arcade-assessment-play.png' })
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Nilai percobaan pratinjau.', exact: true })).toBeVisible()
  await expect(page.getByText('NILAI PERCOBAAN', { exact: true })).toBeVisible()
  await expect(page.getByText('RATA-RATA SEMENTARA · Tuntas', { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Riwayat percobaan pratinjau' }).getByRole('listitem')).toHaveCount(1)

  await page.getByRole('button', { name: 'Coba percobaan 2', exact: true }).click()
  await expect(page.getByText('Percobaan 2', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Mulai percobaan 2', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await page.getByRole('button', { name: 'Salah (False)', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Nilai percobaan pratinjau.', exact: true })).toBeVisible()
  await expect(page.getByText('75', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('list', { name: 'Riwayat percobaan pratinjau' }).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByText('Pratinjau guru · nilai ini tidak disimpan ke laporan atau Papan Rekor.', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/arcade-assessment-preview.png' })
})
