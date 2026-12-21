import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const route = '/?game=cari-kata&view=play'

async function probeAudio(page: Page) {
  await page.addInitScript(() => {
    const probe = { contexts: [] as AudioContext[], voices: new Set<OscillatorNode>(), started: 0 }
    const NativeAudio = window.AudioContext
    window.AudioContext = class extends NativeAudio {
      constructor() { super(); probe.contexts.push(this) }
      createOscillator() {
        const oscillator = super.createOscillator()
        const start = oscillator.start.bind(oscillator)
        const disconnect = oscillator.disconnect.bind(oscillator)
        oscillator.start = (at?: number) => { probe.voices.add(oscillator); probe.started++; start(at) }
        oscillator.disconnect = () => { probe.voices.delete(oscillator); disconnect() }
        return oscillator
      }
    }
    Object.assign(window, { __wordSearchAudio: probe })
  })
  await page.reload()
}

async function audioState(page: Page) {
  return page.evaluate(() => {
    const probe = (window as unknown as { __wordSearchAudio: { contexts: AudioContext[]; voices: Set<OscillatorNode>; started: number } }).__wordSearchAudio
    return { contexts: probe.contexts.length, active: probe.voices.size, started: probe.started, running: probe.contexts.some((context) => context.state === 'running') }
  })
}

async function startCustom(page: Page, words = 'PLANET, BUMI, BULAN') {
  await page.getByRole('radio', { name: /Kata Pilihanku/ }).check()
  await page.getByLabel('Kata yang akan dicari').fill(words)
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.getByRole('group', { name: 'Papan huruf 8 kali 8' })).toBeVisible()
}

// Solve only from rendered letters and the visible word list, without engine state.
async function wordEnds(page: Page, word: string) {
  return page.locator('.ws-board').evaluate((board, target) => {
    const cells = Array.from(board.querySelectorAll<HTMLButtonElement>('[data-ws-cell]'))
    const size = Math.sqrt(cells.length)
    const grid = cells.map((cell) => cell.textContent!)
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
        const path = Array.from(target, (_, i) => ({ row: row + dr * i, col: col + dc * i }))
        if (path.every((cell, i) => cell.row >= 0 && cell.col >= 0 && cell.row < size && cell.col < size && grid[cell.row * size + cell.col] === target[i])) return [path[0], path[path.length - 1]]
      }
    }
    throw new Error(`Visible board does not contain ${target}`)
  }, word)
}

async function selectWord(page: Page, word: string, drag = false, touch = false) {
  const [start, end] = await wordEnds(page, word)
  const first = page.locator(`[data-ws-cell="${start.row}:${start.col}"]`)
  const last = page.locator(`[data-ws-cell="${end.row}:${end.col}"]`)
  if (drag || touch) {
    await first.scrollIntoViewIfNeeded()
    const a = (await first.boundingBox())!
    const b = (await last.boundingBox())!
    if (touch) { await page.touchscreen.tap(a.x + a.width / 2, a.y + a.height / 2); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) }
    else { await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await page.mouse.up() }
  } else { await first.click(); await last.click() }
}

test.beforeEach(async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto(route)
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
})

test('landing groups Cari Kata inside Arcade and preserves the standalone launch', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Mainkan Cari Kata', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Mainkan Arcade', exact: true }).click()
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  await page.getByRole('link', { name: 'Buka Cari Kata mandiri', exact: true }).click()
  await expect(page).toHaveURL(/game=cari-kata/)
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
})

test('mouse drag and two clicks complete a board, freeze time, and replay a new board', async ({ page }) => {
  await startCustom(page)
  const original = await page.locator('.ws-cell').allTextContents()
  await expect(page.locator('.ws-board')).toBeInViewport({ ratio: 1 })
  await selectWord(page, 'PLANET', true)
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
  await selectWord(page, 'PLANET')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
  await selectWord(page, 'BUMI')
  await selectWord(page, 'BULAN')
  await expect(page.getByRole('heading', { name: 'Jeli sekali!' })).toBeFocused()
  await expect(page.getByText('Semua 3 kata berhasil kamu temukan.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jeda permainan', includeHidden: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Main lagi · papan baru' }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(0)
  expect(await page.locator('.ws-cell').allTextContents()).not.toEqual(original)
})

test('invalid and duplicate custom words show errors and valid preferences survive reload', async ({ page }) => {
  await page.getByRole('radio', { name: /Kata Pilihanku/ }).check()
  const words = page.getByLabel('Kata yang akan dicari')
  await words.fill('BUMI, BUMI, BULAN')
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.getByRole('alert')).toContainText('Ada kata yang sama')
  await words.fill('BUMI, PLANET123, BULAN')
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.getByRole('alert')).toContainText('Gunakan huruf A–Z')
  await words.fill('BUMI, PLANET, BULAN')
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await page.reload()
  await expect(words).toHaveValue('BUMI, PLANET, BULAN')
  await expect(page.getByRole('radio', { name: /Kata Pilihanku/ })).toBeChecked()
})

