import { openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'
import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { SAMPLE_MIXED_PACK, QUESTION_LABELS, type ArcadePack, type QuestionType } from '../src/games/arcade/content'

const playUrl = '/?game=arcade&view=play&demo=mixed'
const studioUrl = '/?view=studio&game=arcade'
async function freeze(page: Page) { const now = Date.now(); await page.clock.install({ time: now }); await page.clock.pauseAt(now + 1000) }
async function localPack(page: Page, types: QuestionType[]) {
  await mockUi(page)
  const pack: ArcadePack = { ...SAMPLE_MIXED_PACK, id: 'mixed-fixture', questions: types.map((type) => SAMPLE_MIXED_PACK.questions.find((q) => q.type === type)!) }
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto(`${playUrl}&draft=${pack.id}`)
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toBeVisible()
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
}
async function word(page: Page, target: string) {
  const ends = await page.locator('.ws-board').evaluate((board, word) => {
    const cells = Array.from(board.querySelectorAll<HTMLElement>('[data-ws-cell]'))
    const size = Math.sqrt(cells.length)
    const letters = cells.map((cell) => cell.textContent)
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
      const path = Array.from(word, (_, i) => ({ row: row + dr * i, col: col + dc * i }))
      if (path.every((p, i) => p.row >= 0 && p.col >= 0 && p.row < size && p.col < size && letters[p.row * size + p.col] === word[i])) return [path[0], path.at(-1)!]
    }
    throw new Error('Visible word not found')
  }, target)
  for (const cell of ends) await page.locator(`[data-ws-cell="${cell.row}:${cell.col}"]`).click()
}
// Remember only faces exposed through real flips; never inspect the hidden deck.
async function memory(page: Page) {
  const known = new Map<string, number>()
  const mates: Record<string, string> = { Cat: 'Kucing', Kucing: 'Cat', Dog: 'Anjing', Anjing: 'Dog', Bird: 'Burung', Burung: 'Bird' }
  const group = page.getByRole('group', { name: 'Kartu Memory', exact: true })
  for (let turn = 0; turn < 12 && await group.isVisible(); turn++) {
    const cards = group.getByRole('button')
    const available: number[] = []
    for (let i = 0; i < await cards.count(); i++) if (!await cards.nth(i).isDisabled()) available.push(i)
    const first = available.find((index) => ![...known.values()].includes(index)) ?? available[0]
    await cards.nth(first).press('Enter')
    const label = await cards.nth(first).getAttribute('aria-label')
    const face = label!.split(': ').slice(1).join(': ')
    known.set(face, first)
    const mate = known.get(mates[face])
    const second = mate !== undefined && available.includes(mate) && mate !== first ? mate : available.find((index) => index !== first && ![...known.values()].includes(index)) ?? available.find((index) => index !== first)!
    await cards.nth(second).click()
    if (!await group.isVisible()) break
    const secondLabel = await cards.nth(second).getAttribute('aria-label')
    known.set(secondLabel!.split(': ').slice(1).join(': '), second)
    await page.clock.fastForward(1000)
  }
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
}

