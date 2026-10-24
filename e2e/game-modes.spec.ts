import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { QUESTION_LABELS } from '../src/games/arcade/content'

test.beforeEach(async ({ page }) => { await mockUi(page, 'guest') })

for (const width of [320, 390, 768, 1440]) test(`mode discovery stays readable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await page.goto('/#games')
  const modes = page.getByRole('region', { name: 'Pilih petualanganmu', exact: true })
  await expect(modes.locator('.arcade-mode-card')).toHaveCount(4)
  await expect(modes.getByRole('link', { name: 'Mainkan Arcade', exact: true })).toHaveAttribute('href', '?game=arcade&view=play')
  await expect(modes.getByRole('link', { name: 'Jelajahi Battle', exact: true })).toHaveAttribute('href', '?game=battle')
  await expect(modes.getByRole('link', { name: 'Jelajahi Live Arena', exact: true })).toHaveAttribute('href', '?game=live-arena&view=host')
  expect(await modes.evaluate(root => [root, ...Array.from(root.querySelectorAll('.arcade-card-body, h3, p'))].every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true)
  await modes.screenshot({ path: `test-results/game-modes-${width}.png` })
  await page.getByRole('link', { name: 'Jelajahi Classroom Action', exact: true }).click()
  const classroom = page.getByRole('region', { name: 'Classroom Action', exact: true })
  await expect(classroom.getByRole('link')).toHaveCount(2)
  await expect(classroom.getByRole('link', { name: 'Mainkan Duel Rasi: Word Pull', exact: true })).toHaveAttribute('href', '?view=host&online=1')
  await expect(classroom.getByRole('link', { name: 'Mainkan Pick A Side', exact: true })).toHaveAttribute('href', '?game=pick-a-side-camera-quiz&view=host')
  await expect(classroom.getByRole('heading', { name: 'Susun Kata', exact: true })).toHaveCount(0)
})

test('Susun Kata launches from Arcade, survives refresh, completes, and replays', async ({ page }) => {
  await page.goto('/#games')
  await page.getByRole('link', { name: 'Mainkan Arcade', exact: true }).click()
  await page.getByRole('button', { name: 'Latihan Susun Kata / Kalimat', exact: true }).click()
  await expect(page).toHaveURL(/demo=scramble/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Susun Kata / Kalimat', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  for (const word of ['I', 'love', 'learning', 'English']) await page.getByRole('button', { name: word, exact: true }).click()
  await page.getByRole('button', { name: 'Lihat hasil putaran', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Perjuanganmu bernilai!', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Main lagi', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Susun Kata / Kalimat', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Ganti paket', exact: true }).click()
  await page.getByRole('dialog', { name: 'Pilih paket latihan', exact: true }).getByRole('button', { name: /Arcade Campuran/ }).click()
  await expect(page).toHaveURL(/demo=mixed/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Arcade Campuran', exact: true })).toBeVisible()
})

for (const [type, label] of Object.entries(QUESTION_LABELS)) test(`Arcade shortcut opens ${type} practice`, async ({ page }) => {
  await page.goto('/?game=arcade&view=play')
  await expect(page.getByRole('group', { name: 'Latihan per jenis permainan', exact: true }).getByRole('button')).toHaveCount(Object.keys(QUESTION_LABELS).length)
  await page.getByRole('button', { name: `Latihan ${label}`, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`demo=${type}`))
  await page.getByRole('button', { name: 'Isi latihan', exact: true }).click()
  const contents = page.getByRole('list', { name: 'Urutan soal', exact: true })
  await expect(contents.locator('li')).toHaveCount(1)
  await expect(contents).toContainText(label)
})