test('pause hides letters and words, freezes the timer, and resumes without losing progress', async ({ page }) => {
  await page.clock.install()
  await startCustom(page)
  await selectWord(page, 'BUMI')
  await page.clock.fastForward(3000)
  await page.getByRole('button', { name: 'Jeda permainan' }).click()
  const pausedTime = await page.locator('.ws-timer').textContent()
  await expect(page.getByRole('group', { name: 'Papan huruf 8 kali 8' })).toHaveCount(0)
  await expect(page.getByRole('list', { name: 'Daftar kata' })).toHaveCount(0)
  await page.clock.fastForward(10000)
  expect(await page.locator('.ws-timer').textContent()).toBe(pausedTime)
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
  await page.clock.fastForward(2000)
  expect(await page.locator('.ws-timer').textContent()).not.toBe(pausedTime)
})

test('hints mark only the start cell and cancelled reset preserves the round', async ({ page }) => {
  await startCustom(page)
  await page.getByRole('button', { name: 'Beri aku petunjuk' }).click()
  await expect(page.locator('.ws-hinted')).toHaveCount(1)
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ganti permainan' }).click()
  const dialog = page.getByRole('dialog', { name: 'Akhiri permainan ini?' })
  await dialog.getByRole('button', { name: 'Lanjut bermain' }).click()
  await expect(page.locator('.ws-hinted')).toHaveCount(1)
  for (const word of ['PLANET', 'BUMI', 'BULAN']) await selectWord(page, word)
  await expect(page.locator('.ws-result dl')).toContainText('Petunjuk dipakai1')
})

test('browser Back protects an active board and returns to setup after confirmation', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Mainkan Arcade', exact: true }).click()
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  await page.getByRole('link', { name: 'Buka Cari Kata mandiri', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
  await startCustom(page)
  const board = page.getByRole('group', { name: 'Papan huruf 8 kali 8' })
  await page.goBack()
  const dialog = page.getByRole('dialog', { name: 'Akhiri permainan ini?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Lanjut bermain' }).click()
  await expect(board).toBeVisible()
  await expect(page).toHaveURL(route)
  await page.goBack()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Akhiri permainan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
  await expect(board).toHaveCount(0)
})

test('hiding the tab pauses the round until the player explicitly resumes', async ({ page }) => {
  await page.clock.install()
  await startCustom(page)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('heading', { name: 'Istirahat sebentar?' })).toBeVisible()
  const pausedTime = await page.locator('.ws-timer').textContent()
  await page.clock.fastForward(5000)
  expect(await page.locator('.ws-timer').textContent()).toBe(pausedTime)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('heading', { name: 'Istirahat sebentar?' })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await selectWord(page, 'BUMI')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})

test('keyboard arrows and Enter select a word and Escape cancels selection', async ({ page }) => {
  await startCustom(page)
  const [start, end] = await wordEnds(page, 'PLANET')
  const first = page.locator(`[data-ws-cell="${start.row}:${start.col}"]`)
  await first.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.locator('.ws-selected')).toHaveCount(0)
  await page.keyboard.press('Enter')
  for (let i = 0; i < Math.abs(end.row - start.row); i++) await page.keyboard.press(end.row > start.row ? 'ArrowDown' : 'ArrowUp')
  for (let i = 0; i < Math.abs(end.col - start.col); i++) await page.keyboard.press(end.col > start.col ? 'ArrowRight' : 'ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})

test('game remains playable when account API and browser storage are unavailable', async ({ page }) => {
  await page.route(`${API}/api/v1/auth/session`, (request) => request.abort('connectionrefused'))
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('Storage disabled') } })
  await page.reload()
  await startCustom(page)
  await expect(page.getByText('Pengaturan tidak tersimpan di browser ini. Permainan tetap bisa dimainkan.')).toBeVisible()
  await selectWord(page, 'BUMI')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})