test('all supported game types play in a single public practice run', async ({ page }) => {
  test.setTimeout(90_000)
  await mockUi(page, 'guest'); await page.goto(playUrl)
  await page.getByRole('button', { name: 'Isi latihan', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Urutan soal' }).locator('li')).toHaveCount(12)
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await page.screenshot({ path: 'test-results/arcade-mixed-setup.png', fullPage: true })
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  for (const text of ['HUTAN', 'LAUT', 'BUMI']) await word(page, text)
  await page.getByRole('button', { name: 'Lanjut ke soal 2' }).click()
  await expect(page.getByRole('group', { name: 'Kartu Memory' }).getByRole('button')).toHaveCount(6)
  await page.screenshot({ path: 'test-results/arcade-memory-desktop.png', fullPage: true })
  await memory(page)
  await page.getByRole('button', { name: 'Lanjut ke soal 3' }).click()
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Book/ }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 4' }).click()
  await expect(page.locator('.am-quiz-image img')).toBeVisible()
  await page.getByRole('button', { name: 'Buka petunjuk · −50 poin' }).click()
  await expect(page.getByRole('button', { name: 'Petunjuk dipakai · −50 poin' })).toBeDisabled()
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /UtiPlay/ }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 5' }).click()
  for (const text of ['I', 'love', 'learning', 'English']) await page.getByRole('group', { name: 'Bank kata susun kalimat' }).getByRole('button', { name: text, exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 6' }).click()
  for (const [left, right] of [['Cat', 'Kucing'], ['Dog', 'Anjing'], ['Bird', 'Burung']]) { await page.getByRole('group', { name: 'Sisi kiri' }).getByRole('button', { name: left, exact: true }).click(); await page.getByRole('group', { name: 'Sisi kanan' }).getByRole('button', { name: right, exact: true }).click() }
  await page.getByRole('button', { name: 'Lanjut ke soal 7' }).click()
  await page.getByRole('group', { name: 'Bank kata isian' }).getByRole('button', { name: 'go', exact: true }).click()
  await page.getByRole('group', { name: 'Bank kata isian' }).getByRole('button', { name: 'school', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 8' }).click()
  await page.screenshot({ path: 'test-results/arcade-sort-table-desktop.png', fullPage: true })
  for (const [item, category] of [['Kucing', 'Hewan'], ['Anjing', 'Hewan'], ['Apel', 'Buah'], ['Pisang', 'Buah']]) { await page.getByRole('group', { name: 'Bank item' }).getByRole('button', { name: item, exact: true }).click(); await page.getByRole('button', { name: `Taruh di ${category}`, exact: true }).click() }
  await page.getByRole('button', { name: 'Lanjut ke soal 9' }).click()
  await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 10' }).click()
  const clip = page.getByLabel('Audio soal', { exact: true })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  await clip.evaluate(async (node: HTMLAudioElement) => { await node.play() })
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Tiga/ }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 11' }).click()
  await page.screenshot({ path: 'test-results/arcade-ordering-desktop.png', fullPage: true })
  const orderBank = page.getByRole('group', { name: 'Bank item urutan' })
  for (const item of ['Bangun tidur', 'Mandi', 'Sarapan', 'Berangkat sekolah']) await orderBank.getByRole('button', { name: `Tambahkan ${item}`, exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 12' }).click()
  await expect(page.locator('.am-hotspot-canvas img')).toBeVisible()
  await expect.poll(() => page.locator('.am-hotspot-canvas img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: 'test-results/arcade-hotspot-desktop.png', fullPage: true })
  for (const [label, spot] of [['Kepala', 1], ['Badan', 2], ['Cincin', 3]] as const) {
    await page.getByRole('group', { name: 'Bank label diagram' }).getByRole('button', { name: label, exact: true }).click()
    await page.getByRole('button', { name: new RegExp(`^Titik ${spot}\\b`) }).click()
  }
  await page.getByRole('button', { name: 'Lihat hasil putaran' }).click()
  const results = page.getByRole('list', { name: 'Hasil setiap soal' })
  await expect(results.locator('li')).toHaveCount(12)
  for (const question of SAMPLE_MIXED_PACK.questions) await expect(results).toContainText(QUESTION_LABELS[question.type])
  await expect(page.locator('.am-final-score')).not.toHaveText('0POIN LATIHAN')
})

test('scramble, fill and table sorting support correction, drag and pause', async ({ page }) => {
  await localPack(page, ['scramble', 'fill', 'grouping'])
  const bank = page.getByRole('group', { name: 'Bank kata susun kalimat' })
  await bank.getByRole('button', { name: 'English', exact: true }).click()
  await page.getByRole('button', { name: 'Kembalikan kata English', exact: true }).click()
  await bank.getByRole('button', { name: 'I', exact: true }).dragTo(page.getByRole('group', { name: 'Susunan kalimat' }))
  await page.getByRole('button', { name: 'Jeda permainan' }).click()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Kembalikan kata I', exact: true })).toBeVisible()
  for (const text of ['love', 'learning', 'English']) await bank.getByRole('button', { name: text, exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut ke soal 2' }).click()
  const fill = page.getByRole('group', { name: 'Bank kata isian' })
  await fill.getByRole('button', { name: 'go', exact: true }).click()
  await fill.getByRole('button', { name: 'house', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Belum tepat')
  await page.getByRole('button', { name: 'Kosongkan isian 2', exact: true }).click()
  await fill.getByRole('button', { name: 'school', exact: true }).dragTo(page.getByRole('button', { name: 'Isian 2, kosong', exact: true }))
  await page.getByRole('button', { name: 'Lanjut ke soal 3' }).click()
  const items = page.getByRole('group', { name: 'Bank item' })
  await items.getByRole('button', { name: 'Kucing', exact: true }).click()
  await page.getByRole('button', { name: 'Taruh di Buah', exact: true }).click()
  await expect(items.getByRole('button', { name: 'Kucing', exact: true })).toBeVisible()
  await items.getByRole('button', { name: 'Kucing', exact: true }).dragTo(page.getByRole('region', { name: 'Kategori Hewan', exact: true }))
  await expect(page.getByRole('region', { name: 'Kategori Hewan', exact: true })).toContainText('Kucing')
  await page.clock.fastForward(40_000)
  await expect(page.locator('.am-final-score')).toContainText('+25')
})

test('a wrong multiple choice reveals its answer and the image clue survives pause', async ({ page }) => {
  await localPack(page, ['multiple-choice', 'image-quiz'])
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Chair/ }).click()
  await expect(page.getByRole('heading', { name: 'Belum tepat. Terus berjuang!' })).toBeVisible()
  await expect(page.locator('.am-final-score')).toContainText('+0')
  await expect(page.locator('.am-answer-review')).toContainText('Jawaban benar: Book')
  await page.getByRole('button', { name: 'Lanjut ke soal 2' }).click()
  await page.getByRole('button', { name: 'Buka petunjuk · −50 poin' }).click()
  await page.getByRole('button', { name: 'Jeda permainan' }).click()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Petunjuk dipakai · −50 poin' })).toBeDisabled()
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /UtiPlay/ }).click()
  await expect(page.locator('.am-final-score')).toContainText('+350')
})

test('teacher can choose, save and reload all supported kinds and upload an image', async ({ page }) => {
  test.setTimeout(60_000)
  await mockUi(page); await page.goto(studioUrl)
  await page.getByRole('button', { name: 'Mulai dari paket campuran', exact: true }).click()
  await setArcadeFlowMode(page, 'learn')
  await page.getByLabel('Nama paket', { exact: true }).fill('Campuran Bu Guru')
  await openArcadeQuestion(page, 1)
  await expect(page.getByRole('navigation', { name: 'Daftar soal Arcade' }).getByRole('button')).toHaveCount(SAMPLE_MIXED_PACK.questions.length)
  for (const [index, q] of SAMPLE_MIXED_PACK.questions.entries()) { await openArcadeQuestion(page, index + 1); await expect(page.getByLabel(`Jenis permainan soal ${index + 1}`, { exact: true })).toHaveValue(q.type) }
  await openArcadeQuestion(page, 4)
  await page.getByLabel('Unggah gambar soal 4', { exact: true }).setInputFiles({ name: 'Maskot_robot-biru.PNG', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=', 'base64') })
  await expect(page.locator('.am-upload-preview')).toHaveAttribute('src', /^data:image\/png/)
  const imageDescription = page.getByLabel('Deskripsi gambar soal 4', { exact: true })
  await expect(imageDescription).toHaveValue('Maskot robot biru')
  await page.getByRole('button', { name: 'Simpan draf latihan' }).click()
  await page.reload()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Campuran Bu Guru')
  for (const [index, q] of SAMPLE_MIXED_PACK.questions.entries()) { await openArcadeQuestion(page, index + 1); await expect(page.getByLabel(`Jenis permainan soal ${index + 1}`, { exact: true })).toHaveValue(q.type) }
  await openArcadeQuestion(page, 4)
  await expect(page.locator('.am-upload-preview')).toHaveAttribute('src', /^data:image\/png/)
  await expect(imageDescription).toHaveValue('Maskot robot biru')
  await imageDescription.fill('Robot dengan cincin biru')
  await expect(page.locator('.am-upload-preview')).toHaveAttribute('alt', 'Robot dengan cincin biru')
  await openArcadeQuestion(page, 1)
  await page.getByLabel('Jenis permainan soal 1', { exact: true }).selectOption('multiple-choice')
  await page.getByLabel('Pertanyaan soal 1', { exact: true }).fill('Berapa 2 + 2?')
  await page.getByLabel('Pilihan A soal 1', { exact: true }).fill('3')
  await page.getByLabel('Pilihan B soal 1', { exact: true }).fill('4')
  await page.getByLabel('Pilihan C soal 1', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Hapus pilihan D soal 1' }).click()
  await page.getByRole('radio', { name: 'Jadikan pilihan B soal 1 sebagai jawaban benar', exact: true }).check()
  await page.getByRole('button', { name: 'Pratinjau putaran' }).click()
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /^[A-Z]: 4$/ }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
})

test.describe('mobile mixed games', () => {
  test.use({ viewport: { width: 320, height: 844 }, hasTouch: true })
  test('Memory and sort table stay readable and accept touch', async ({ page }) => {
    await localPack(page, ['memory', 'grouping'])
    const card = page.getByRole('group', { name: 'Kartu Memory' }).getByRole('button').nth(0)
    await card.tap()
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    expect(await page.locator('.ws-shell').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await page.screenshot({ path: 'test-results/arcade-memory-mobile.png', fullPage: true, animations: 'disabled' })
    await page.clock.fastForward(45_000)
    await page.getByRole('button', { name: 'Lanjut ke soal 2' }).click()
    await page.getByRole('group', { name: 'Bank item' }).getByRole('button', { name: 'Kucing', exact: true }).tap()
    await page.getByRole('button', { name: 'Taruh di Hewan', exact: true }).tap()
    await expect(page.getByRole('region', { name: 'Kategori Hewan' })).toContainText('Kucing')
    expect(await page.locator('.ws-shell').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await page.screenshot({ path: 'test-results/arcade-sort-table-mobile.png', fullPage: true })
  })
  test('the mixed editor shows all type fields without horizontal overflow', async ({ page }) => {
    await mockUi(page); await page.goto(`${studioUrl}&pack=new-mixed`)
    await setArcadeFlowMode(page, 'learn')
    await openArcadeQuestion(page, 8)
    await expect(page.getByLabel('Nama kategori 1', { exact: true })).toBeVisible()
    expect(await page.locator('.studio-body').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await page.screenshot({ path: 'test-results/arcade-mixed-editor-mobile.png', fullPage: true })
  })
})
