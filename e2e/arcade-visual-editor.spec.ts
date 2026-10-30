import { expect, test } from '@playwright/test'
import { QUESTION_LABELS, SAMPLE_MIXED_PACK } from '../src/games/arcade/engine'
import { mockUi } from './fixtures/studio'
import { closeArcadeProperties, openArcadeProperties, openArcadeQuestion } from './fixtures/arcade-editor'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

test('the palette adds all ten game types and restores keyboard focus on cancel', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await openArcadeQuestion(page, 1)
  const add = page.getByRole('button', { name: 'Tambah soal', exact: true })
  await add.click()
  const palette = page.getByRole('dialog', { name: 'Tambah soal', exact: true })
  await expect(palette.getByRole('button', { name: /^Tambah soal / })).toHaveCount(10)
  await page.screenshot({ path: 'test-results/arcade-visual-editor-palette-desktop.png' })
  await palette.press('Escape')
  await expect(palette).toHaveCount(0)
  await expect(add).toBeFocused()
  for (const [index, [type, label]] of Object.entries(QUESTION_LABELS).entries()) {
    await add.click()
    await palette.getByRole('button', { name: 'Tambah soal ' + label, exact: true }).click()
    const number = SAMPLE_MIXED_PACK.questions.length + index + 1
    await openArcadeProperties(page, number)
    await expect(page.getByLabel(`Jenis permainan soal ${number}`, { exact: true })).toHaveValue(type)
    await closeArcadeProperties(page)
    await expect(page.getByRole('navigation', { name: 'Daftar soal Arcade' }).getByRole('button')).toHaveCount(number)
  }
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeQuestion(page, 20)
  await expect(page.getByLabel('Jenis permainan soal 20', { exact: true })).toHaveValue('audio-quiz')
})