for (const width of [320, 390]) {
  test.describe(`touch at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true })
    test('touch endpoints work and the largest board fits without horizontal scrolling', async ({ page }) => {
      await page.screenshot({ path: `test-results/word-search-setup-${width}.png`, fullPage: true })
      await startCustom(page)
      await selectWord(page, 'PLANET', false, true)
      await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
      const [start, end] = await wordEnds(page, 'BUMI')
      const first = page.locator(`[data-ws-cell="${start.row}:${start.col}"]`)
      await first.scrollIntoViewIfNeeded()
      const a = (await first.boundingBox())!
      const b = (await page.locator(`[data-ws-cell="${end.row}:${end.col}"]`).boundingBox())!
      const session = await page.context().newCDPSession(page)
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a.x + a.width / 2, y: a.y + a.height / 2 }] })
      for (let step = 1; step <= 10; step++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + a.width / 2 + (b.x - a.x) * step / 10, y: a.y + a.height / 2 + (b.y - a.y) * step / 10 }] })
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await session.detach()
      await expect(page.locator('.ws-word-list .is-found')).toHaveCount(2)
      await page.getByRole('button', { name: 'Ganti permainan' }).click()
      await page.getByRole('dialog', { name: 'Akhiri permainan ini?' }).getByRole('button', { name: 'Akhiri permainan', exact: true }).click()
      await page.getByRole('radio', { name: /Menantang/ }).check()
      await page.getByRole('button', { name: 'Mulai mencari' }).click()
      await expect(page.locator('.ws-cell')).toHaveCount(144)
      expect(await page.locator('.ws-shell').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await page.screenshot({ path: `test-results/word-search-board-${width}.png`, fullPage: true })
    })
  })
}

test('desktop setup and game retain shared branding and readable board geometry', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/word-search-setup-desktop.png', fullPage: true })
  await page.getByRole('radio', { name: /Seru/ }).check()
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.locator('.ws-cell')).toHaveCount(100)
  await expect(page.getByRole('list', { name: 'Daftar kata' }).locator('[role=listitem]')).toHaveCount(8)
  await page.screenshot({ path: 'test-results/word-search-board-desktop.png', fullPage: true })
})

test('music waits for start, mutes immediately, and remembers the preference after reload', async ({ page }) => {
  await probeAudio(page)
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
  expect((await audioState(page)).contexts).toBe(0)
  await startCustom(page)
  await expect.poll(async () => (await audioState(page)).active).toBeGreaterThan(0)
  expect((await audioState(page)).running).toBe(true)
  await page.getByRole('button', { name: 'Matikan musik dan efek suara' }).click()
  await expect.poll(async () => (await audioState(page)).active).toBe(0)
  const mutedStarted = (await audioState(page)).started
  await selectWord(page, 'BUMI')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
  expect((await audioState(page)).started).toBe(mutedStarted)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Aktifkan musik dan efek suara' })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.locator('.ws-cell')).toHaveCount(64)
  expect((await audioState(page)).contexts).toBe(0)
  await page.getByRole('button', { name: 'Aktifkan musik dan efek suara' }).click()
  await expect.poll(async () => (await audioState(page)).active).toBeGreaterThan(0)
  expect((await audioState(page)).contexts).toBe(1)
})

test('music pauses with the round and stays stopped while the tab is hidden', async ({ page }) => {
  await probeAudio(page)
  await startCustom(page)
  await expect.poll(async () => (await audioState(page)).active).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Jeda permainan' }).click()
  await expect.poll(async () => (await audioState(page)).active).toBe(0)
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect.poll(async () => (await audioState(page)).active).toBeGreaterThan(0)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('heading', { name: 'Istirahat sebentar?' })).toBeVisible()
  expect((await audioState(page)).active).toBe(0)
  expect((await audioState(page)).contexts).toBe(1)
})

test('victory has a short cue, replay reuses the context, and returning to setup stops music', async ({ page }) => {
  await probeAudio(page)
  await startCustom(page)
  for (const word of ['PLANET', 'BUMI', 'BULAN']) await selectWord(page, word)
  await expect(page.getByRole('heading', { name: 'Jeli sekali!' })).toBeVisible()
  await expect.poll(async () => (await audioState(page)).active).toBe(0)
  const finishedNotes = (await audioState(page)).started
  await page.getByRole('button', { name: 'Main lagi · papan baru' }).click()
  await expect.poll(async () => (await audioState(page)).started).toBeGreaterThan(finishedNotes)
  expect((await audioState(page)).contexts).toBe(1)
  await page.getByRole('button', { name: 'Ganti permainan' }).click()
  const dialog = page.getByRole('dialog', { name: 'Akhiri permainan ini?' })
  await expect.poll(async () => (await audioState(page)).active).toBe(0)
  await dialog.getByRole('button', { name: 'Akhiri permainan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pilih petualanganmu' })).toBeVisible()
  expect((await audioState(page)).active).toBe(0)
})

test('missing Web Audio shows an unavailable sound control while the game still works', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'AudioContext', { value: undefined }); Object.defineProperty(window, 'webkitAudioContext', { value: undefined }) })
  await page.reload()
  await startCustom(page)
  await expect(page.getByRole('button', { name: 'Suara tidak tersedia' })).toBeDisabled()
  await selectWord(page, 'BUMI')
  await expect(page.locator('.ws-word-list .is-found')).toHaveCount(1)
})
