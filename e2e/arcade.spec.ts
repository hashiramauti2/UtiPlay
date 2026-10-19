import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const playUrl = '/?game=arcade&view=play&demo=words'
const studioUrl = '/?view=studio&game=arcade'
async function freezeClock(page: Page) {
  const now = Date.now()
  await page.clock.install({ time: now })
  await page.clock.pauseAt(now + 1000)
}
async function wordEnds(page: Page, word: string) {
  return page.locator('.ws-board').evaluate((board, target) => {
    const cells = Array.from(board.querySelectorAll<HTMLElement>('[data-ws-cell]'))
    const size = Math.sqrt(cells.length)
    const letters = cells.map((cell) => cell.textContent)
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
        const path = Array.from(target, (_, i) => ({ row: row + dr * i, col: col + dc * i }))
        if (path.every((p, i) => p.row >= 0 && p.col >= 0 && p.row < size && p.col < size && letters[p.row * size + p.col] === target[i])) return [path[0], path.at(-1)!]
      }
    }
    throw new Error(`Word missing from visible board: ${target}`)
  }, word)
}
async function findWord(page: Page, word: string, method: 'click' | 'drag' | 'keyboard' | 'touch' = 'click') {
  const [start, end] = await wordEnds(page, word)
  const first = page.locator(`[data-ws-cell="${start.row}:${start.col}"]`)
  const last = page.locator(`[data-ws-cell="${end.row}:${end.col}"]`)
  if (method === 'keyboard') { await first.press('Enter'); await last.press('Enter'); return }
  if (method === 'click') { await first.click(); await last.click(); return }
  await first.scrollIntoViewIfNeeded()
  const a = (await first.boundingBox())!
  const b = (await last.boundingBox())!
  if (method === 'touch') { await page.touchscreen.tap(a.x + a.width / 2, a.y + a.height / 2); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) }
  else { await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 }); await page.mouse.up() }
}

