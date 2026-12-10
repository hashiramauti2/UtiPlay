import { addArcadeQuestion, openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { expectArcadeViewport } from './fixtures/viewport'
import { SAMPLE_AUDIO_PACK, type ArcadePack } from '../src/games/arcade/content'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const recording = 'public/assets/audio/arcade/three-notes.wav'
const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
async function local(page: Page, pack: ArcadePack = SAMPLE_AUDIO_PACK) {
  await mockUi(page)
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto('/?game=arcade&view=play&draft=' + pack.id)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
}

test('practice plays a recording explicitly, background music ducks, pause stops it, and results allow listening again', async ({ page }) => {
  await page.addInitScript(() => {
    const NativeAudio = window.Audio
    const tracks: HTMLAudioElement[] = []
    Object.assign(window, { audioTracks: tracks })
    window.Audio = class extends NativeAudio { constructor(src?: string) { super(src); tracks.push(this) } }
  })
  await local(page)
  const clip = page.getByLabel('Audio soal', { exact: true })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  expect(await clip.evaluate((node: HTMLAudioElement) => node.paused)).toBe(true)
  await clip.evaluate(async (node: HTMLAudioElement) => { node.loop = true; await node.play() })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.currentTime)).toBeGreaterThan(0)
  await expect.poll(() => page.evaluate(() => (window as unknown as { audioTracks: HTMLAudioElement[] }).audioTracks.filter((track) => track.loop && !track.paused).length)).toBe(0)
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.paused)).toBe(true)
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await page.getByRole('group', { name: 'Pilihan jawaban', exact: true }).getByRole('button', { name: /Tiga/ }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
  await expect(page.getByLabel('Audio pembahasan', { exact: true })).toBeVisible()
  await expect(page.locator('.am-answer-review')).toContainText('Jawaban benar: Tiga')
  await page.getByRole('button', { name: 'Lihat hasil putaran', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Perjuanganmu bernilai!', exact: true })).toBeVisible()
})

test('Studio rejects an invalid recording, saves an upload across reload and previews it without autoplay', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await setArcadeFlowMode(page, 'learn')
  await addArcadeQuestion(page, SAMPLE_AUDIO_PACK.questions[0])
  const upload = page.getByLabel('Unggah audio soal 1', { exact: true })
  await upload.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('not audio') })
  await expect(page.getByRole('alert').filter({ hasText: 'Pilih MP3' })).toBeVisible()
  await upload.setInputFiles(recording)
  await expect(page.getByRole('status').filter({ hasText: 'Memeriksa rekaman audio' })).toHaveCount(0)
  await expect(page.getByLabel('Pratinjau audio soal 1', { exact: true })).toHaveAttribute('src', /^blob:/)
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.reload()
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Jenis permainan soal 1', { exact: true })).toHaveValue('audio-quiz')
  await expect(page.getByRole('radio', { name: 'Jadikan pilihan B soal 1 sebagai jawaban benar', exact: true })).toBeChecked()
  await expect(page.getByLabel('Pratinjau audio soal 1', { exact: true })).toHaveAttribute('src', /^blob:/)
  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.getByLabel('Audio soal', { exact: true })).toHaveAttribute('src', /^blob:/)
  await page.getByRole('group', { name: 'Pilihan jawaban', exact: true }).getByRole('button', { name: /Tiga/ }).click()
  await expect(page.locator('.am-answer-review')).toContainText('Jawaban benar: Tiga')
})

test('muted questions require an explicit unmute and hiding the tab stops playback', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() => localStorage.setItem('utiplay.sound-muted', 'true'))
  await local(page)
  await expectArcadeViewport(page)
  await page.getByRole('button', { name: 'Aktifkan suara', exact: true }).click()
  const clip = page.getByLabel('Audio soal', { exact: true })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  await clip.evaluate(async (node: HTMLAudioElement) => { node.loop = true; await node.play() })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.paused)).toBe(false)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.paused)).toBe(true)
})

