import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { QUESTION_LABELS } from '../src/games/arcade/content'

for (const [width, sample] of [[390, 'mixed'], [1440, 'word-search']] as const) test(`practice back returns to Arcade at ${width}px`, async ({ page }) => {
  await mockUi(page, 'guest')
  await page.setViewportSize({ width, height: 844 })
  await page.goto('/?game=arcade&view=play&demo=' + sample)
  await page.getByRole('button', { name: 'Kembali ke Arcade', exact: true }).click()
  await expect(page).toHaveURL('http://127.0.0.1:5174/?game=arcade&view=play')
  await expect(page.getByRole('button', { name: 'Pemanasan', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Latihan Arcade', exact: true })).toHaveCount(0)
})

test('phone Back lets players stay in an active warmup or return to the catalog', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?game=arcade&view=play')
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  await page.getByRole('button', { name: 'Soal campuran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()

  await page.goBack()
  const confirm = page.getByRole('dialog', { name: 'Keluar dari latihan?' })
  await confirm.getByRole('button', { name: 'Lanjut bermain' }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()
  await expect(page).toHaveURL(/demo=mixed/)

  await page.goBack()
  await confirm.getByRole('button', { name: 'Keluar latihan' }).click()
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu' })).toBeVisible()
  await expect(page).not.toHaveURL(/demo=/)
})

for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1440, 900]]) test(`practice launch fits ${width}x${height} and keeps all types in one package`, async ({ page }) => {
  await mockUi(page, 'guest')
  await page.setViewportSize({ width, height })
  await page.goto('/?game=arcade&view=play&demo=mixed')
  await expect(page.getByRole('heading', { name: 'Arcade Campuran', exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Latihan Arcade', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('.am-practice-launch').evaluate(root => [root, ...Array.from(root.querySelectorAll('h1, p, button'))].every(node => {
    const box = node.getBoundingClientRect()
    return box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 && node.scrollWidth <= node.clientWidth + 1
  }))).toBe(true)
  await expect.poll(() => page.locator('.am-practice-launch').evaluate(root => getComputedStyle(root).opacity)).toBe('1')
  await page.screenshot({ path: `test-results/arcade-practice-${width}.png` })
  await page.getByRole('button', { name: 'Isi latihan', exact: true }).click()
  const list = page.getByRole('list', { name: 'Urutan soal' })
  await expect(list.locator('li')).toHaveCount(Object.keys(QUESTION_LABELS).length)
  for (const label of Object.values(QUESTION_LABELS)) await expect(list).toContainText(label)
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await page.getByRole('button', { name: 'Ganti paket', exact: true }).click()
  const picker = page.getByRole('dialog', { name: 'Pilih paket latihan', exact: true })
  await expect(picker.getByRole('button', { pressed: true })).toContainText('Arcade Campuran')
  await expect(picker.locator('.am-practice-packs > button')).toHaveCount(2)
  await expect(picker.getByRole('button', { name: /Tebak Audio|Benar atau Salah/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.ws-board')).toBeVisible()
})

for (const sample of ['audio', 'truth']) test(`old ${sample} link opens the complete mixed practice after refresh`, async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/?game=arcade&view=play&demo=' + sample)
  await expect(page).toHaveURL(/demo=mixed/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Arcade Campuran', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ganti paket', exact: true })).toBeVisible()
})