for (const [width, height] of [[390, 844], [1366, 650]]) test(`word selection animates inside stable tiles at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await mockUi(page, 'guest')
  await page.goto(playUrl); await freezeClock(page)
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  const cells = page.locator('.ws-cell')
  const layout = () => cells.evaluateAll((nodes) => nodes.map((node) => { const box = node.getBoundingClientRect(); return [box.x, box.y, box.width, box.height] }))
  const before = await layout()
  const [start, end] = await wordEnds(page, 'HUTAN')
  const first = page.locator(`[data-ws-cell="${start.row}:${start.col}"]`)
  const last = page.locator(`[data-ws-cell="${end.row}:${end.col}"]`)
  const a = (await first.boundingBox())!, b = (await last.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await expect(page.locator('.ws-selected')).toHaveCount(5)
  expect(await last.locator('.ap-letter').evaluate((letter) => getComputedStyle(letter).animationName)).toContain('ap-letter-pick')
  expect(await last.locator('.ap-letter').evaluate((letter) => letter.getAnimations().some((animation) => animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity))).toBe(true)
  expect(await layout()).toEqual(before)
  await page.screenshot({ path: `test-results/arcade-selection-${width}.png` })
  await page.mouse.up()
  await expect(page.locator('.ws-found')).toHaveCount(5)
  await expect(page.locator('.ws-selected')).toHaveCount(0)
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await findWord(page, 'HUTAN')
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await first.press('Enter')
  expect(await first.locator('.ap-letter').evaluate((letter) => getComputedStyle(letter).animationName)).toBe('none')
  await first.press('Escape')
  await expect(page.locator('.ws-selected')).toHaveCount(0)
})

test('guest plays three boards, earns one bonus per word, keeps partial credit and replays', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/')
  await page.getByRole('link', { name: 'Mainkan Arcade', exact: true }).click()
  await page.getByText('Coba dulu (Pemanasan)', { exact: true }).click()
  await page.getByRole('button', { name: 'Jelajah Kata · 3 papan' }).click()
  await expect(page.getByRole('list', { name: 'Urutan soal' }).locator('li')).toHaveCount(3)
  await freezeClock(page)
  await page.screenshot({ path: 'test-results/arcade-setup-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await findWord(page, 'HUTAN', 'drag')
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await findWord(page, 'HUTAN')
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await findWord(page, 'LAUT', 'keyboard')
  await findWord(page, 'BUMI')
  await expect(page.getByRole('heading', { name: 'Papan ditaklukkan!' })).toBeFocused()
  await expect(page.locator('.am-final-score')).toContainText('+700')
  await page.getByRole('button', { name: 'Lanjut ke soal 2' }).click()
  await expect(page.locator('.ws-timer')).toHaveText('00:30')
  await findWord(page, 'CAT')
  await page.clock.fastForward(40_000)
  await expect(page.getByRole('heading', { name: 'Waktu habis. Tetap dapat poin!' })).toBeVisible()
  await expect(page.locator('.am-final-score')).toContainText('+25')
  await page.getByRole('button', { name: 'Lanjut ke soal 3' }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(0)
  await page.clock.fastForward(30_000)
  await page.getByRole('button', { name: 'Lihat hasil putaran' }).click()
  await expect(page.getByRole('heading', { name: 'Perjuanganmu bernilai!' })).toBeVisible()
  await expect(page.locator('.am-final-score')).toContainText('725')
  await expect(page.getByRole('list', { name: 'Hasil setiap soal' }).locator('li')).toHaveCount(3)
  await expect(page.getByText('Skor latihan untuk putaran ini.', { exact: false })).toContainText('tidak disimpan ke akun')
  await page.getByRole('button', { name: 'Main lagi', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await expect(page.locator('.ws-timer')).toHaveText('00:30')
  await expect(page.locator('.ap-score')).toContainText('0')
})

test('practice pause hides the board, freezes time and cancelled exit retains progress', async ({ page }) => {
  await mockUi(page, 'guest'); await page.goto(playUrl)
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toBeVisible()
  await freezeClock(page)
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await findWord(page, 'HUTAN')
  await page.getByRole('button', { name: 'Jeda permainan' }).click()
  await expect(page.locator('.ws-board')).toBeHidden()
  await expect(page.getByRole('list', { name: 'Daftar kata', includeHidden: true })).toBeHidden()
  await page.clock.fastForward(60_000)
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
  await page.getByRole('button', { name: 'Koleksi game', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Keluar dari latihan?')
  await dialog.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})

test('teacher edits, reorders, duplicates, saves and previews a local multi-board pack', async ({ page }) => {
  const requests = await mockUi(page)
  await page.goto(studioUrl)
  await page.getByRole('button', { name: 'Buat paket Arcade' }).click()
  await page.getByLabel('Nama paket', { exact: true }).fill('Vocabulary Sprint')
  await page.getByLabel('Daftar kata soal 1', { exact: true }).fill('APPLE, PEAR, GRAPE')
  await page.getByRole('button', { name: 'Turunkan soal 1', exact: true }).click()
  await expect(page.getByLabel('Daftar kata soal 2', { exact: true })).toHaveValue('APPLE, PEAR, GRAPE')
  await page.getByRole('button', { name: 'Gandakan soal 2', exact: true }).click()
  await page.getByRole('button', { name: 'Hapus soal 4', exact: true }).click()
  await page.getByRole('button', { name: 'Tambah soal Cari Kata' }).click()
  await page.getByRole('button', { name: 'Simpan draf latihan' }).click()
  await expect(page).toHaveURL(/pack=[a-z0-9-]+/)
  await page.reload()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Vocabulary Sprint')
  await expect(page.locator('.am-editor-question')).toHaveCount(4)
  await expect(page.getByLabel('Daftar kata soal 2', { exact: true })).toHaveValue('APPLE\nPEAR\nGRAPE')
  await page.screenshot({ path: 'test-results/arcade-studio-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Pratinjau putaran' }).click()
  await expect(page.getByRole('heading', { name: 'Vocabulary Sprint', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await expect(page.getByRole('list', { name: 'Daftar kata' })).toContainText('CAT')
  expect(requests.some((request) => /POST.*arcade/.test(request))).toBe(false)
})

test('unsaved local drafts are guarded and invalid words remain editable', async ({ page }) => {
  await mockUi(page); await page.goto(`${studioUrl}&pack=new`)
  await page.getByLabel('Daftar kata soal 1', { exact: true }).fill('BUMI, BUMI, LAUT')
  await page.getByRole('button', { name: 'Pratinjau putaran' }).click()
  await expect(page.getByRole('alert')).toContainText('kata yang sama')
  await page.getByRole('button', { name: 'Daftar paket', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Perubahan belum disimpan')
  await page.getByRole('button', { name: 'Tetap mengedit' }).click()
  await expect(page.getByLabel('Daftar kata soal 1', { exact: true })).toHaveValue('BUMI, BUMI, LAUT')
})

test('failed storage retains the editor and still allows a practice preview', async ({ page }) => {
  await mockUi(page)
  await page.addInitScript(() => { const save = Storage.prototype.setItem; Storage.prototype.setItem = function (key: string, value: string) { if (key.startsWith('utiplay.arcade.drafts')) throw new DOMException('Full', 'QuotaExceededError'); save.call(this, key, value) } })
  await page.goto(`${studioUrl}&pack=new`)
  await page.getByLabel('Nama paket', { exact: true }).fill('Draf tetap aman')
  await page.getByRole('button', { name: 'Simpan draf latihan' }).click()
  await expect(page.getByRole('alert')).toContainText('Browser belum dapat menyimpan')
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Draf tetap aman')
  await page.getByRole('button', { name: 'Pratinjau putaran' }).click()
  await expect(page.getByRole('heading', { name: 'Draf tetap aman' })).toBeVisible()
})

test('missing local draft does not fall back to a sample and guests cannot author or load drafts', async ({ page }) => {
  await mockUi(page)
  await page.goto(`${playUrl}&draft=missing`)
  await expect(page.getByRole('alert')).toContainText('Draf tidak ditemukan')
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toHaveCount(0)
  await mockUi(page, 'guest')
  await page.goto(`${playUrl}&draft=missing`)
  await expect(page.getByRole('link', { name: 'Masuk ke UtiPlay', exact: true })).toBeVisible()
  await page.goto(studioUrl)
  await expect(page.getByRole('button', { name: 'Buat paket Arcade' })).toHaveCount(0)
})

test('tab visibility pauses practice without losing the found word', async ({ page }) => {
  await mockUi(page, 'guest'); await page.goto(playUrl)
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toBeVisible()
  await freezeClock(page)
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await findWord(page, 'HUTAN')
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('heading', { name: 'Tarik napas sebentar.' })).toBeVisible()
  await page.clock.fastForward(90_000)
  await expect(page.locator('.ws-timer')).toHaveText('00:40')
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})

test('a member cannot open local drafts or the authoring page', async ({ page }) => {
  await mockUi(page)
  await page.route('**/api/v1/auth/session', (route) => route.fulfill({ json: { data: { id: 'member', name: 'Member', status: 'active', email: null, capabilities: { studio: false }, memberships: [], identities: [] } } }))
  await page.goto(`${playUrl}&draft=missing`)
  await expect(page.getByRole('alert')).toContainText('akses Studio')
  await expect(page.getByRole('button', { name: 'Mulai putaran' })).toHaveCount(0)
  await page.goto(studioUrl)
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Buat paket Arcade' })).toHaveCount(0)
})

for (const width of [320, 390]) test(`Arcade editor remains usable at ${width}px`, async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width, height: 844 }); await page.goto(`${studioUrl}&pack=new`)
  await expect(page.getByLabel('Daftar kata soal 1', { exact: true })).toBeVisible()
  expect(await page.locator('.studio-body').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await page.getByLabel('Nama paket', { exact: true }).fill('Latihan ponsel')
  await page.getByRole('button', { name: 'Simpan draf latihan' }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Latihan ponsel')
  await page.screenshot({ path: `test-results/arcade-editor-${width}.png`, fullPage: true })
})

test.describe('mobile Arcade', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('touch finds a word and the board fits the viewport', async ({ page }) => {
    await mockUi(page, 'guest'); await page.goto(playUrl)
    await expect(page.getByRole('button', { name: 'Mulai putaran' })).toBeVisible()
    await freezeClock(page)
    await page.getByRole('button', { name: 'Mulai putaran' }).click()
    await expect(page.locator('.ws-board')).toBeInViewport({ ratio: 1 })
    await findWord(page, 'HUTAN', 'touch')
    await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
    expect(await page.locator('.ws-shell').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await page.screenshot({ path: 'test-results/arcade-playing-mobile.png', fullPage: true })
  })
})
