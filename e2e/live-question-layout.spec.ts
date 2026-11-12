import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { LiveSnapshot } from '../src/services/live-api'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const shortPrompt = 'Umat Islam diwajibkan berpuasa sebulan penuh pada bulan?'
const shortOptions = ['Ramadhan', 'Syawal', 'Muharram', 'Dzulhijjah']
const longPrompt = 'Baca pertanyaan berikut dengan teliti sebelum memilih jawaban yang paling tepat. '.repeat(7).slice(0, 500)
const longOptions = Array.from({ length: 4 }, (_, i) => `${i + 1}. ` + 'Pilihan panjang harus tetap dapat dibaca seluruhnya. '.repeat(4).slice(0, 195))
const phones = [[360, 780], [390, 844], [568, 320]]

function tournament(role: TournamentSnapshot['role'], display: 'devices' | 'projector', long = false): TournamentSnapshot {
  return {
    id: 'layout-audit', pin: 'T123456', title: 'Kuis keterbacaan', role, status: 'active', phase: 'answering', sequence: 1, control_sequence: 1,
    server_now: Date.now(), deadline: Date.now() + 300000, remaining_ms: null, round: 1, index: 0, count: 20, kind: 'main',
    remaining_questions: 19, reserve_count: 0, capacity: 54, questions_per_round: 20, identity_mode: 'guest', result_state: 'provisional', result_revision: 1,
    joined_count: 2, expected_count: 2, ready_count: 2, answered_count: 0, ranking: [], participants: [],
    presentation: { display_mode: display, total_questions: 20 },
    bank_cycle: role === 'host' ? { bank_id: 'bank', number: 1, total: 150, remaining: 130 } : null,
    question: { id: 'q1', type: 'multiple-choice', prompt: long ? longPrompt : shortPrompt, options: long ? longOptions : shortOptions, seconds: 300, topic: '', difficulty: 'easy', image_url: null },
    me: role === 'participant' ? { id: 'one', name: 'Siswa Uji', class_name: 'VIII A', ready: true, answered: false, choice: null, can_answer: true } : null,
  }
}

