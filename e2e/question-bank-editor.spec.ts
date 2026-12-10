import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { BankQuestion, QuestionBank } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

async function openEditor(page: Page, count = 3) {
  await mockUi(page)
  let failSave = false
  let bank: QuestionBank = {
    id: '01K8QB00000000000000000001', title: 'COC Sumpah Pemuda', subject: 'Umum', revision: 1, published_version: null, questions_count: count,
    questions: Array.from({ length: count }, (_, i): BankQuestion => ({
      id: `editor-question-${i + 1}`, type: 'multiple-choice', prompt: i === 0 ? 'Hari Sumpah Pemuda diperingati setiap tanggal?' : `Pertanyaan latihan ${i + 1}`,
      options: i === 0 ? ['17 Agustus', '28 Oktober', '10 November', '2 Mei'] : ['Pilihan pertama', 'Pilihan kedua', 'Pilihan ketiga', 'Pilihan keempat'],
      answer: 1, seconds: 30, topic: 'Sejarah', difficulty: 'easy', image_id: null, image_alt: '', explanation: 'Sumpah Pemuda diperingati setiap 28 Oktober.',
    })),
  }
  const writes: unknown[] = []
  await page.route(API + '/api/v1/utiplay/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (request.method() === 'OPTIONS') { await route.fallback(); return }
    if (path.endsWith('/tournaments/capabilities')) { await route.fulfill({ json: { data: { enabled: true, capacity: 60, bank_limit: 500 } } }); return }
    if (path.endsWith('/publish')) { bank = { ...bank, published_version: 1 }; await route.fulfill({ json: { data: bank } }); return }
    if (path.endsWith('/question-banks/' + bank.id)) {
      if (request.method() === 'PUT') {
        const body = request.postDataJSON()
        writes.push(body)
        if (failSave) { await route.fulfill({ status: 503, json: { message: 'Server sedang tidak tersedia.' } }); return }
        bank = { ...bank, ...body, revision: bank.revision + 1, questions_count: body.questions.length }
      }
      await route.fulfill({ json: { data: bank } }); return
    }
    await route.fallback()
  })
  await page.goto('/?view=studio&game=question-bank&pack=' + bank.id)
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Hari Sumpah Pemuda diperingati setiap tanggal?', { timeout: 20000 })
  return { saved: () => bank, writes, failSave: (value: boolean) => { failSave = value }, bumpRevision: () => { bank = { ...bank, revision: bank.revision + 1 } } }
}

test('teacher edits on the canvas, duplicates and reorders without sharing question IDs, then saves and publishes', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  const fixture = await openEditor(page)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Apa makna persatuan bagi pelajar?')
  await page.getByLabel('Pilihan C', { exact: true }).fill('Bekerja sama meskipun berbeda latar belakang')
  await page.getByRole('radio', { name: 'Jadikan pilihan C sebagai jawaban benar' }).check()
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan C sebagai jawaban benar', exact: true })).toBeChecked()
  await expect(page.getByRole('combobox', { name: 'Kunci jawaban', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Gandakan soal', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Soal (4/500)', exact: true })).toBeVisible()
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Salinan yang diedit sendiri')
  await page.getByRole('button', { name: 'Naik', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Soal 1', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  const questions = fixture.saved().questions
  expect(new Set(questions.map(q => q.id)).size).toBe(4)
  expect(questions[0].prompt).toBe('Salinan yang diedit sendiri')
  expect(questions[1]).toMatchObject({ id: 'editor-question-1', prompt: 'Apa makna persatuan bagi pelajar?', answer: 2 })
  await page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.').check()
  await page.getByRole('button', { name: 'Terbitkan versi bank', exact: true }).click()
  await expect(page.getByText('Versi 1 terbit. Siap dipilih untuk Tournament.')).toBeVisible()
})

test('unfinished drafts survive reload, require explicit recovery, and clear after a successful save', async ({ page }) => {
  await openEditor(page)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('')
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  page.on('dialog', dialog => { void dialog.accept() })
  await page.reload()
  await expect(page.getByRole('region', { name: 'Pulihkan draf perangkat' })).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('editor-recovery.png') })
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Pulihkan draf perangkat', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('')
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toBeFocused()
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Draf sudah lengkap dan aman')
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('utiplay.bank-recovery.')))).toEqual([])
  await page.reload()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Draf sudah lengkap dan aman')
  await expect(page.getByRole('region', { name: 'Pulihkan draf perangkat' })).toHaveCount(0)
})

