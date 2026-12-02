import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { expectArcadeFittedText, expectArcadeViewport } from './fixtures/viewport'
import { validateArcadePack, type ArcadeQuestion } from '../src/games/arcade/content'

const long = (prefix: string, length: number) =>
  (prefix + ' Perhatikan lembar kerja Microsoft Excel dan analisis rumus yang digunakan dengan cermat.'.repeat(12)).slice(0, length)

async function launchDraft(page: import('@playwright/test').Page, questions: ArcadeQuestion[]) {
  await mockUi(page)
  const pack = validateArcadePack({
    id: 'clear-image-pack',
    revision: 1,
    title: 'Uji gambar non-blur & keterbacaan',
    description: '',
    questions,
  })
  await page.addInitScript((value) => {
    localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([value]))
  }, pack)
  await page.goto('/?game=arcade&view=play&draft=clear-image-pack')
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
}

test('multiple-choice and true-false render clear non-blur images and zoom dialogs on desktop and phone', async ({ page }) => {
  const firstPrompt = long('Perhatikan ilustrasi lembar kerja Excel berikut.', 280)
  const questions: ArcadeQuestion[] = [
    {
      id: 'mc-img',
      type: 'multiple-choice',
      title: 'Tabel Excel',
      seconds: 60,
      prompt: firstPrompt,
      options: [
        'Name Box yang menampilkan alamat sel aktif B3',
        long('Formula Bar yang menampilkan isi rumus atau nilai sel aktif pada lembar kerja', 120),
        'Sheet Tab di sudut kiri bawah',
        'Ribbon pada bagian atas jendela',
      ],
      answer: 0,
      imageUrl: '/assets/brand/utiplay-icon.png',
      imageAlt: 'Ilustrasi lembar kerja Excel',
    },
    {
      id: 'tf-img',
      type: 'true-false',
      title: 'Grafik garis',
      seconds: 60,
      prompt: 'Grafik Line Chart cocok digunakan untuk melihat tren penjualan dari waktu ke waktu.',
      answer: true,
      imageUrl: '/assets/brand/utiplay-icon.png',
      imageAlt: 'Ilustrasi grafik garis',
    },
  ]

  await page.setViewportSize({ width: 1366, height: 768 })
  await launchDraft(page, questions)
  await expectArcadeViewport(page)
  await expectArcadeFittedText(page, '.mc-challenge')

  const mcImg = page.locator('.mc-picture .am-quiz-image > img')
  await expect(mcImg).toBeVisible()
  expect(await mcImg.evaluate((node) => getComputedStyle(node).filter)).toBe('none')

  await page.getByRole('button', { name: 'Lihat gambar', exact: true }).click()
  const zoomed = page.getByRole('dialog').locator('img')
  await expect(zoomed).toBeVisible()
  expect(await zoomed.evaluate((node) => getComputedStyle(node).filter)).toBe('none')
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()

  await page.getByRole('button', { name: /Baca soal/ }).click()
  await expect(page.getByRole('dialog')).toContainText(firstPrompt)
  await expect(page.getByRole('dialog').locator('img')).toBeVisible()
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()

  // Phone: image remains unblurred and long text stays >= 14px instead of shrinking to 10px
  await page.setViewportSize({ width: 390, height: 844 })
  await expectArcadeViewport(page)
  await expectArcadeFittedText(page, '.mc-challenge')
  const phonePromptSize = await page.locator('.mc-prompt [data-fit-text]').evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
  const phoneChoiceSize = await page.locator('.mc-answer-slot [data-fit-text]').nth(1).evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
  expect(phonePromptSize).toBeGreaterThanOrEqual(14)
  expect(phoneChoiceSize).toBeGreaterThanOrEqual(14)

  // Answer first question and verify true-false with clear image as well
  await page.locator('.am-choice').filter({ hasText: 'Name Box' }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
  await expectArcadeViewport(page)
  const tfImg = page.locator('.tf-picture .am-quiz-image > img')
  await expect(tfImg).toBeVisible()
  expect(await tfImg.evaluate((node) => getComputedStyle(node).filter)).toBe('none')
})