async function mockTournament(page: Page, state: TournamentSnapshot) {
  await mockUi(page)
  let choice: number | undefined
  await page.route(API + '/api/v1/utiplay/tournaments/layout-audit/**', route => {
    if (route.request().url().includes('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
    if (route.request().url().endsWith('/answers')) {
      choice = route.request().postDataJSON().choice
      state.me = { ...state.me!, answered: true, choice: choice! }
    }
    return route.fulfill({ json: { data: state } })
  })
  await page.route(API + '/layout-image.svg', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#0c776b"/><circle cx="320" cy="180" r="120" fill="#ffe16b"/></svg>' }))
  return () => choice
}

for (const mode of ['live-quiz', 'battle-royale', 'boss-raid', 'tournament-devices']) for (const [width, height] of phones) for (const long of [false, true]) {
  test(`phone question fills readable slots ${mode} ${width}x${height} long=${long}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const isTournament = mode === 'tournament-devices'
    let submitted: () => number | undefined
    let reveal: (() => void) | undefined
    if (isTournament) {
      const state = tournament('participant', 'devices', long)
      if (long) state.question!.image_url = '/layout-image.svg'
      submitted = await mockTournament(page, state)
      reveal = () => { state.phase = 'revealed'; state.reveal = { answer: 0, explanation: 'Pembahasan lengkap tetap dapat dibaca. '.repeat(30), counts: [1, 0, 0, 1], blank: 0, total: 2, void: false } }
    }
    else {
      await mockUi(page)
      let choice: number | undefined
      const state: LiveSnapshot = {
        id: 'layout-audit', pin: 'L123456', title: 'Kuis keterbacaan', mode: mode as LiveSnapshot['mode'], ruleset: mode + '.v1', role: 'participant',
        status: 'active', round_phase: 'answering', round: 0, count: 20, sequence: 1, server_now: Date.now(), deadline: Date.now() + 300000, remaining_ms: null,
        capacity: 30, answered_count: 0, participants: [{ id: 'one', name: 'Siswa Uji', score: 0, answered: false, is_me: true, lives: 3, eliminated: false, contribution: 0 }],
        class_state: mode === 'boss-raid' ? { settled_round: -1, target: 10, damage: 0 } : null,
        me: { id: 'one', answered: false, choice: null, result: null },
        question: { title: 'Soal', type: 'multiple-choice', seconds: 300, prompt: long ? longPrompt : shortPrompt, options: long ? longOptions : shortOptions },
      }
      await page.route(API + '/api/v1/utiplay/rooms/layout-audit/**', route => {
        if (route.request().url().includes('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
        if (route.request().url().endsWith('/answers')) { choice = route.request().postDataJSON().choice; state.me = { ...state.me!, answered: true, choice: choice! } }
        return route.fulfill({ json: { data: state } })
      })
      submitted = () => choice
    }
    await page.goto('/?game=' + (isTournament ? 'live-tournament' : 'live-arena') + '&room=layout-audit')
    const prompt = page.locator(isTournament ? '.ts-prompt h1' : '.live-question h1')
    await expect(prompt).toHaveText((long ? longPrompt : shortPrompt).trim())
    const texts = page.locator(isTournament ? '.ts-prompt h1, .ts-answer strong' : '.live-question h1, .live-choice-label strong')
    await expect(texts).toHaveCount(5)
    await expect.poll(() => texts.evaluateAll(nodes => nodes.every(el => parseFloat(getComputedStyle(el).fontSize) >= 15 && el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1))).toBe(true)
    if (!long && height > width) {
      expect(await prompt.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24)
      const answers = page.locator(isTournament ? '.ts-answer strong' : '.live-choice-label strong')
      for (const answer of await answers.all()) expect(await answer.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(24)
      const stage = page.locator(isTournament ? '.ts-content' : '.live-stage')
      const options = page.locator(isTournament ? '.ts-answers' : '.live-options')
      expect((await options.boundingBox())!.height).toBeGreaterThan((await stage.boundingBox())!.height * .45)
      for (const button of await page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button').all()) await expect(button).toBeInViewport()
    }
    await page.screenshot({ path: test.info().outputPath('phone-question.png') })
    const last = isTournament ? page.getByRole('button', { name: 'Pilih D', exact: true }) : page.getByRole('button', { name: 'D. ' + (long ? longOptions[3] : shortOptions[3]), exact: true })
    await last.scrollIntoViewIfNeeded()
    await last.click()
    await expect.poll(submitted).toBe(3)
    if (reveal) {
      reveal()
      await page.reload()
      await expect(page.locator('.ts-explanation')).toContainText('Pembahasan lengkap tetap dapat dibaca.')
      await expect.poll(() => page.locator('.ts-explanation [data-fit-text]').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 15 && el.scrollHeight <= el.parentElement!.clientHeight + 1)).toBe(true)
    }
  })
}

for (const [width, height] of [[1366, 768], [1920, 1080]]) for (const role of ['host', 'projection'] as const) for (const variant of ['short', 'long-image', 'revealed', 'reading', 'true-false', 'paused']) {
  test(`LCD question stays in one viewport ${role} ${width}x${height} ${variant}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const state = tournament(role, 'projector', variant !== 'short')
    if (variant === 'long-image') state.question!.image_url = '/layout-image.svg'
    if (variant === 'reading') { state.phase = 'reading'; state.question!.options = [] }
    if (variant === 'true-false') { state.question!.type = 'true-false'; state.question!.options = ['Benar', 'Salah'] }
    if (variant === 'paused') { state.status = 'paused'; state.remaining_ms = 300000 }
    if (variant === 'revealed') {
      state.phase = 'revealed'
      state.reveal = { answer: 0, explanation: 'Pembahasan yang tetap lengkap. '.repeat(30), counts: [1, 0, 1, 0], blank: 0, total: 2, void: false }
    }
    await mockTournament(page, state)
    await page.goto('/?game=live-tournament&room=layout-audit' + (role === 'projection' ? '&projection=1' : ''))
    await expect(page.locator('.ts-prompt h1')).toHaveText(state.question!.prompt.trim())
    if (variant === 'reading') await expect(page.getByRole('group', { name: 'Pilihan jawaban' })).toHaveCount(0)
    if (state.question!.image_url) await expect.poll(() => page.locator('.ts-prompt img').evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0)
    await expect.poll(() => page.evaluate(() => {
      const stage = document.querySelector('.ts-stage')!
      const content = document.querySelector('.ts-content')!
      const elements = [...document.querySelectorAll('.ts-text-fit, .ts-text-fit [data-fit-text], .ts-answer, .ts-prompt, .ts-answers')]
      return [stage, content, ...elements].flatMap(el => {
        const r = el.getBoundingClientRect()
        // A font's glyphs can extend past its own line box; the containing slot
        // must fit the full glyph extent, which is what can actually clip copy.
        const slot = el.hasAttribute('data-fit-text') ? el.parentElement! : el
        const slotBox = slot.getBoundingClientRect()
        return el.scrollWidth <= slot.clientWidth + 1 && el.scrollHeight <= slot.clientHeight + 1 && r.top + el.scrollHeight <= slotBox.bottom + 1 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth ? [] : [{ element: el.className || el.tagName, rect: r.toJSON(), width: [slot.clientWidth, el.scrollWidth], height: [slot.clientHeight, el.scrollHeight] }]
      })
    })).toEqual([])
    if (variant === 'short') expect(await page.locator('.ts-prompt h1').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(44)
    await page.screenshot({ path: test.info().outputPath('lcd-question.png') })
  })
}

for (const [width, height] of phones) test(`LCD controller keeps four complete buttons visible ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  const state = tournament('participant', 'projector')
  const submitted = await mockTournament(page, state)
  await page.goto('/?game=live-tournament&room=layout-audit')
  const choices = page.getByRole('group', { name: 'Pilihan jawaban' }).getByRole('button')
  await expect(choices).toHaveCount(4)
  await expect(page.locator('.ts-prompt h1')).toHaveCount(0)
  for (const button of await choices.all()) {
    await expect(button).toBeInViewport({ ratio: 1 })
    const bounds = await button.evaluate(el => { const label = el.querySelector('.ts-answer-letter')!.getBoundingClientRect(); const box = el.getBoundingClientRect(); return { label: label.toJSON(), button: box.toJSON() } })
    expect(bounds.label.top, JSON.stringify(bounds)).toBeGreaterThanOrEqual(bounds.button.top)
    expect(bounds.label.bottom, JSON.stringify(bounds)).toBeLessThanOrEqual(bounds.button.bottom)
    expect(bounds.label.left, JSON.stringify(bounds)).toBeGreaterThanOrEqual(bounds.button.left)
    expect(bounds.label.right, JSON.stringify(bounds)).toBeLessThanOrEqual(bounds.button.right)
  }
  await page.screenshot({ path: test.info().outputPath('lcd-controller.png') })
  await page.getByRole('button', { name: 'Pilih D', exact: true }).click()
  await expect.poll(submitted).toBe(3)
  await expect(page.getByRole('heading', { name: 'Jawaban Terkunci!', exact: true })).toBeVisible()
  state.phase = 'revealed'
  state.reveal = { answer: 0, explanation: 'Penjelasan soal.', counts: [1, 0, 0, 1], blank: 0, total: 2, void: false }
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Belum tepat', exact: true })).toBeVisible()
  await expect.poll(() => page.locator('.ts-content').evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true)
})
