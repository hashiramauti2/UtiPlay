import type { Page } from '@playwright/test'

export async function openArcadeQuestion(page: Page, number: number) {
  await page.getByRole('tab', { name: /^2 Soal/ }).click()
  await page.getByRole('navigation', { name: 'Daftar soal Arcade' }).getByRole('button', { name: new RegExp(`^Buka soal ${number} ·`) }).click()
}

export async function deleteArcadeQuestion(page: Page, number: number) {
  await openArcadeQuestion(page, number)
  await page.getByRole('button', { name: `Hapus soal ${number}`, exact: true }).click()
  await page.getByRole('dialog', { name: 'Hapus soal Arcade?' }).getByRole('button', { name: 'Hapus soal', exact: true }).click()
}
