import { addArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'
import { SAMPLE_MIXED_PACK } from '../src/games/arcade/engine'
import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import type { ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'
import { expectArcadeViewport } from './fixtures/viewport'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const lobby = '/?game=arcade&view=play'
const catalogPack = { id: 'science-pack', title: 'Planet Kita', description: 'Kejar waktu dan kenali planet.', subject: 'IPA', version: 1, questions_count: 3, types: ['memory', 'multiple-choice'], ruleset: 'arcade.competitive.v1' }
async function mockLobby(page: Page, mode: 'guest' | 'teacher' = 'guest') {
  await mockUi(page, mode)
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/leaderboard')) {
      await route.fulfill({ json: { data: { version: 1, ruleset: 'arcade.competitive.v1', entries: [{ rank: 1, name: 'Nama Pemain Sangat Panjang yang Harus Tetap Terbaca Seluruhnya', score: 4230, is_me: false }, { rank: 2, name: 'Pemain Berikutnya', score: 4100, is_me: false }], me: null } } }); return
    }
    if (url.pathname.endsWith('/catalog')) { await route.fulfill({ json: { data: [catalogPack], meta: { page: 1, last_page: 1, total: 1, subjects: ['IPA'] } } }); return }
    await route.fulfill({ json: { data: catalogPack } })
  })
}
// A learn pack gates the first question behind the readiness dialog and its 3–2–1 countdown.
async function confirmLearnStart(page: Page) {
  await page.getByRole('button', { name: 'Yes, aku siap!', exact: true }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()
}
test('lobby exposes published challenges and their leaderboard before login', async ({ page }) => {
  await mockLobby(page)
  await page.goto(lobby)
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Planet Kita' })).toBeVisible()
  await page.screenshot({ path: 'test-results/arcade-lobby-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Lihat leaderboard Planet Kita', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Peringkat pemain' }).locator('li')).toHaveCount(2)
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await expect(page.getByRole('link', { name: 'Masuk & mainkan' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai tantangan', exact: true })).toHaveCount(0)
  await expect(page).toHaveURL(/pack=science-pack/)
})
test('legacy lobby music plays after a gesture, changes for play, mutes and stops on exit', async ({ page }) => {
  await mockLobby(page)
  await page.addInitScript(() => {
    const NativeAudio = window.Audio
    const tracks: HTMLAudioElement[] = []
    Object.assign(window, { arcadeAudioProbe: tracks })
    window.Audio = class extends NativeAudio { constructor(src?: string) { super(src); tracks.push(this) } }
  })
  await page.goto(lobby)
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.length)).toBe(0)
  await page.getByRole('button', { name: 'IPA', exact: true }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.some((track) => track.src.endsWith('bgm-lobby.mp3') && !track.paused && track.currentTime > 0))).toBe(true)
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  await page.getByRole('button', { name: 'Soal campuran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.some((track) => track.src.endsWith('bgm-play.mp3') && !track.paused))).toBe(true)
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.filter((track) => track.loop && !track.paused).length)).toBe(1)
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await page.getByRole('button', { name: 'Suara aktif', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Suara mati' })).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.every((track) => track.paused))).toBe(true)
  await page.getByRole('button', { name: 'Suara mati' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { arcadeAudioProbe: HTMLAudioElement[] }).arcadeAudioProbe.filter((track) => track.loop && !track.paused).length)).toBe(0)
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Suara aktif', exact: true })).toBeVisible()
})
test('unavailable catalog leaves practice reachable and missing shared content is explicit', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto(lobby + '&pack=missing')
  await expect(page.getByRole('heading', { name: 'Masuk untuk membuka tautan' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('link', { name: 'Masuk dengan NISN kamu' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai tantangan', exact: true })).toHaveCount(0)
  // Latihan tetap bisa dibuka dari lobby umum tanpa tautan paket yang hilang.
  await page.goto(lobby)
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  await page.getByRole('button', { name: 'Pilih jenis soal', exact: true }).click()
  await page.getByRole('button', { name: 'Jelajah Kata · 3 papan' }).click()
  await page.getByRole('button', { name: 'Isi latihan', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Urutan soal' }).locator('li')).toHaveCount(3)
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
})
test('mobile lobby and full leaderboard names fit 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await mockLobby(page)
  await page.goto(lobby)
  await page.getByRole('button', { name: 'Lihat leaderboard Planet Kita', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Peringkat pemain' }).getByText('Nama Pemain Sangat Panjang yang Harus Tetap Terbaca Seluruhnya', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/arcade-leaderboard-mobile.png', fullPage: true })
})

test.describe('Arcade with real local API and isolated test accounts', () => {
  test.skip(!process.env.ARCADE_API_FIXTURE, 'Requires isolated backend browser fixture.')
  async function connect(page: Page, role: 'teacher' | 'first' | 'second') {
    const fixture = JSON.parse(readFileSync(process.env.ARCADE_API_FIXTURE!, 'utf8')) as { tokens: Record<string, string>; pack_id: string }
    await page.route(API + '/**', async (route) => {
      await route.continue({ url: route.request().url().replace(API, 'http://127.0.0.1:8011'), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture.tokens[role] } })
    })
    return fixture
  }
  test('teacher saves and publishes; two players independently record results and see shared ranks', async ({ page, browser }) => {
    test.setTimeout(120_000)
    await connect(page, 'teacher')
    await page.goto('/?view=studio&game=arcade&pack=new')
    await setArcadeFlowMode(page, 'learn')
    await page.getByRole('textbox', { name: 'Nama paket', exact: true }).fill('Tantangan HTTP Nyata')
    await addArcadeQuestion(page, SAMPLE_MIXED_PACK.questions.find(question => question.type === 'multiple-choice')!)
    await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
    await expect(page.getByLabel('Akses tantangan')).toBeVisible()
    await page.getByLabel('Akses tantangan').selectOption('public')
    await page.getByLabel('Mata pelajaran', { exact: true }).fill('Bahasa Inggris')
    await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Paket tersimpan di akun.' })).toBeVisible()
    await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
    await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
    await expect(page.getByLabel('Tautan tantangan')).toBeVisible()
    const url = await page.getByLabel('Tautan tantangan').inputValue()
    await page.getByRole('link', { name: 'Buka tantangan & leaderboard', exact: true }).click()
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Leaderboard', exact: true })).toBeVisible()
    await page.screenshot({ path: 'test-results/arcade-published-desktop.png', fullPage: true })
    for (const [role, answer] of [['first', 'Book'], ['second', 'Chair']] as const) {
      const context = await browser.newContext()
      const player = await context.newPage()
      await connect(player, role)
      await player.goto(url)
      await player.getByRole('button', { name: 'Mainkan', exact: true }).click()
      await confirmLearnStart(player)
      await expect(player.getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible()
      const activeUrl = player.url()
      await player.reload()
      await expect(player.getByRole('group', { name: 'Pilihan jawaban' })).toBeVisible()
      await expect(player).toHaveURL(activeUrl)
      await expect(player.getByRole('button', { name: 'Jeda permainan' })).toHaveCount(0)
      await player.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: new RegExp(answer) }).click()
      await player.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
      await expect(player.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
      await player.getByRole('button', { name: 'Leaderboard', exact: true }).click()
      await expect(player.getByRole('list', { name: 'Peringkat pemain' }).getByText(role === 'first' ? 'Pemain Arcade Satu' : 'Pemain Arcade Dua', { exact: false })).toBeVisible()
      if (role === 'second') {
        await expect(player.getByRole('list', { name: 'Peringkat pemain' }).locator('li')).toHaveCount(2)
        await expect(player.locator('.am-result-metrics')).toContainText('#2')
        await expect(player.locator('.am-result-metrics')).toContainText('Rekor 0 poin')
        await player.screenshot({ path: 'test-results/arcade-real-results.png', fullPage: true })
      }
      await context.close()
    }
  })
  test('a real server deadline closes open details and keeps the final action reachable', async ({ page, browser }) => {
    test.setTimeout(60_000)
    await connect(page, 'teacher')
    await page.goto('/?view=studio&game=arcade&pack=new')
    await setArcadeFlowMode(page, 'learn')
    await page.getByRole('textbox', { name: 'Nama paket', exact: true }).fill('Batas Waktu Panel Detail')
    await addArcadeQuestion(page, SAMPLE_MIXED_PACK.questions.find(question => question.type === 'multiple-choice')!)
    await page.getByLabel('Waktu awal soal 1 (detik)', { exact: true }).fill('10')
    await page.getByLabel('Pertanyaan soal 1', { exact: true }).fill('Baca pertanyaan ini sambil waktu server terus berjalan. '.repeat(5))
    await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
    await expect(page.getByLabel('Akses tantangan')).toBeVisible()
    await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
    await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
    const url = await page.getByLabel('Tautan tantangan').inputValue()
    const context = await browser.newContext({ viewport: { width: 320, height: 568 } })
    try {
      const player = await context.newPage()
      await connect(player, 'first')
      await player.goto(url)
      await player.getByRole('button', { name: 'Mainkan', exact: true }).click()
      await confirmLearnStart(player)
      await player.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
      await expect(player.getByRole('dialog')).toContainText('Waktu tetap berjalan')
      await expect(player.getByRole('heading', { name: 'Waktu habis. Terus berjuang!' })).toBeVisible({ timeout: 20_000 })
      await expect(player.getByRole('dialog')).toHaveCount(0)
      await expect(player.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true })).toBeInViewport({ ratio: 1 })
      await expectArcadeViewport(player)
      await player.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
      await expect(player.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
    } finally { await context.close() }
  })
  test('a lost command response can be retried without duplicating the result', async ({ page }) => {
    const fixture = await connect(page, 'first')
    await page.goto(lobby + '&pack=' + fixture.pack_id)
    await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
    let lost = false
    const ids: string[] = []
    await page.route(API + '/api/v1/utiplay/arcade/runs/*/commands', async (route) => {
      const data = route.request().postDataJSON() as { action: string; command_id: string }
      if (data.action === 'challenge') {
        ids.push(data.command_id)
        const response = await route.fetch({ url: route.request().url().replace(API, 'http://127.0.0.1:8011'), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture.tokens.first } })
        if (!lost) { lost = true; await route.abort('connectionfailed') }
        else await route.fulfill({ response })
      } else await route.fallback()
    })
    await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Bumi/ }).click()
    await expect(page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true })).toBeEnabled()
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(1)
    await page.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await expect(page.getByRole('list', { name: 'Peringkat pemain' }).locator('li')).toHaveCount(1)
  })
  test('all competitive renderers work with server presentations and persist one final record', async ({ page, browser }) => {
    test.setTimeout(180_000)
    await connect(page, 'teacher')
    await page.goto('/?view=studio&game=arcade&pack=new-mixed')
    await setArcadeFlowMode(page, 'learn')
    await page.getByRole('textbox', { name: 'Nama paket', exact: true }).fill('Campuran HTTP Semua Tipe')
    await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
    await expect(page.getByLabel('Akses tantangan')).toBeVisible()
    await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
    await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
    const url = await page.getByLabel('Tautan tantangan').inputValue()
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const player = await context.newPage()
    await connect(player, 'first')
    let snapshot: ArcadeSnapshot | null = null
    const cards = new Map<number, string>()
    player.on('response', async (response) => {
      if (!new URL(response.url()).pathname.match(/\/arcade\/runs\/[^/]+(?:\/commands)?$/)) return
      const payload = await response.json().catch(() => null) as { data?: ArcadeSnapshot } | null
      if (!payload?.data) return
      snapshot = payload.data
      if (snapshot.question.type === 'memory') snapshot.deck.forEach((card, index) => { if (card.text) cards.set(index, card.text) })
    })
    const current = () => snapshot!
    const act = async (button: Locator) => {
      const sequence = current()?.sequence ?? -1
      await expectArcadeViewport(player)
      await button.click()
      await expect.poll(() => current()?.sequence ?? -1).toBeGreaterThan(sequence)
    }
    await player.goto(url)
    await player.getByRole('button', { name: 'Mainkan', exact: true }).click()
    await confirmLearnStart(player)
    await expect(player.locator('.ws-board')).toBeVisible()
    for (const word of ['HUTAN', 'LAUT', 'BUMI']) {
      const candidates = await player.locator('.ws-board').evaluate((board, target) => {
        const cells = Array.from(board.querySelectorAll<HTMLElement>('[data-ws-cell]'))
        const size = Math.sqrt(cells.length)
        const result: { row: number; col: number }[][] = []
        for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
          const path = Array.from(target, (_, i) => ({ row: row + dr * i, col: col + dc * i }))
          if (path.every((p, i) => p.row >= 0 && p.col >= 0 && p.row < size && p.col < size && cells[p.row * size + p.col].textContent === target[i])) result.push([path[0], path.at(-1)!])
        }
        return result
      }, word)
      for (const [first, last] of candidates) {
        await player.locator('[data-ws-cell="' + first.row + ':' + first.col + '"]').click()
        const seq = current().sequence
        await player.locator('[data-ws-cell="' + last.row + ':' + last.col + '"]').click()
        await expect.poll(() => current().sequence).toBeGreaterThan(seq)
        if (current().found.includes(word)) break
      }
      expect(current().found).toContain(word)
    }
    await act(player.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }))
    const deck = player.getByRole('group', { name: 'Kartu Memory' }).getByRole('button')
    for (let i = 0; i < 6; i++) {
      if (await deck.nth(i).isDisabled()) continue
      await act(deck.nth(i))
      if (current().opened.length === 2) await expect.poll(() => current().opened.length, { timeout: 5000 }).toBe(0)
    }
    if (current().opened.length === 1) {
      const open = current().opened[0]
      const other = Array.from(cards.keys()).find((i) => i !== open && !current().found.includes(current().deck[i].pairId))!
      await act(deck.nth(other))
      if (current().opened.length === 2) await expect.poll(() => current().opened.length, { timeout: 5000 }).toBe(0)
    }
    for (const [left, right] of [['Cat', 'Kucing'], ['Dog', 'Anjing'], ['Bird', 'Burung']]) {
      if (current().phase !== 'playing') break
      const a = Array.from(cards.entries()).find(([, text]) => text === left)![0]
      const b = Array.from(cards.entries()).find(([, text]) => text === right)![0]
      if (await deck.nth(a).isDisabled()) continue
      await act(deck.nth(a)); await act(deck.nth(b))
    }
    await act(player.getByRole('button', { name: 'Lanjut ke soal 3', exact: true }))
    await act(player.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Book/ }))
    await act(player.getByRole('button', { name: 'Lanjut ke soal 4', exact: true }))
    await act(player.getByRole('button', { name: 'Buka petunjuk', exact: true }))
    await act(player.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /UtiPlay/ }))
    await act(player.getByRole('button', { name: 'Lanjut ke soal 5', exact: true }))
    for (const text of ['I', 'love', 'learning', 'English']) await act(player.getByRole('group', { name: 'Bank kata susun kalimat' }).getByRole('button', { name: text, exact: true }))
    await act(player.getByRole('button', { name: 'Lanjut ke soal 6', exact: true }))
    for (const [left, right] of [['Cat', 'Kucing'], ['Dog', 'Anjing'], ['Bird', 'Burung']]) {
      await player.getByRole('group', { name: 'Sisi kiri' }).getByRole('button', { name: left, exact: true }).click()
      await act(player.getByRole('group', { name: 'Sisi kanan' }).getByRole('button', { name: right, exact: true }))
    }
    await act(player.getByRole('button', { name: 'Lanjut ke soal 7', exact: true }))
    await act(player.getByRole('group', { name: 'Bank kata isian' }).getByRole('button', { name: 'go', exact: true }))
    await act(player.getByRole('group', { name: 'Bank kata isian' }).getByRole('button', { name: 'school', exact: true }))
    await act(player.getByRole('button', { name: 'Lanjut ke soal 8', exact: true }))
    for (const [item, category] of [['Kucing', 'Hewan'], ['Anjing', 'Hewan'], ['Apel', 'Buah'], ['Pisang', 'Buah']]) {
      await player.getByRole('group', { name: 'Bank item' }).getByRole('button', { name: item, exact: true }).click()
      await act(player.getByRole('button', { name: 'Taruh di ' + category, exact: true }))
    }
    await act(player.getByRole('button', { name: 'Lanjut ke soal 9', exact: true }))
    await act(player.getByRole('button', { name: 'Benar (True)', exact: true }))
    await act(player.getByRole('button', { name: 'Lanjut ke soal 10', exact: true }))
    await act(player.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button', { name: /Tiga/ }))
    await act(player.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }))
    await expect(player.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
    await player.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
    await expect(player.getByRole('list', { name: 'Pembahasan setiap soal' }).locator('li')).toHaveCount(12)
    await player.getByRole('button', { name: 'Tutup detail', exact: true }).click()
    await player.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await expect(player.getByRole('list', { name: 'Peringkat pemain' }).locator('li')).toHaveCount(1)
    await player.screenshot({ path: 'test-results/arcade-real-mixed-results.png', fullPage: true })
    await context.close()
  })
})
