import { expect, test } from '@playwright/test'
import { SAMPLE_ARCADE_PACK } from '../src/games/arcade/engine'
import { mockUi } from './fixtures/studio'
import { closeArcadeFlow, createSampleArcadeQuestions, openArcadeFlow, openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const pack = { ...SAMPLE_ARCADE_PACK, id: 'save-pack', subject: 'IPA', visibility: 'unlisted', status: 'draft', published_version: null, questions_count: 3 }

for (const fails of [false, true]) test(`Arcade locks the full editor during a delayed save and ${fails ? 'preserves edits on failure' : 'restores editing on success'}`, async ({ page }) => {
  await mockUi(page)
  let release!: () => void
  const response = new Promise<void>((resolve) => { release = resolve })
  let sent: Record<string, unknown> | null = null
  await page.route(API + '/api/v1/utiplay/arcade/packs/**', async (route) => {
    if (route.request().method() === 'PUT') {
      sent = route.request().postDataJSON()
      await response
      await route.fulfill(fails ? { status: 503, json: { message: 'Simpan sedang terganggu.' } } : { json: { data: { ...pack, ...sent, revision: 2 } } })
    } else await route.fulfill({ json: { data: pack } })
  })
  await page.goto('/?view=studio&game=arcade&pack=cloud:save-pack')
  await page.getByLabel('Nama paket', { exact: true }).fill('Materi yang tetap aman')
  await page.getByLabel('Mata pelajaran', { exact: true }).fill('Biologi')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Judul soal 1', { exact: true }).fill('Pertanyaan diperbarui')
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^1 Informasi game/ })).toBeDisabled()
  await expect(page.getByRole('tab', { name: /^3 Tinjau/ })).toBeDisabled()
  await expect(page.getByLabel('Judul soal 1', { exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Gandakan soal 1', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Tambah soal', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Daftar paket', exact: true })).toBeDisabled()
  expect(sent).toMatchObject({ title: 'Materi yang tetap aman', subject: 'Biologi' })
  if (!fails) await page.screenshot({ path: 'test-results/arcade-save-locked.png' })
  release()
  if (fails) await expect(page.getByRole('alert')).toContainText('Simpan sedang terganggu.')
  else await expect(page.getByRole('status').filter({ hasText: 'Paket tersimpan di akun.' })).toBeVisible()
  await expect(page.getByLabel('Judul soal 1', { exact: true })).toHaveValue('Pertanyaan diperbarui')
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toBeEnabled()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Materi yang tetap aman')
  await expect(page.getByLabel('Mata pelajaran', { exact: true })).toHaveValue('Biologi')
  await expect(page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }))[fails ? 'toBeEnabled' : 'toBeDisabled']()
})

test('a delayed create response does not reopen the editor after leaving Studio Arcade', async ({ page }) => {
  await mockUi(page)
  let release!: () => void
  const response = new Promise<void>((resolve) => { release = resolve })
  await page.route(API + '/api/v1/utiplay/arcade/packs', async (route) => {
    await response
    await route.fulfill({ json: { data: { ...pack, ...route.request().postDataJSON() } } })
  })
  await page.goto('/?view=studio&game=arcade&pack=new')
  await createSampleArcadeQuestions(page)
  await setArcadeFlowMode(page, 'learn')
  await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Menu Studio', exact: true }).click()
  await page.getByRole('navigation', { name: 'Menu Studio seluler', exact: true }).getByRole('button', { name: 'Pengaturan', exact: true }).click()
  await page.getByRole('dialog', { name: 'Perubahan belum disimpan' }).getByRole('button', { name: 'Buang perubahan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pengaturan', exact: true })).toBeVisible()
  const completed = page.waitForResponse((value) => value.url().endsWith('/arcade/packs') && value.request().method() === 'POST')
  release()
  await completed
  await expect(page).toHaveURL(/section=settings/)
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveCount(0)
})

test('Studio saves and reopens the Arcade question shuffle setting', async ({ page }) => {
  await mockUi(page)
  let saved = { ...pack }
  await page.route(API + '/api/v1/utiplay/arcade/packs/save-pack', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      expect(body.flow).toMatchObject({ mode: 'learn', shuffleQuestions: true })
      saved = { ...pack, ...body, revision: 2 }
    }
    await route.fulfill({ json: { data: saved } })
  })
  await page.goto('/?view=studio&game=arcade&pack=cloud:save-pack')
  await openArcadeFlow(page)
  const shuffle = page.getByRole('checkbox', { name: 'Acak urutan soal' })
  await expect(shuffle).toBeVisible({ timeout: 15000 })
  await expect(shuffle).not.toBeChecked()
  await shuffle.check()
  await closeArcadeFlow(page)
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Paket tersimpan di akun.' })).toBeVisible()
  await page.reload()
  await openArcadeFlow(page)
  await expect(shuffle).toBeChecked({ timeout: 15000 })
  await closeArcadeFlow(page)
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await expect(page.getByText('Belajar · Urutan soal acak', { exact: true })).toBeVisible()
})
