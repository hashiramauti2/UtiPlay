import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { closeArcadeProperties, openArcadeProperties, openArcadeQuestion } from './fixtures/arcade-editor'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
async function editor(page: Page, game: 'pick-a-side' | 'word-pull') {
  await mockUi(page)
  const questions = Array.from({ length: 5 }, (_, i) => ({ id: `q-${i}`, public_id: `q-${i}`, question_text: `Pertanyaan ${i + 1}?`, option_a: 'Kucing', option_b: 'Anjing', correct_option: 'A', explanation: '', difficulty: 1, position: i + 1, is_active: true, asset_source: 'builtin', asset_reference: 'apple', alt_text: `Gambar apel ${i + 1}`, canonical_answer: 'apel', accepted_aliases: [], image_url: '/assets/brand/utiplay-icon.png', category: null }))
  let pack = { id: 'safety', public_id: 'safety', name: 'Paket aman', slug: 'paket-aman', description: '', subject: 'IPA', grade_level: 'VIII', visibility: 'private', organization: null, status: 'draft', can_edit: true, can_publish: true, can_delete: true, active_questions_count: 5, questions_count: 5, active_prompt_count: 5, visual_ready_count: 5, readiness: { ready: true, issues: [] }, questions, prompts: questions }
  const writes: string[] = []
  await page.route(API + `/api/v1/utiplay/${game}/**`, async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (request.method() === 'OPTIONS') { await route.fulfill({ status: 204 }); return }
    if (request.method() !== 'GET') writes.push(request.method() + ' ' + path)
    if (path.endsWith('/presets')) { await route.fulfill({ json: { data: [{ key: 'apple', url: '/assets/brand/utiplay-icon.png' }] } }); return }
    if (request.method() === 'DELETE') {
      const id = path.split('/').at(-1)
      pack = { ...pack, questions: pack.questions.filter(q => q.id !== id), prompts: pack.prompts.filter(q => q.id !== id) }
      await route.fulfill({ status: 204 }); return
    }
    if (path.endsWith('/publish')) pack = { ...pack, status: 'published' }
    else if (request.method() === 'PUT') pack = { ...pack, ...request.postDataJSON() }
    else if (request.method() === 'PATCH') {
      const id = path.split('/').at(-1), data = request.postDataJSON()
      pack = { ...pack, questions: pack.questions.map(q => q.id === id ? { ...q, ...data } : q), prompts: pack.prompts.map(q => q.id === id ? { ...q, ...data } : q) }
    }
    await route.fulfill({ json: { data: pack } })
  })
  await page.goto(`/?view=studio&game=${game}&pack=safety`)
  return writes
}

