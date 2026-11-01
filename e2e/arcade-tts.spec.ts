import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { mockUi } from './fixtures/studio'
import { openArcadeQuestion, openArcadeProperties, closeArcadeProperties } from './fixtures/arcade-editor'
import type { ArcadeSpeechAudio, ArcadeSpeechOptions } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const endpoint = API + '/api/v1/utiplay/arcade/tts'
const recording: ArcadeSpeechAudio = {
  id: '01J00000000000000000000000', audioUrl: '/api/v1/utiplay/arcade/audio/01J00000000000000000000000',
  text: 'The library opens at eight.', voice: 'en-US-Chirp3-HD-Charon', characters: 27, bytes: 11702, reused: false,
}
const options: ArcadeSpeechOptions = {
  enabled: true, max_characters: 500,
  voices: [{ id: 'en-US-Chirp3-HD-Kore', label: 'Inggris Amerika · Kore (perempuan)' }, { id: 'en-US-Chirp3-HD-Charon', label: 'Inggris Amerika · Charon (laki-laki)' }],
  usage: { day: { used: 0, limit: 10000, remaining: 10000 }, month: { used: 0, limit: 100000, remaining: 100000 }, account_day: { used: 0, limit: 5000, remaining: 5000 } },
}

async function editor(page: Page) {
  await page.goto('/?view=studio&game=arcade&pack=new')
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('learn')
  await openArcadeQuestion(page, 1)
  await openArcadeProperties(page, 1)
  await page.getByLabel('Jenis permainan soal 1', { exact: true }).selectOption('audio-quiz')
  await closeArcadeProperties(page)
  await expect(page.getByRole('region', { name: 'Buat suara soal 1', exact: true })).toBeVisible()
}

for (const width of [1280, 390]) test(`teacher generates once, restores transcript, and replays stored audio at ${width}px`, async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width, height: 844 })
  await mockUi(page)
  let generations = 0
  let finish: (() => void) | undefined
  const pending = new Promise<void>(resolve => { finish = resolve })
  await page.route(endpoint, async route => {
    if (route.request().method() === 'POST') {
      generations++
      expect(route.request().postDataJSON()).toEqual({ text: recording.text, voice: recording.voice })
      await pending
      await route.fulfill({ json: { data: recording } })
    } else await route.fulfill({ json: { data: options } })
  })
  await page.route(API + recording.audioUrl, route => route.fulfill({ contentType: 'audio/mpeg', body: readFileSync('public/assets/audio/arcade/beep.mp3') }))
  await page.route(API + recording.audioUrl + '/details', route => route.fulfill({ json: { data: recording } }))
  await editor(page)
  await page.getByLabel('Teks yang dibacakan soal 1', { exact: true }).fill(recording.text)
  await page.getByLabel('Suara soal 1', { exact: true }).selectOption(recording.voice)
  await page.clock.install()
  await page.getByRole('button', { name: 'Buat audio', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Membuat audio…', exact: true })).toBeDisabled()
  // Synthesis is allowed to take longer than normal eight-second API reads, without an automatic retry.
  await page.clock.fastForward(9000)
  expect(generations).toBe(1)
  finish!()
  await expect(page.getByRole('status').filter({ hasText: 'Rekaman berhasil dibuat' })).toBeVisible()
  await expect(page.getByLabel('Pratinjau audio soal 1', { exact: true })).toHaveAttribute('src', /^blob:/)
  await expect.poll(() => page.getByLabel('Pratinjau audio soal 1', { exact: true }).evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await page.clock.resume()
  await page.reload()
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Teks yang dibacakan soal 1', { exact: true })).toHaveValue(recording.text)
  await expect(page.getByLabel('Suara soal 1', { exact: true })).toHaveValue(recording.voice)
  await expect(page.getByRole('button', { name: 'Simpan draf latihan', exact: true })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.screenshot({ path: `test-results/tts-editor-${width}.png` })
  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  const arena = page.getByRole('region', { name: 'Arena Arcade', exact: true })
  await expect(arena.getByText(recording.text, { exact: true })).toHaveCount(0)
  const audio = page.getByLabel('Audio soal', { exact: true })
  await expect.poll(() => audio.evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
  await audio.evaluate(async (node: HTMLAudioElement) => { await node.play() })
  await expect.poll(() => audio.evaluate((node: HTMLAudioElement) => node.currentTime)).toBeGreaterThan(0)
  expect(generations).toBe(1)
  await page.screenshot({ path: `test-results/tts-listening-${width}.png` })
})

test('quota error keeps previous audio and does not retry synthesis', async ({ page }) => {
  await mockUi(page)
  let generations = 0
  await page.route(endpoint, route => {
    if (route.request().method() === 'POST') {
      generations++
      return route.fulfill({ status: 429, json: { message: 'Batas pembuatan suara hari ini sudah tercapai.' } })
    }
    return route.fulfill({ json: { data: options } })
  })
  await editor(page)
  const preview = page.getByLabel('Pratinjau audio soal 1', { exact: true })
  const previous = await preview.getAttribute('src')
  await page.getByLabel('Teks yang dibacakan soal 1', { exact: true }).fill('Hello, class.')
  await page.getByRole('button', { name: 'Buat audio', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Batas pembuatan suara' })).toBeVisible()
  await expect(preview).toHaveAttribute('src', previous!)
  await expect(page.getByRole('button', { name: 'Simpan draf latihan', exact: true })).toBeEnabled()
  expect(generations).toBe(1)
})

test('disabled TTS leaves manual recording upload available', async ({ page }) => {
  await mockUi(page)
  await page.route(endpoint, route => route.fulfill({ json: { data: { ...options, enabled: false } } }))
  await editor(page)
  await expect(page.getByText('Pembuatan suara belum diaktifkan oleh pengelola.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buat audio', exact: true })).toBeDisabled()
  await page.getByLabel('Unggah audio soal 1', { exact: true }).setInputFiles('public/assets/audio/arcade/beep.mp3')
  await expect(page.getByLabel('Pratinjau audio soal 1', { exact: true })).toHaveAttribute('src', /^blob:/)
})