for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1366, 650]]) {
  for (const long of [false, true]) {
    test(`audio ${long ? 'long' : 'short'} content fits ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      const question = SAMPLE_AUDIO_PACK.questions[0]
      if (!('options' in question)) throw new Error('Expected audio question')
      await local(page, { ...SAMPLE_AUDIO_PACK, questions: [{ ...question, seconds: 300, ...(long ? { prompt: 'Dengarkan rekaman ini dengan saksama. '.repeat(14).slice(0, 500), options: Array.from({ length: 4 }, (_, index) => `${index + 1} ${'Pilihan jawaban yang harus tetap terbaca lengkap. '.repeat(3)}`) } : {}) }] })
      await expectArcadeViewport(page)
      await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true }).locator('.am-choice')).toHaveCount(4)
      const audio = await page.getByLabel('Audio soal', { exact: true }).boundingBox()
      expect(audio!.width).toBeGreaterThan(100)
      expect(audio!.x + audio!.width).toBeLessThanOrEqual(width)
      if (!long && (width === 390 || width === 568)) await page.screenshot({ path: `test-results/tebak-audio-${width}.png` })
    })
  }
}

test('ranked audio fetches its protected blob once and retries a failed fetch without changing the run', async ({ page }) => {
  await mockUi(page)
  const id = '01K85000000000000000000001'
  const path = '/api/v1/utiplay/arcade/runs/' + id + '/audio/0'
  const now = Date.now()
  const question = SAMPLE_AUDIO_PACK.questions[0]
  if (!('options' in question)) throw new Error('Expected audio question')
  const snapshot: ArcadeSnapshot = { id, pack_id: 'audio-pack', title: 'Audio dari server', version: 1, ruleset: 'arcade.competitive.v5', sequence: 1, index: 0, count: 1, phase: 'playing', server_now: now, deadline: now + 300000, remaining_ms: 300000, score: 0, results: [], feedback: 'start', question: { ...question, audioUrl: path, answer: -1 }, units: 1, puzzle: null, deck: [], order: [0, 1, 2, 3], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false }
  let snapshots = 0
  await page.route(API + '/api/v1/utiplay/arcade/runs/' + id, (route) => { snapshots++; return route.fulfill({ json: { data: snapshot } }) })
  let requests = 0
  let unavailable = true
  await page.route(API + path, (route) => { requests++; return unavailable ? route.fulfill({ status: 503 }) : route.fulfill({ contentType: 'audio/wav', body: readFileSync(recording) }) })
  await page.goto('/?game=arcade&view=play&run=' + id)
  await expect(page.getByRole('alert').filter({ hasText: 'Audio belum dapat dimuat' })).toBeVisible()
  unavailable = false
  await page.getByRole('button', { name: 'Coba muat audio lagi', exact: true }).click()
  const clip = page.getByLabel('Audio soal', { exact: true })
  await expect(clip).toHaveAttribute('src', /^blob:/)
  await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  const loadedRequests = requests
  // Refresh the same question while its audio is mounted.
  for (const event of ['online', 'visibilitychange']) {
    const before = snapshots
    await page.evaluate(name => (name === 'online' ? window : document).dispatchEvent(new Event(name)), event)
    await expect.poll(() => snapshots).toBeGreaterThan(before)
  }
  expect(requests).toBe(loadedRequests)
  await expect(page).toHaveURL(new RegExp('run=' + id))
})

test('real API publishes an uploaded recording, serves it to the player and saves the result', async ({ page, browser }) => {
  test.skip(!process.env.ARCADE_API_FIXTURE, 'Requires isolated backend browser fixture.')
  test.setTimeout(120_000)
  const fixture = JSON.parse(readFileSync(process.env.ARCADE_API_FIXTURE!, 'utf8')) as { tokens: Record<string, string> }
  const connect = async (target: Page, role: string) => target.route(API + '/**', (route) => route.continue({ url: route.request().url().replace(API, 'http://127.0.0.1:8011'), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture.tokens[role] } }))
  await connect(page, 'teacher')
  await page.goto('/?view=studio&game=arcade&pack=new')
  await setArcadeFlowMode(page, 'learn')
  await addArcadeQuestion(page, SAMPLE_AUDIO_PACK.questions[0])
  await page.getByLabel('Unggah audio soal 1', { exact: true }).setInputFiles(recording)
  await expect(page.getByRole('status').filter({ hasText: 'Memeriksa rekaman audio' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
  await expect(page.getByLabel('Akses tantangan')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()
  await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
  await expect(page.getByLabel('Tautan tantangan')).toBeVisible({ timeout: 15_000 })
  const url = await page.getByLabel('Tautan tantangan').inputValue()
  const context = await browser.newContext()
  try {
    const player = await context.newPage()
    await connect(player, 'first')
    await player.goto(url)
    await player.getByRole('button', { name: 'Mainkan', exact: true }).click()
    await player.getByRole('button', { name: 'Yes, aku siap!', exact: true }).click()
    await expect(player.locator('.arcade-play')).toBeVisible()
    const clip = player.getByLabel('Audio soal', { exact: true })
    await expect(clip).toHaveAttribute('src', /^blob:/, { timeout: 15_000 })
    await expect.poll(() => clip.evaluate((node: HTMLAudioElement) => node.readyState), { timeout: 15_000 }).toBeGreaterThan(0)
    await clip.evaluate(async (node: HTMLAudioElement) => { await node.play() })
    await player.getByRole('group', { name: 'Pilihan jawaban', exact: true }).getByRole('button', { name: /Tiga/ }).click()
    await player.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
    await expect(player.getByRole('heading', { name: 'Rekormu sudah tercatat!', exact: true })).toBeVisible()
    await player.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
    await expect(player.getByLabel('Audio pembahasan', { exact: true })).toHaveAttribute('src', /^blob:/)
    await expect(player.getByRole('dialog')).toContainText('Jawaban benar: Tiga')
  } finally { await context.close() }
})
