import { expect, test } from '@playwright/test'
import { SAMPLE_MIXED_PACK } from '../src/games/arcade/engine'
import { mockUi } from './fixtures/studio'
import { closeArcadeProperties, openArcadeProperties, openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const pack = { ...SAMPLE_MIXED_PACK, id: 'workspace-pack', subject: 'Bahasa Inggris', visibility: 'public', status: 'published', published_version: 1, questions_count: 30, questions: Array.from({ length: 30 }, (_, index) => ({ ...SAMPLE_MIXED_PACK.questions[2], id: 'question-' + index, title: `Percakapan sehari-hari ${index + 1}` })) }

test('Studio saves student-only access for Learn and Sprint', async ({ page }) => {
  await mockUi(page)
  let current = { ...pack, revision: 1 }
  const savedModes: string[] = []
  await page.route(API + '/api/v1/utiplay/arcade/packs/workspace-pack', async route => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      expect(body.visibility).toBe('school_students')
      savedModes.push(body.flow.mode)
      current = { ...current, ...body, revision: current.revision + 1 }
    }
    await route.fulfill({ json: { data: current } })
  })

  await page.goto('/?view=studio&game=arcade&pack=cloud:workspace-pack')
  const access = page.getByRole('combobox', { name: 'Akses tantangan' })
  await setArcadeFlowMode(page, 'staged')
  await expect(access.getByRole('option', { name: 'Khusus siswa (login NISN)' })).toHaveCount(0)
  await setArcadeFlowMode(page, 'learn')
  await access.selectOption({ label: 'Khusus siswa (login NISN)' })
  const save = page.getByRole('button', { name: 'Simpan perubahan ke akun' })
  await save.click()
  await expect(save).toBeDisabled()
  await setArcadeFlowMode(page, 'sprint')
  await expect(access).toHaveValue('school_students')
  await save.click()
  await expect(save).toBeDisabled()
  expect(savedModes).toEqual(['learn', 'sprint'])
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await expect(page.getByText('Khusus siswa (login NISN)', { exact: true })).toBeVisible()
})

