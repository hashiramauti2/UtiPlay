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
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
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
      imageUrl: '/assets/arcade/lobby-hero.webp',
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
  expect(await mcImg.evaluate((image) => image.clientWidth - image.closest('.mc-picture')!.clientWidth)).toBeGreaterThanOrEqual(-4)
  const phonePromptSize = await page.locator('.mc-prompt [data-fit-text]').evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
  const phoneChoiceSize = await page.locator('.mc-answer-slot [data-fit-text]').nth(1).evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
  expect(phonePromptSize).toBeGreaterThanOrEqual(14)
  expect(phoneChoiceSize).toBeGreaterThanOrEqual(14)

  await page.setViewportSize({ width: 390, height: 520 })
  const questionArea = page.locator('.ap-input')
  await expect.poll(() => questionArea.evaluate(area => area.scrollHeight > area.clientHeight)).toBe(true)
  expect(await questionArea.evaluate(area => getComputedStyle(area, '::-webkit-scrollbar').width)).toBe('6px')
  expect(await questionArea.evaluate(area => getComputedStyle(area, '::-webkit-scrollbar-thumb').backgroundImage)).toContain('linear-gradient')
  await page.setViewportSize({ width: 390, height: 844 })

  const openImage = page.getByRole('button', { name: 'Lihat gambar', exact: true })
  await openImage.click()
  const dialog = page.getByRole('dialog', { name: 'Ilustrasi soal' })
  const slider = dialog.getByRole('slider', { name: 'Tingkat zoom gambar' })
  const imageWindow = dialog.getByRole('region', { name: 'Gambar yang dapat digeser' })
  await expect(slider).toBeEnabled()
  await expect(slider).toHaveValue('100')
  const fitWidth = (await zoomed.boundingBox())!.width
  expect(fitWidth).toBeGreaterThan(340)
  expect(await imageWindow.evaluate(window => window.scrollWidth - window.clientWidth)).toBeLessThanOrEqual(1)
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', '400%')
  await expect.poll(async () => (await zoomed.boundingBox())!.width / fitWidth).toBeCloseTo(4, 1)
  const maxScroll = await imageWindow.evaluate(window => {
    window.scrollLeft = window.scrollWidth
    return window.scrollLeft
  })
  expect(maxScroll).toBeGreaterThan(fitWidth * 2)
  await dialog.getByRole('button', { name: 'Pas layar' }).click()
  await expect(slider).toHaveValue('100')
  await expect.poll(() => imageWindow.evaluate(window => window.scrollLeft)).toBe(0)
  await slider.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(openImage).toBeFocused()

  // Answer first question and verify true-false with clear image as well
  await page.locator('.am-choice').filter({ hasText: 'Name Box' }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
  await expectArcadeViewport(page)
  const tfImg = page.locator('.tf-picture .am-quiz-image > img')
  await expect(tfImg).toBeVisible()
  expect(await tfImg.evaluate((node) => getComputedStyle(node).filter)).toBe('none')

  await page.setViewportSize({ width: 320, height: 568 })
  await openImage.click()
  const statementDialog = page.getByRole('dialog', { name: 'Ilustrasi pernyataan' })
  const statementSlider = statementDialog.getByRole('slider')
  await expect(statementSlider).toBeInViewport()
  await expect(statementSlider).toBeEnabled()
  await statementSlider.press('End')
  await expect(statementSlider).toHaveValue('400')
  const verticalScroll = await statementDialog.getByRole('region').evaluate(window => {
    window.scrollTop = window.scrollHeight
    return window.scrollTop
  })
  expect(verticalScroll).toBeGreaterThan(300)
})
