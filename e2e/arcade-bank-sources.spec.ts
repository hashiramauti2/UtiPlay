import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { ArcadeBankQuota, ArcadeCloudPack } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const banks = [
  { id: 'ipa', title: 'IPA', subject: 'IPA', questions_count: 100, version: 2 },
  { id: 'bahasa-inggris', title: 'Bahasa Inggris', subject: 'Bahasa Inggris', questions_count: 100, version: 1 },
  { id: 'bahasa-indonesia', title: 'Bahasa Indonesia', subject: 'Bahasa Indonesia', questions_count: 100, version: 1 },
  { id: 'informatika', title: 'Informatika', subject: 'Informatika', questions_count: 100, version: 1 },
]
const quotas: ArcadeBankQuota[] = banks.map((bank, index) => ({ bank_id: bank.id, count: [10, 8, 7, 5][index] }))
const pack: ArcadeCloudPack = {
  id: 'bank-pack', revision: 1, title: 'Latihan lintas mapel', description: '', subject: 'Campuran',
  visibility: 'private', status: 'draft', published_version: null, questions: [], questions_count: 0,
}
const sample = { id: 'question-ipa', type: 'multiple-choice', title: 'IPA · Pengenalan', prompt: 'Benda manakah yang padat?', options: ['Kayu', 'Udara'], answer: 0, seconds: 30 }

test('Studio previews, saves and publishes Arcade quotas from four banks', async ({ page }) => {
  await mockUi(page)
  let saved = { ...pack }
  let previewQuotas: ArcadeBankQuota[] | undefined
  await page.route(API + '/api/v1/utiplay/arcade/bank-sources', route => route.fulfill({ json: { data: banks } }))
  await page.route(API + '/api/v1/utiplay/arcade/bank-sources/preview', async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    previewQuotas = route.request().postDataJSON().question_banks
    await route.fulfill({ json: { data: [sample] } })
  })
  await page.route(url => url.href === API + '/api/v1/utiplay/arcade/packs/bank-pack' || url.href === API + '/api/v1/utiplay/arcade/packs/bank-pack/publish', async route => {
    const method = route.request().method()
    if (method === 'OPTIONS') return route.fallback()
    if (method === 'PUT') saved = { ...pack, ...route.request().postDataJSON(), revision: 2, questions_count: 30 }
    if (method === 'POST') {
      expect(route.request().postDataJSON()).toEqual({ revision: 2, action: 'publish' })
      saved = { ...saved, status: 'published', published_version: 1 }
    }
    await route.fulfill({ json: { data: saved } })
  })

  await page.goto('/?view=studio&game=arcade&pack=cloud:bank-pack')
  const questionsTab = page.getByRole('tab', { name: /^2 Soal/ })
  await expect(questionsTab).toBeVisible({ timeout: 15000 })
  await page.getByRole('group', { name: 'Sumber soal', exact: true }).getByRole('button', { name: 'Bank Soal', exact: true }).click()
  await questionsTab.click()
  for (const [index, bank] of banks.entries()) {
    await page.getByLabel('Pilih Bank Soal', { exact: true }).selectOption(bank.id)
    await page.getByRole('button', { name: 'Tambah bank' }).click()
    await page.getByLabel('Jumlah dari ' + bank.title, { exact: true }).fill(String(quotas[index].count))
  }
  await expect(page.getByText('30 / 50 soal per putaran', { exact: true })).toBeVisible()

  const ipa = page.getByLabel('Jumlah dari IPA', { exact: true })
  await ipa.fill('40')
  await expect(page.getByText('60 / 50 soal per putaran', { exact: true })).toBeVisible()
  await ipa.fill('10')

  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await expect.poll(() => previewQuotas).toEqual(quotas)
  await expect(page.getByRole('button', { name: 'Kembali ke editor', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Kembali ke editor', exact: true }).click()
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Paket tersimpan di akun.' })).toBeVisible()
  expect(saved.question_banks).toEqual(quotas)
  expect(saved.flow?.shuffleQuestions).toBe(true)

  await page.reload()
  await expect(page.getByRole('group', { name: 'Sumber soal', exact: true }).getByRole('button', { name: 'Bank Soal', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 15000 })
  await questionsTab.click()
  await expect(ipa).toHaveValue('10')
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await expect(page.getByText('30 soal · 4 Bank Soal', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Tantangan terbit sebagai versi 1' })).toBeVisible()
})