for (const game of ['pick-a-side', 'word-pull'] as const) {
  for (const width of [320, 1366]) test(`${game} editor and its saved-question form fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await editor(page, game)
    if (width > 1000) {
      const forms = page.locator('.studio-authoring-grid > form')
      await expect(forms).toHaveCount(2)
      const metadata = (await forms.first().boundingBox())!, question = (await forms.nth(1).boundingBox())!
      expect(Math.abs(metadata.y - question.y)).toBeLessThan(2)
      expect(question.x).toBeGreaterThan(metadata.x + metadata.width)
    }
    await page.screenshot({ path: `test-results/studio-${game}-${width}-initial.png` })
    await page.locator(game === 'pick-a-side' ? '.studio-question-card' : '.studio-prompt-card').nth(0).getByRole('button', { name: 'Edit', exact: true }).click()
    const field = page.getByLabel(game === 'pick-a-side' ? 'Pertanyaan' : 'Jawaban utama', { exact: true })
    await expect(field).toBeVisible()
    expect(await page.locator('.studio-body').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
    await page.screenshot({ path: `test-results/studio-${game}-${width}.png` })
  })

  test(`${game} protects question changes, preserves package details and publishes only after both saves`, async ({ page }) => {
    const writes = await editor(page, game)
    const field = page.getByLabel(game === 'pick-a-side' ? 'Pertanyaan' : 'Jawaban utama', { exact: true })
    await page.getByLabel('Nama paket', { exact: true }).fill('Nama belum disimpan')
    await field.fill('Isian soal belum disimpan')
    const publish = page.getByRole('button', { name: 'Terbitkan', exact: true })
    await expect(publish).toBeDisabled()
    const cards = page.locator(game === 'pick-a-side' ? '.studio-question-card' : '.studio-prompt-card')
    await cards.nth(0).getByRole('button', { name: 'Edit', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Perubahan soal belum disimpan' })
    await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
    await expect(field).toHaveValue('Isian soal belum disimpan')
    await cards.nth(0).getByRole('button', { name: 'Edit', exact: true }).click()
    await dialog.getByRole('button', { name: 'Buang perubahan soal' }).click()
    await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Nama belum disimpan')
    await field.fill('Perubahan soal yang benar')
    await page.getByRole('button', { name: 'Simpan detail paket', exact: true }).click()
    await expect(publish).toBeDisabled()
    await expect(field).toHaveValue('Perubahan soal yang benar')
    await page.getByRole('button', { name: 'Simpan soal', exact: true }).click()
    await expect(publish).toBeEnabled()
    await publish.click()
    await expect(page.getByRole('status').filter({ hasText: 'Paket diterbitkan' })).toBeVisible()
    expect(writes.filter(value => value.endsWith('/publish'))).toHaveLength(1)
  })

  test(`${game} deleting another saved question keeps the unsaved form protected`, async ({ page }) => {
    await editor(page, game)
    const field = page.getByLabel(game === 'pick-a-side' ? 'Pertanyaan' : 'Jawaban utama', { exact: true })
    await field.fill('Soal baru yang harus tetap ada')
    await page.locator(game === 'pick-a-side' ? '.studio-question-card' : '.studio-prompt-card').nth(1).getByRole('button', { name: 'Hapus', exact: true }).click()
    await page.getByRole('dialog', { name: 'Hapus soal?', exact: true }).getByRole('button', { name: 'Hapus soal', exact: true }).click()
    await expect(field).toHaveValue('Soal baru yang harus tetap ada')
    await page.getByRole('button', { name: 'Kembali', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Perubahan belum disimpan', exact: true })).toBeVisible()
  })
}

test('Word Pull previews the selected upload before saving it', async ({ page }) => {
  await editor(page, 'word-pull')
  await page.getByLabel('Unggah gambar sendiri', { exact: true }).check()
  await page.getByLabel('File gambar (jpg/png/webp, maks 3 MB, sisi minimal 320 px)').setInputFiles({ name: 'gambar.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=', 'base64') })
  await expect(page.locator('.studio-image-preview img')).toHaveAttribute('src', /^blob:/)
  await expect(page.locator('.studio-image-preview img')).toBeVisible()
})

test('Pick A Side rejects duplicate choices before any question is sent', async ({ page }) => {
  const writes = await editor(page, 'pick-a-side')
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Pilih jawaban yang benar?')
  await page.getByRole('textbox', { name: 'Opsi A', exact: true }).fill('Kucing')
  await page.getByRole('textbox', { name: 'Opsi B', exact: true }).fill(' kUCING ')
  await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Opsi A dan Opsi B harus berbeda.')
  expect(writes).toEqual([])
})

test('Arcade opens the invalid question when saving from another question', async ({ page }) => {
  await mockUi(page); await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await openArcadeQuestion(page, 3)
  await page.getByRole('button', { name: 'Hapus pilihan A soal 3' }).click()
  await openArcadeQuestion(page, 1)
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Periksa soal 3' })).toBeVisible()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
})

for (const width of [320, 390, 1440]) test(`Arcade structured fields preserve answers and fit at ${width}px`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 900 }); await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await openArcadeQuestion(page, 3)
  await openArcadeProperties(page, 3)
  await expect(page.getByRole('combobox', { name: /^Jenis permainan soal/ })).toHaveCount(1)
  await closeArcadeProperties(page)
  await page.getByRole('radio', { name: 'Jadikan pilihan B soal 3 sebagai jawaban benar', exact: true }).check()
  await page.getByRole('button', { name: 'Hapus pilihan A soal 3' }).click()
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan A soal 3 sebagai jawaban benar', exact: true })).toBeChecked()
  await expect(page.getByLabel('Pilihan A soal 3', { exact: true })).toHaveValue('Chair')
  await page.getByRole('button', { name: 'Hapus pilihan A soal 3' }).click()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Jadikan pilihan A soal 3 sebagai jawaban benar', exact: true }).check()
  await openArcadeQuestion(page, 2)
  await page.getByLabel('Kiri pasangan 1', { exact: true }).fill('Red apple')
  await page.getByLabel('Kanan pasangan 1', { exact: true }).fill('Apel merah')
  await openArcadeQuestion(page, 7)
  const blanks = page.getByRole('group', { name: 'Pilih jawaban rumpang soal 7' })
  await blanks.getByRole('button', { name: 'go', exact: true }).click()
  await expect(blanks.getByRole('button', { name: 'go', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await openArcadeQuestion(page, 8)
  await page.getByLabel('Nama kategori 1', { exact: true }).fill('Hewan darat')
  await expect(page.locator('.studio-body')).toHaveJSProperty('scrollWidth', await page.locator('.studio-body').evaluate(node => node.clientWidth))
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).scrollIntoViewIfNeeded()
  await expect(page.getByRole('button', { name: 'Simpan draf latihan', exact: true })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: `test-results/studio-structured-${width}.png` })
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeQuestion(page, 2)
  await expect(page.getByLabel('Kiri pasangan 1', { exact: true })).toHaveValue('Red apple')
  await openArcadeQuestion(page, 3)
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan A soal 3 sebagai jawaban benar', exact: true })).toBeChecked()
  await expect(page.getByLabel('Pilihan A soal 3', { exact: true })).toHaveValue('Table')
})