for (const width of [1440, 1280, 390, 320]) test(`Arcade separates information, one question and publishing at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1000 })
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/arcade/packs/workspace-pack', route => route.fulfill({ json: { data: pack } }))
  await page.goto('/?view=studio&game=arcade&pack=cloud:workspace-pack')
  await expect(page.getByRole('tab', { name: /^1 Informasi game/ })).toHaveAttribute('aria-selected', 'true', { timeout: 15_000 })
  await expect(page.getByLabel('Nama paket', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Jenis permainan soal 1', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Tautan tantangan')).toHaveCount(0)
  await page.getByLabel('Nama paket', { exact: true }).fill('English Unlocked')
  await setArcadeFlowMode(page, 'learn')
  await page.locator('#arcade-editor-form').evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await page.screenshot({ path: `test-results/arcade-editor-information-${width}.png`, animations: 'disabled' })
  await page.getByRole('button', { name: 'Lanjut ke soal', exact: true }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveCount(0)
  await openArcadeProperties(page, 1)
  await expect(page.getByRole('combobox', { name: /^Jenis permainan soal/ })).toHaveCount(1)
  await closeArcadeProperties(page)
  if (width >= 1280) {
    const sidebar = await page.locator('.arcade-question-sidebar').boundingBox()
    const editor = await page.locator('.arcade-question-main').boundingBox()
    expect(sidebar!.x + sidebar!.width).toBeLessThanOrEqual(editor!.x)
  }
  await openArcadeQuestion(page, 12)
  await openArcadeProperties(page, 12)
  await page.getByLabel('Judul soal 12', { exact: true }).fill('Singkatan: POV')
  await page.getByLabel('Pembahasan soal 12 (opsional)', { exact: true }).fill('POV berarti point of view.')
  await closeArcadeProperties(page)
  await page.getByLabel('Pilihan A soal 12', { exact: true }).fill('Point of view')
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('English Unlocked')
  await openArcadeQuestion(page, 12)
  await expect(page.getByLabel('Pilihan A soal 12', { exact: true })).toHaveValue('Point of view')
  await openArcadeProperties(page, 12)
  await expect(page.getByLabel('Pembahasan soal 12 (opsional)', { exact: true })).toHaveValue('POV berarti point of view.')
  await closeArcadeProperties(page)
  await page.locator('#arcade-editor-form').evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await page.screenshot({ path: `test-results/arcade-editor-questions-${width}.png`, animations: 'disabled' })
  expect(await page.locator('.studio-body').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Tinjau paket', exact: true }).click()
  await expect(page.getByLabel('Tautan tantangan')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Simpan sebelum menerbitkan', exact: true })).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'English Unlocked', exact: true, level: 3 })).toBeVisible()
  await page.locator('#arcade-editor-form').evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
  await page.screenshot({ path: `test-results/arcade-editor-review-${width}.png`, animations: 'disabled' })
  await page.getByRole('button', { name: /^12\. Singkatan: POV/ }).click()
  await openArcadeProperties(page, 12)
  await expect(page.getByLabel('Judul soal 12', { exact: true })).toHaveValue('Singkatan: POV')
  await closeArcadeProperties(page)
  await page.getByRole('button', { name: 'Soal berikutnya', exact: true }).click()
  await openArcadeProperties(page, 13)
  await expect(page.getByLabel('Judul soal 13', { exact: true })).toBeVisible()
  await closeArcadeProperties(page)
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).scrollIntoViewIfNeeded()
  const actions = await page.locator('.arcade-editor-actions').boundingBox()
  expect(actions!.y).toBeGreaterThanOrEqual(0)
  expect(actions!.y + actions!.height).toBeLessThan(180)
})

test('saving from review opens an invalid hidden question and keeps other edits', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await page.getByLabel('Nama paket', { exact: true }).fill('Paket tetap aman')
  await openArcadeQuestion(page, 3)
  await page.getByRole('button', { name: 'Hapus pilihan A soal 3' }).click()
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Periksa soal 3' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^2 Soal/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByRole('tab', { name: /^1 Informasi game/ }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Paket tetap aman')
  await page.getByLabel('Nama paket', { exact: true }).fill('')
  await openArcadeQuestion(page, 1)
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^1 Informasi game/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('alert')).toContainText('Paket harus memiliki nama')
})

test('tabs support keyboard navigation without changing the package', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  const information = page.getByRole('tab', { name: /^1 Informasi game/ })
  await information.focus()
  await information.press('ArrowRight')
  await expect(page.getByRole('tab', { name: /^2 Soal/ })).toBeFocused()
  await page.getByRole('tab', { name: /^2 Soal/ }).press('End')
  await expect(page.getByRole('tab', { name: /^3 Tinjau/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: /^3 Tinjau/ }).press('Home')
  await expect(information).toBeFocused()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Paket Arcade baru')
})

test('review publishes the saved revision and keeps every question in the package', async ({ page }) => {
  await mockUi(page)
  let current = { ...pack }
  const writes: string[] = []
  await page.route(API + '/api/v1/utiplay/arcade/packs/workspace-pack**', async route => {
    const method = route.request().method()
    if (method === 'PUT') {
      const body = route.request().postDataJSON()
      expect(body.questions).toHaveLength(30)
      expect(body.questions[11]).toMatchObject({ title: 'Soal yang disimpan' })
      current = { ...current, ...body, revision: 2 }
      writes.push('save')
    } else if (method === 'POST') {
      expect(route.request().postDataJSON()).toMatchObject({ revision: 2 })
      current = { ...current, published_version: 2 }
      writes.push('publish')
    }
    await route.fulfill({ json: { data: current } })
  })
  await page.goto('/?view=studio&game=arcade&pack=cloud:workspace-pack')
  await openArcadeQuestion(page, 12)
  await page.getByLabel('Judul soal 12', { exact: true }).fill('Soal yang disimpan')
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await expect(page.getByRole('button', { name: 'Simpan sebelum menerbitkan', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^3 Tinjau/ })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Versi terbit: 2', exact: true })).toBeVisible()
  expect(writes).toEqual(['save', 'publish'])
})