test('recovery warns about a newer server revision and remains isolated from another account', async ({ page }) => {
  const fixture = await openEditor(page)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Salinan guru pertama')
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  fixture.bumpRevision()
  page.on('dialog', dialog => { void dialog.accept() })
  await page.reload()
  await expect(page.getByText('Versi bank di akun berbeda.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Pulihkan draf perangkat', exact: true }).click()
  await page.getByRole('dialog', { name: 'Pulihkan salinan perangkat?', exact: true }).getByRole('button', { name: 'Pulihkan salinan', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Salinan guru pertama')
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  await page.route(API + '/api/v1/auth/session', route => route.fulfill({ json: { data: { id: 'other-teacher', name: 'Guru lain', email: 'other@example.test', status: 'active', capabilities: { studio: true }, identities: [], memberships: [] } } }))
  await page.reload()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Pulihkan draf perangkat' })).toHaveCount(0)
  await expect(page.getByLabel('Pertanyaan', { exact: true })).not.toHaveValue('Salinan guru pertama')
})

test('storage failure is visible and does not prevent saving to the account', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') } })
  await openEditor(page)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Tetap dapat disimpan ke akun')
  await expect(page.getByText('Salinan perangkat gagal disimpan.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
})

test('a new bank can recover a blank unfinished question before its first account save', async ({ page }) => {
  await openEditor(page)
  await page.goto('/?view=studio&game=question-bank&pack=new')
  await page.locator('.qb-canvas-empty').getByRole('button', { name: 'Tambah soal manual', exact: true }).click()
  await page.getByLabel('Nama bank soal', { exact: true }).fill('Rancangan bank baru')
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  page.on('dialog', dialog => { void dialog.accept() })
  await page.reload()
  await page.getByRole('button', { name: 'Pulihkan draf perangkat', exact: true }).click()
  await expect(page.getByLabel('Nama bank soal', { exact: true })).toHaveValue('Rancangan bank baru')
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('')
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Soal (1/500)', exact: true })).toBeVisible()
})

test('a missing bank key focuses the answer cards on a phone and saves an explicit selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const fixture = await openEditor(page)
  await page.getByRole('button', { name: 'Tambah soal manual', exact: true }).click()
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Berapa 2 + 2?')
  await page.getByLabel('Pilihan A', { exact: true }).fill('3')
  await page.getByLabel('Pilihan B', { exact: true }).fill('4')
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan A sebagai jawaban benar', exact: true })).toBeFocused()
  await expect(page.getByRole('combobox', { name: 'Kunci jawaban', exact: true })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Jadikan pilihan B sebagai jawaban benar', exact: true }).check()
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  expect(fixture.saved().questions[3]).toMatchObject({ prompt: 'Berapa 2 + 2?', options: ['3', '4'], answer: 1 })
})

test('another tab cannot silently replace the current editing session', async ({ page, context }) => {
  await openEditor(page)
  const second = await context.newPage()
  await openEditor(second)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Pekerjaan dari tab pertama')
  await expect(page.getByText('Salinan pemulihan tersimpan di perangkat ini', { exact: true })).toBeVisible()
  await expect(second.getByRole('region', { name: 'Pulihkan draf perangkat' })).toBeVisible()
  await expect(second.getByLabel('Pertanyaan', { exact: true })).not.toHaveValue('Pekerjaan dari tab pertama')
  await expect(second.getByLabel('Pertanyaan', { exact: true })).toBeDisabled()
  await second.getByRole('button', { name: 'Pulihkan draf perangkat', exact: true }).click()
  await expect(second.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Pekerjaan dari tab pertama')
  await second.close()
})

test('validation opens the relevant question and property on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openEditor(page)
  await page.getByLabel('Lompat ke soal').selectOption('editor-question-3')
  await page.getByRole('button', { name: 'Properti soal', exact: true }).click()
  await page.getByLabel('Waktu (detik)', { exact: true }).fill('301')
  await page.getByRole('button', { name: 'Tutup properti soal', exact: true }).click()
  await page.getByLabel('Lompat ke soal').selectOption('editor-question-1')
  await page.getByRole('button', { name: 'Soal 3: Waktu harus 10–300 detik.', exact: true }).click()
  await expect(page.getByLabel('Lompat ke soal')).toHaveValue('editor-question-3')
  await expect(page.getByLabel('Waktu (detik)', { exact: true })).toBeFocused()
  await page.getByLabel('Waktu (detik)', { exact: true }).fill('120')
  await expect(page.getByRole('button', { name: 'Soal 3: Waktu harus 10–300 detik.', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Tutup properti soal', exact: true }).click()
  await expect(page.getByLabel('Waktu (detik)', { exact: true })).toBeHidden()
})

test('bulk changes only selected questions and preserves prompts, keys and other settings', async ({ page }) => {
  const fixture = await openEditor(page)
  await page.getByText('Atur banyak soal', { exact: true }).click()
  await page.getByLabel('Pilih soal 2 untuk pengaturan massal', { exact: true }).check()
  await page.getByLabel('Pilih soal 3 untuk pengaturan massal', { exact: true }).check()
  await page.getByLabel('Waktu baru untuk soal terpilih').fill('180')
  await page.getByLabel('Topik baru untuk soal terpilih').fill('Persatuan')
  await page.getByRole('button', { name: 'Terapkan ke 2 soal', exact: true }).click()
  await page.screenshot({ path: test.info().outputPath('editor-bulk-settings.png') })
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  const questions = fixture.saved().questions
  expect(questions[0]).toMatchObject({ seconds: 30, topic: 'Sejarah', answer: 1 })
  for (const q of questions.slice(1)) expect(q).toMatchObject({ seconds: 180, topic: 'Persatuan', answer: 1, difficulty: 'easy' })
  expect(questions[1].prompt).toBe('Pertanyaan latihan 2')
  await page.getByRole('button', { name: 'Batalkan pengaturan massal terakhir', exact: true }).click()
  await page.getByRole('dialog', { name: 'Batalkan pengaturan massal terakhir?', exact: true }).getByRole('button', { name: 'Kembalikan draf', exact: true }).click()
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  for (const q of fixture.saved().questions) expect(q).toMatchObject({ seconds: 30, topic: 'Sejarah', answer: 1 })
})

test('projector and both phone previews use live rendering without saving or creating a room', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 })
  const fixture = await openEditor(page)
  const mutations: string[] = []
  page.on('request', request => { if (['POST', 'PUT', 'PATCH'].includes(request.method())) mutations.push(request.url()) })
  await page.getByRole('button', { name: 'Pratinjau soal', exact: true }).click()
  await expect(page.locator('.qb-preview-projector .ts-question')).toBeVisible()
  await expect(page.locator('.qb-live-preview .is-correct')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('editor-preview-projector.png') })
  await page.getByLabel('Lihat sebagai').selectOption('phone')
  await expect(page.getByRole('button', { name: 'Pilih B', exact: true })).toContainText('28 Oktober')
  await page.getByRole('button', { name: 'Pilih B', exact: true }).click()
  await expect(page.getByText('Jawaban B diterima. Menunggu pembahasan…')).toBeVisible()
  await page.locator('.studio-body').evaluate(element => element.scrollTo(0, 0))
  await page.screenshot({ path: test.info().outputPath('editor-preview-phone.png') })
  await page.getByLabel('Lihat sebagai').selectOption('controller')
  await expect(page.getByRole('heading', { name: 'Pilih Jawabanmu', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pilih B', exact: true })).not.toContainText('28 Oktober')
  expect(fixture.writes).toHaveLength(0)
  expect(mutations).toEqual([])
  await page.getByRole('button', { name: 'Kembali edit', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Hari Sumpah Pemuda diperingati setiap tanggal?')
})

test('preview hides answer markers and returns to the same unsaved content; failed save keeps edits', async ({ page }) => {
  const fixture = await openEditor(page)
  await page.getByLabel('Pertanyaan', { exact: true }).fill('Pertanyaan yang belum disimpan')
  await page.getByRole('button', { name: 'Pratinjau soal', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pertanyaan yang belum disimpan', exact: true })).toBeVisible()
  await expect(page.locator('.qb-answer-correct')).toHaveCount(0)
  await expect(page.locator('.qb-answer-key')).toHaveCount(0)
  expect(fixture.writes).toHaveLength(0)
  await page.getByRole('button', { name: 'Kembali edit', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Pertanyaan yang belum disimpan')
  fixture.failSave(true)
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Pertanyaan yang belum disimpan')
  await expect(page.getByText('Perubahan belum disimpan', { exact: true })).toBeVisible()
})

test('500-question navigation renders one editor and enforces the add/duplicate limit', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, 500)
  await expect(page.locator('.qb-mini-question')).toHaveCount(50)
  await page.getByLabel('Cari soal atau topik').fill('latihan 500')
  await page.getByRole('button', { name: 'Edit soal 500: Pertanyaan latihan 500', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Pertanyaan latihan 500')
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Tambah soal manual', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Gandakan soal', exact: true })).toBeDisabled()
})

test('two-choice questions stay valid and deletion selects the neighbouring question without losing it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const fixture = await openEditor(page)
  await page.getByLabel('Pilihan C', { exact: true }).fill('')
  await page.getByLabel('Pilihan D', { exact: true }).fill('')
  await expect(page.locator('.qb-mini-question.is-selected .qb-mini-warning')).toHaveCount(0)
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  expect(fixture.saved().questions[0].options).toEqual(['17 Agustus', '28 Oktober'])
  await expect(page.getByLabel('Pilihan C', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Hapus soal', exact: true }).click()
  await page.getByRole('dialog', { name: 'Hapus soal?', exact: true }).getByRole('button', { name: 'Hapus soal', exact: true }).click()
  await expect(page.getByLabel('Pertanyaan', { exact: true })).toHaveValue('Pertanyaan latihan 2')
  await page.getByRole('button', { name: 'Simpan draf ke akun', exact: true }).click()
  await expect(page.getByText('Draf tersimpan ke akun', { exact: true })).toBeVisible()
  expect(fixture.saved().questions.map(q => q.id)).toEqual(['editor-question-2', 'editor-question-3'])
})

for (const width of [320, 390, 768, 1440]) {
  test(`editor stays usable at ${width}px with reachable save, canvas and properties`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 1000 })
    await openEditor(page)
    await expect(page.getByRole('button', { name: 'Simpan draf ke akun', exact: true })).toBeInViewport()
    await expect(page.getByLabel('Pertanyaan', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width === 1440) {
      await expect(page.getByRole('button', { name: 'Properti soal', exact: true })).toBeHidden()
      expect(await page.locator('.qb-bank-title').evaluate(element => element.getBoundingClientRect().left >= document.querySelector('.qb-brand')!.getBoundingClientRect().right)).toBe(true)
    }
    if (width < 700) await expect(page.getByRole('button', { name: 'Tinjau & terbitkan', exact: true })).toBeHidden()
    if (width <= 1100) {
      await page.getByRole('button', { name: 'Properti soal', exact: true }).click()
      await page.getByLabel('Waktu (detik)', { exact: true }).fill('45')
      await page.getByRole('button', { name: 'Tutup properti soal', exact: true }).click()
      await expect(page.getByText('45 detik', { exact: true })).toBeVisible()
    }
    if (width < 700) {
      await expect(page.getByRole('button', { name: 'Edit soal 2: Pertanyaan latihan 2', exact: true })).toBeInViewport()
      await page.getByLabel('Lompat ke soal').selectOption('editor-question-3')
      await page.getByLabel('Pilihan D', { exact: true }).fill('Jawaban panjang tetap dapat ditulis pada layar ponsel.')
      await page.setViewportSize({ width, height: 460 })
      await page.getByLabel('Pilihan D', { exact: true }).focus()
      await expect(page.getByLabel('Pilihan D', { exact: true })).toBeInViewport({ ratio: 1 })
      await expect.poll(() => page.getByLabel('Pilihan D', { exact: true }).evaluate(element => {
        const field = element.getBoundingClientRect()
        return field.top >= document.querySelector('.qb-commandbar')!.getBoundingClientRect().bottom && field.bottom <= document.querySelector('.qb-question-rail')!.getBoundingClientRect().top
      })).toBe(true)
      await expect(page.getByRole('button', { name: 'Simpan draf ke akun', exact: true })).toBeInViewport()
      await page.setViewportSize({ width, height: 844 })
      await page.getByLabel('Lompat ke soal').selectOption('editor-question-1')
    }
    await page.locator('.studio-body').evaluate(element => element.scrollTo(0, 0))
    await page.screenshot({ path: `test-results/question-bank-editor-${width}.png` })
  })
}

for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 880 }, { width: 1280, height: 600 }, { width: 720, height: 800 }]) {
  test(`viewport editor keeps independent panes and publishing reachable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openEditor(page, 150)
    expect(await page.locator('.studio-bank-editor').evaluate(element => Math.abs(element.getBoundingClientRect().height - innerHeight) < 1)).toBe(true)
    expect(await page.locator('.studio-body').evaluate(element => element.scrollHeight <= element.clientHeight + 1 && element.scrollTop === 0)).toBe(true)
    const panes = ['.qb-question-list', '.qb-stage-scroll', ...(viewport.width > 1100 ? ['.qb-properties fieldset'] : [])]
    for (const pane of panes) {
      expect(await page.locator(pane).evaluate(element => { const bounds = element.getBoundingClientRect(); return bounds.height > 0 && bounds.top >= 0 && bounds.bottom <= innerHeight + 1 })).toBe(true)
    }
    await page.getByLabel('Pilihan D', { exact: true }).scrollIntoViewIfNeeded()
    await expect(page.getByLabel('Pilihan D', { exact: true })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Simpan draf ke akun', exact: true })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'Tinjau & terbitkan', exact: true }).click()
    await expect(page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.')).toBeInViewport({ ratio: 1 })
    await page.getByLabel('Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.').check()
    await expect(page.getByRole('button', { name: 'Terbitkan versi bank', exact: true })).toBeEnabled()
    expect(await page.locator('.studio-body').evaluate(element => element.scrollTop)).toBe(0)
    await page.locator('.qb-stage-scroll').evaluate(element => element.scrollTo(0, 0))
    await page.screenshot({ path: test.info().outputPath(`viewport-${viewport.width}-${viewport.height}.png`) })
  })
}

test('teacher can archive and restore a bank, then permanently delete it from the archive', async ({ page }) => {
  await mockUi(page)
  const bank = { id: 'archive-test-bank', title: 'Bank Soal Latihan', subject: 'Umum', published_version: 1, revision: 1, questions_count: 3 }
  let archived = false
  let deleted = false
  await page.route(API + '/api/v1/utiplay/tournaments/capabilities', route =>
    route.fulfill({ json: { data: { enabled: true } } }))
  await page.route(API + '/api/v1/utiplay/question-banks**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'PATCH' && url.pathname.endsWith('/archive')) {
      archived = request.postDataJSON().archived
      return route.fulfill({ json: { data: { ...bank, archived_at: archived ? '2026-12-10T12:00:00Z' : null } } })
    }
    if (request.method() === 'DELETE') {
      expect(archived).toBe(true)
      deleted = true
      return route.fulfill({ json: { data: null } })
    }
    return route.fulfill({ json: { data: !deleted && (url.searchParams.get('archived') === '1') === archived ? [bank] : [] } })
  })
  await page.goto('/?view=studio&game=question-bank')
  await expect(page.getByRole('heading', { name: bank.title })).toBeVisible({ timeout: 20000 })
  const archive = async () => {
    await page.getByRole('button', { name: 'Arsipkan', exact: true }).click()
    await page.getByRole('dialog', { name: 'Arsipkan?' }).getByRole('button', { name: 'Arsipkan', exact: true }).click()
    await expect(page.getByRole('heading', { name: bank.title })).toHaveCount(0)
    await page.getByRole('button', { name: 'Arsip', exact: true }).click()
    await expect(page.getByRole('heading', { name: bank.title })).toBeVisible()
  }
  await archive()
  await expect(page.getByRole('button', { name: 'Edit bank', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Pulihkan', exact: true }).click()
  await page.getByRole('button', { name: 'Bank aktif', exact: true }).click()
  await expect(page.getByRole('heading', { name: bank.title })).toBeVisible()
  await archive()
  await page.getByRole('button', { name: 'Hapus permanen', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Hapus permanen?' })
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click()
  expect(deleted).toBe(false)
  await page.getByRole('button', { name: 'Hapus permanen', exact: true }).click()
  await dialog.getByRole('button', { name: 'Hapus permanen', exact: true }).click()
  await expect(page.getByText('Belum ada bank soal di arsip.')).toBeVisible()
  expect(deleted).toBe(true)
})
