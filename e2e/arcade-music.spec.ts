import { expect, test } from '@playwright/test'
import type { ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'
import { SAMPLE_TRUE_FALSE_PACK } from '../src/games/arcade/content'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Probe = { tracks: HTMLAudioElement[]; pauses: string[]; played: string[] }

for (const online of [false, true]) {
  test(`${online ? 'ranked' : 'practice'} music continues through score and next question`, async ({ page }) => {
    await mockUi(page)
    await page.addInitScript(() => {
      localStorage.setItem('utiplay.sound-muted', 'false')
      const probe: Probe = { tracks: [], pauses: [], played: [] }
      Object.assign(window, { musicProbe: probe })
      const NativeAudio = window.Audio
      window.Audio = class extends NativeAudio {
        constructor(src?: string) { super(src); probe.tracks.push(this) }
        pause() { probe.pauses.push(this.src); super.pause() }
        play() { probe.played.push(this.src); return super.play() }
      }
    })
    if (online) {
      let snapshot: ArcadeSnapshot = {
        id: 'music', pack_id: 'music-pack', title: 'Musik berlanjut', version: 1, ruleset: 'arcade.competitive.v3', sequence: 1,
        phase: 'playing', index: 0, count: 2, server_now: Date.now(), deadline: Date.now() + 120_000, remaining_ms: 120_000,
        score: 0, results: [], feedback: '', units: 1, puzzle: null, deck: [], order: [], presentation: {},
        found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
        question: { id: 'truth', type: 'true-false', title: 'Planet kita', prompt: 'Bumi mengelilingi Matahari.', answer: true, seconds: 120 },
      }
      await page.route(API + '/api/v1/utiplay/arcade/runs/**', async route => {
        if (route.request().method() === 'POST') {
          const action = route.request().postDataJSON().action
          snapshot = { ...snapshot, sequence: snapshot.sequence + 1, server_now: Date.now(),
            ...(action === 'next' ? { phase: 'playing', index: 1, deadline: Date.now() + 120_000, feedback: 'start' }
              : { phase: 'round-result', deadline: null, score: 100, feedback: 'complete', results: [{ questionId: 'truth', questionType: 'true-false', title: 'Planet kita', status: 'complete', score: 100, remainingMs: 100_000, found: 1, total: 1 }] }),
          }
        }
        await route.fulfill({ json: { data: snapshot } })
      })
    }
    if (!online) await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), SAMPLE_TRUE_FALSE_PACK)
    await page.goto('/?game=arcade&view=play&' + (online ? 'run=music' : 'draft=' + SAMPLE_TRUE_FALSE_PACK.id))
    if (!online) {
      await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
      await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
    }
    // A non-answer gesture unlocks browser audio before measuring continuity.
    await page.getByRole('button', { name: 'Benar (True)', exact: true }).focus()
    await page.keyboard.press('Shift')
    const state = () => page.evaluate(() => {
      const probe = (window as unknown as { musicProbe: Probe }).musicProbe
      const track = probe.tracks.find(track => track.src.endsWith('/bgm-play.mp3'))
      return { time: track?.currentTime ?? 0, playing: !!track && !track.paused,
        pauses: probe.pauses.filter(src => src.endsWith('/bgm-play.mp3')).length,
        lobby: probe.tracks.some(track => track.src.endsWith('/bgm-lobby.mp3') && !track.paused),
        wins: probe.played.filter(src => src.endsWith('/win.mp3')).length }
    })
    await expect.poll(async () => (await state()).time).toBeGreaterThan(0.2)
    const before = await state()
    await page.getByRole('button', { name: 'Benar (True)', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
    expect(await state()).toMatchObject({ playing: true, pauses: before.pauses, lobby: false, wins: 0 })
    await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Benar (True)', exact: true })).toBeVisible()
    const after = await state()
    expect(after).toMatchObject({ playing: true, pauses: before.pauses, lobby: false, wins: 0 })
    expect(after.time).toBeGreaterThan(before.time)
  })
}