test('answer cards keep the key attached to the intended choice through removal and save', async ({ page }) => {
  await mockUi(page)
  const pack = { ...SAMPLE_MIXED_PACK, id: 'visual-pack', subject: 'IPA', visibility: 'unlisted', status: 'draft', published_version: null }
  let saved: Record<string, unknown> | undefined
  await page.route(API + '/api/v1/utiplay/arcade/packs/visual-pack', async route => {
    if (route.request().method() === 'PUT') saved = route.request().postDataJSON()
    await route.fulfill({ json: { data: { ...pack, ...saved, revision: saved ? 2 : 1 } } })
  })
  await page.goto('/?view=studio&game=arcade&pack=cloud:visual-pack')
  await openArcadeQuestion(page, 3)
  await page.getByLabel('Pilihan A soal 3', { exact: true }).fill('Baris satu\nbaris dua')
  await expect(page.getByLabel('Pilihan A soal 3', { exact: true })).toHaveValue('Baris satu baris dua')
  await expect(page.locator('.arcade-answer-card')).toHaveCount(4)
  const expectedAnswer = await page.getByLabel('Pilihan C soal 3', { exact: true }).inputValue()
  await page.getByRole('radio', { name: 'Jadikan pilihan C soal 3 sebagai jawaban benar', exact: true }).check()
  await page.getByRole('button', { name: 'Hapus pilihan A soal 3', exact: true }).click()
  await expect(page.getByLabel('Kunci jawaban soal 3', { exact: true })).toHaveValue('1')
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan B soal 3 sebagai jawaban benar', exact: true })).toBeChecked()
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Paket tersimpan di akun.' })).toBeVisible()
  const questions = saved!.questions as { id: string; options?: string[]; answer?: number }[]
  expect(questions.map(q => q.id)).toEqual(pack.questions.map(q => q.id))
  expect(questions[2].options).toHaveLength(3)
  expect(questions[2].options![questions[2].answer!]).toBe(expectedAnswer)
  expect(questions.filter((_, index) => index !== 2)).toEqual(pack.questions.filter((_, index) => index !== 2))
  await page.getByRole('button', { name: 'Hapus pilihan B soal 3', exact: true }).click()
  await expect(page.getByLabel('Kunci jawaban soal 3', { exact: true })).toHaveValue('-1')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 1366, height: 768 }, { width: 1280, height: 600 }, { width: 720, height: 800 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 568, height: 320 }, { width: 390, height: 320 }]) {
  test(`visual editor, properties and palette fit ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await mockUi(page)
    await page.goto('/?view=studio&game=arcade&pack=new-mixed')
    await openArcadeQuestion(page, 3)
    await expect(page.getByRole('button', { name: 'Simpan draf latihan', exact: true })).toBeInViewport()
    expect(await page.locator('.studio-body').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    if (viewport.width > 700) {
      expect(await page.locator('.studio-body').evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true)
      const rail = await page.locator('.arcade-question-sidebar').boundingBox()
      expect(rail!.y + rail!.height).toBeLessThanOrEqual(viewport.height)
    } else {
      const rail = await page.locator('.arcade-question-sidebar').boundingBox()
      expect(rail!.y + rail!.height).toBeCloseTo(viewport.height, 0)
    }
    await page.screenshot({ path: `test-results/arcade-visual-editor-${viewport.width}x${viewport.height}.png` })
    await openArcadeProperties(page, 3)
    await page.getByLabel('Judul soal 3', { exact: true }).fill('Judul tetap tersimpan')
    await page.getByLabel('Pembahasan soal 3 (opsional)', { exact: true }).fill('Penjelasan lengkap. '.repeat(30))
    await closeArcadeProperties(page)
    await expect(page.getByRole('button', { name: 'Simpan draf latihan', exact: true })).toBeInViewport()
    await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Tambah soal', exact: true })
    expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await dialog.getByRole('button', { name: 'Tambah soal Pengelompokan / Sort Tabel', exact: true }).click()
    await expect(page.getByLabel('Nama kategori 1', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
    await page.reload()
    await openArcadeQuestion(page, 3)
    await openArcadeProperties(page, 3)
    await expect(page.getByLabel('Judul soal 3', { exact: true })).toHaveValue('Judul tetap tersimpan')
    await expect(page.getByLabel('Pembahasan soal 3 (opsional)', { exact: true })).toHaveValue('Penjelasan lengkap. '.repeat(30).trim())
  })
}

test('previewing one question isolates it from other incomplete questions and returns to the same draft', async ({ page }) => {
  const requests = await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('learn')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Daftar kata soal 1', { exact: true }).fill('X')
  const number = SAMPLE_MIXED_PACK.questions.findIndex(q => q.type === 'true-false') + 1
  await openArcadeQuestion(page, number)
  await page.getByLabel(`Pernyataan soal ${number}`, { exact: true }).fill('Soal yang sedang dicoba.')
  await page.getByRole('button', { name: 'Pratinjau soal ini', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Tantangan Benar atau Salah', exact: true }).getByText('Soal yang sedang dicoba.', { exact: true })).toBeVisible()
  await expect(page.locator('.mc-round')).toHaveText('1 / 1')
  await page.getByRole('button', { name: 'Kembali ke editor', exact: true }).click()
  await page.getByRole('dialog', { name: 'Keluar dari latihan?' }).getByRole('button', { name: 'Keluar latihan', exact: true }).click()
  await expect(page.getByLabel(`Pernyataan soal ${number}`, { exact: true })).toHaveValue('Soal yang sedang dicoba.')
  await expect(page.getByRole('button', { name: 'Pratinjau soal ini', exact: true })).toBeFocused()
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Daftar kata soal 1', { exact: true })).toHaveValue('X')
  expect(requests.filter(request => /POST|PUT/.test(request))).toHaveLength(0)
})

test('search keeps question numbers and a full package cannot add or duplicate past fifty', async ({ page }) => {
  await mockUi(page)
  const pack = { ...SAMPLE_MIXED_PACK, id: 'fifty-pack', subject: 'IPA', visibility: 'unlisted', status: 'draft', published_version: null, questions: Array.from({ length: 50 }, (_, index) => ({ ...SAMPLE_MIXED_PACK.questions[2], id: 'q-' + index, title: 'Tantangan nomor ' + (index + 1) })) }
  await page.route(API + '/api/v1/utiplay/arcade/packs/fifty-pack', route => route.fulfill({ json: { data: pack } }))
  await page.goto('/?view=studio&game=arcade&pack=cloud:fifty-pack')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Cari soal Arcade', { exact: true }).fill('nomor 50')
  const list = page.getByRole('navigation', { name: 'Daftar soal Arcade' })
  await expect(list.getByRole('button')).toHaveCount(1)
  await list.getByRole('button', { name: 'Buka soal 50 · Pilihan Ganda', exact: true }).click()
  await expect(page.getByLabel('Judul soal 50', { exact: true })).toHaveValue('Tantangan nomor 50')
  await expect(page.getByRole('button', { name: 'Tambah soal', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Gandakan soal 50', exact: true })).toBeDisabled()
})

test('mobile cards choose the key directly and property actions preserve the original question', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await openArcadeQuestion(page, 3)
  const key = page.getByRole('radio', { name: 'Jadikan pilihan B soal 3 sebagai jawaban benar', exact: true })
  await key.check()
  await expect(key).toBeChecked()
  await openArcadeProperties(page, 3)
  await page.getByRole('button', { name: 'Gandakan soal 3', exact: true }).click()
  await expect(page.getByLabel('Judul soal 4', { exact: true })).toBeVisible()
  await closeArcadeProperties(page)
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan B soal 4 sebagai jawaban benar', exact: true })).toBeChecked()
  await openArcadeProperties(page, 4)
  await page.getByRole('button', { name: 'Hapus soal 4', exact: true }).click()
  await page.getByRole('dialog', { name: 'Hapus soal Arcade?', exact: true }).getByRole('button', { name: 'Hapus soal', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Daftar soal Arcade' }).getByRole('button')).toHaveCount(10)
  await openArcadeQuestion(page, 3)
  await expect(key).toBeChecked()
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeQuestion(page, 3)
  await expect(key).toBeChecked()
})

test('a single-question preview inherits the current stage time', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('staged')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Waktu babak mulai soal 1 (detik)', { exact: true }).fill('120')
  await openArcadeQuestion(page, 3)
  await page.getByRole('button', { name: 'Pratinjau soal ini', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await expect(page.locator('.mc-round')).toHaveText('1 / 1')
  await expect(page.locator('.ws-timer')).toContainText(/01:5[89]|02:00/)
})
