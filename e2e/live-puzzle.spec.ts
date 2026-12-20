import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { LiveSnapshot } from '../src/services/live-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const shot = (name: string) => `docs/arcade/assets/live-puzzle-20261220/${name}`

type Scenario = {
  mode?: LiveSnapshot['mode']
  question: NonNullable<LiveSnapshot['question']>
  presentation?: LiveSnapshot['presentation']
  role?: 'host' | 'participant'
  phase?: LiveSnapshot['round_phase']
  answer?: NonNullable<LiveSnapshot['me']>['result']
}

function snapshotOf(scenario: Scenario): LiveSnapshot {
  const role = scenario.role ?? 'participant'
  return {
    id: 'puzzle-room', pin: 'L123456', mode: scenario.mode ?? 'live-quiz', ruleset: 'live-quiz.v1', title: 'Latihan Campuran',
    role, status: 'active', round_phase: scenario.phase ?? 'answering', round: 0, count: 5, sequence: 1,
    server_now: Date.now(), deadline: Date.now() + 120_000, remaining_ms: null, capacity: 30,
    participants: [{ id: 'me', name: 'Siswa Uji', score: 0, answered: false, is_me: role === 'participant', lives: 3, eliminated: false, contribution: 0, rank: 1 }],
    answered_count: 0, class_state: null,
    question: scenario.question, presentation: scenario.presentation ?? null,
    me: role === 'host' ? null : { id: 'me', answered: false, choice: null, result: null },
    ...(scenario.answer ? { round_phase: 'revealed' as const, me: { id: 'me', answered: true, choice: 'x', result: scenario.answer } } : {}),
  }
}

let rooms = 0
async function mockRoom(page: Page, scenario: Scenario) {
  await mockUi(page)
  rooms++
  const state = snapshotOf(scenario)
  const sent: unknown[] = []
  await page.route(API + '/api/v1/utiplay/rooms/puzzle-room/**', async route => {
    const url = route.request().url()
    if (url.includes('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
    if (url.endsWith('/answers')) { sent.push(route.request().postDataJSON()); return route.fulfill({ json: { data: { ...state, me: { ...state.me!, answered: true } } } }) }
    return route.fulfill({ json: { data: state } })
  })
  await page.goto('/?game=live-arena&room=puzzle-room&try=' + rooms)
  await expect(page.getByRole('region', { name: 'Arena Live Quiz', exact: true })).toBeVisible({ timeout: 20_000 })
  return sent
}

const matching: Scenario = {
  question: { title: 'Menjodohkan', type: 'matching', prompt: 'Pasangkan kata Inggris dan Indonesia.', seconds: 60, pairs: [{ id: 'a', left: 'One' }, { id: 'b', left: 'Two' }] },
  presentation: { matchingRight: [{ id: 'r1', text: 'Satu' }, { id: 'r2', text: 'Dua' }] },
}

/** Diagram 640x400 (rasio 1.6) agar papan hotspot terlihat seperti soal sungguhan. */
const diagram = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#e8f4ff"/><rect x="0" y="0" width="640" height="150" fill="#7dd3fc"/><rect x="0" y="250" width="640" height="150" fill="#fbbf24"/><text x="320" y="90" font-family="sans-serif" font-size="34" fill="#062a45" text-anchor="middle">LANGIT</text><text x="320" y="340" font-family="sans-serif" font-size="34" fill="#3d2600" text-anchor="middle">TANAH</text><circle cx="320" cy="200" r="52" fill="#22c55e"/></svg>').toString('base64')
const hotspotQuestion: NonNullable<Scenario['question']> = {
  title: 'Hotspot', type: 'hotspot', prompt: 'Pasang label pada bagian diagram.', seconds: 60,
  imageUrl: diagram, imageAlt: 'Diagram langit dan tanah',
  spots: [{ id: 'north', label: '', x: 50, y: 12 }, { id: 'south', label: '', x: 50, y: 88 }],
}

test('matching pairs are joined by a tap sequence and sent as one answer', async ({ page }) => {
  const sent = await mockRoom(page, matching)
  await page.getByRole('button', { name: 'One', exact: true }).click()
  await page.getByRole('button', { name: /^Satu/ }).click()
  await page.getByRole('button', { name: 'Two', exact: true }).click()
  await page.getByRole('button', { name: /^Dua/ }).click()
  const submit = page.getByRole('button', { name: 'Kirim pasangan', exact: true })
  await expect(submit).toBeEnabled()
  await page.screenshot({ path: shot('matching-desktop-1280.png') })
  await submit.click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { pairs: string[] } }).choice.pairs).toEqual(['r1', 'r2'])
  await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
})

test('scramble, fill, grouping and ordering submit their own whole answer', async ({ page }) => {
  let sent = await mockRoom(page, { question: { title: 'Susun', type: 'scramble', prompt: 'Susun kalimat.', seconds: 60, tokens: ['I', 'like', 'school'] } })
  for (const word of ['like', 'I', 'school']) await page.getByRole('button', { name: word, exact: true }).click()
  await page.screenshot({ path: shot('scramble-desktop-1280.png') })
  await page.getByRole('button', { name: 'Kirim susunan', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { order: number[] } }).choice.order).toEqual([1, 0, 2])

  sent = await mockRoom(page, { question: { title: 'Isian', type: 'fill', prompt: 'Lengkapi kalimat.', seconds: 60, sentence: 'I *go* to *school*.', distractors: [] }, presentation: { fillBank: ['school', 'go', 'went'] } })
  await page.getByRole('button', { name: 'go', exact: true }).click()
  await page.getByRole('button', { name: 'school', exact: true }).click()
  await page.screenshot({ path: shot('fill-desktop-1280.png') })
  await page.getByRole('button', { name: 'Kirim isian', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { values: number[] } }).choice.values).toEqual([1, 0])

  sent = await mockRoom(page, { question: { title: 'Kelompok', type: 'grouping', prompt: 'Kelompokkan item.', seconds: 60, groups: [{ id: 'fruit', title: 'Buah' }, { id: 'animal', title: 'Hewan' }] }, presentation: { groupItems: [{ id: 'i1', text: 'Apel' }, { id: 'i2', text: 'Kucing' }] } })
  await page.getByRole('button', { name: 'Apel', exact: true }).click()
  await page.getByRole('button', { name: 'Taruh di Buah', exact: true }).click()
  await page.getByRole('button', { name: 'Kucing', exact: true }).click()
  await page.getByRole('button', { name: 'Taruh di Hewan', exact: true }).click()
  await page.screenshot({ path: shot('grouping-desktop-1280.png') })
  await page.getByRole('button', { name: 'Kirim kelompok', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { groups: string[] } }).choice.groups).toEqual(['fruit', 'animal'])

  sent = await mockRoom(page, { question: { title: 'Urutan', type: 'ordering', prompt: 'Urutkan dari kecil ke besar.', seconds: 60, items: ['Satu', 'Dua', 'Tiga'] } })
  for (const item of ['Satu', 'Dua', 'Tiga']) await page.getByRole('button', { name: 'Tambahkan ' + item, exact: true }).click()
  await page.screenshot({ path: shot('ordering-desktop-1280.png') })
  await page.getByRole('button', { name: 'Kirim urutan', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { order: number[] } }).choice.order).toEqual([0, 1, 2])
})

test('reveal shows the answer summary without offering submit again', async ({ page }) => {
  await mockRoom(page, { question: { ...matching.question, answer: { pairs: [{ left: 'One', right: 'Satu' }, { left: 'Two', right: 'Dua' }] } }, presentation: matching.presentation, phase: 'revealed', answer: { choice: 'x', correct: true, points: 1400 } })
  await expect(page.getByRole('button', { name: 'Kirim pasangan', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'One Satu', exact: true })).toBeVisible()
  await expect(page.locator('.live-controls')).toContainText('Benar!')
  await page.screenshot({ path: shot('matching-revealed-1280.png') })
})

test('hotspot places labels on the diagram and sends one answer', async ({ page }) => {
  const sent = await mockRoom(page, {
    question: hotspotQuestion,
    presentation: { hotspotLabels: ['Selatan', 'Utara'] },
  })
  const bank = page.getByRole('group', { name: 'Bank label diagram', exact: true })
  await expect(bank.getByRole('button')).toHaveCount(2)
  await bank.getByRole('button', { name: 'Utara', exact: true }).click()
  await page.getByRole('button', { name: /^Titik 1/ }).click()
  await page.getByRole('button', { name: 'Selatan', exact: true }).click()
  await page.getByRole('button', { name: /^Titik 2/ }).click()
  const submit = page.getByRole('button', { name: 'Kirim label', exact: true })
  await expect(submit).toBeEnabled()
  await expect.poll(() => page.locator('.am-hotspot-canvas img').evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(0)
  await page.screenshot({ path: shot('hotspot-desktop-1280.png') })
  await submit.click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { labels: number[] } }).choice.labels).toEqual([1, 0])
  await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
})

test('hotspot reveal lists the correct label per point', async ({ page }) => {
  const answer = { labels: [{ point: 1, label: 'Utara', x: 50, y: 12 }, { point: 2, label: 'Selatan', x: 50, y: 88 }] }
  await mockRoom(page, {
    question: { ...hotspotQuestion, spots: [{ id: 'north', label: 'Utara', x: 50, y: 12 }, { id: 'south', label: 'Selatan', x: 50, y: 88 }], answer },
    presentation: { hotspotLabels: ['Selatan', 'Utara'] },
    phase: 'revealed',
    answer: { choice: 'x', correct: true, points: 1200 },
  })
  await expect(page.getByRole('button', { name: 'Kirim label', exact: true })).toHaveCount(0)
  await expect(page.locator('.live-puzzle-answer')).toContainText('Titik 1: Utara')
  await page.screenshot({ path: shot('hotspot-revealed-1280.png') })
})

test('hotspot keeps the diagram and label bank inside a phone viewport', async ({ page }) => {
  for (const [width, height] of [[390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height })
    await mockRoom(page, { question: hotspotQuestion, presentation: { hotspotLabels: ['Selatan', 'Utara'] } })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await page.getByRole('group', { name: 'Bank label diagram', exact: true }).getByRole('button', { name: 'Utara', exact: true }).click()
    await page.getByRole('button', { name: /^Titik 1/ }).click()
    await page.screenshot({ path: shot(`hotspot-${width}x${height}.png`) })
  }
})

test('puzzle board stays inside the phone viewport at 390x844 and 568x320', async ({ page }) => {
  for (const [width, height] of [[390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height })
    await mockRoom(page, { question: { title: 'Urutan', type: 'ordering', prompt: 'Urutkan langkah berikut dengan teliti sebelum waktu habis.', seconds: 60, items: ['Bangun', 'Mandikan diri', 'Sarapan', 'Berangkat sekolah'] } })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await page.getByRole('button', { name: 'Tambahkan Bangun', exact: true }).click()
    await page.screenshot({ path: shot(`ordering-${width}x${height}.png`) })
  }
})

test('battle royale and boss raid keep the puzzle board and classroom status', async ({ page }) => {
  for (const mode of ['battle-royale', 'boss-raid'] as const) {
    const scenario: Scenario = { mode, question: { title: 'Menjodohkan', type: 'matching', prompt: 'Pasangkan.', seconds: 60, pairs: [{ id: 'a', left: 'One' }] }, presentation: { matchingRight: [{ id: 'r1', text: 'Satu' }] } }
    await mockUi(page)
    const state = snapshotOf(scenario)
    state.class_state = mode === 'boss-raid' ? { settled_round: -1, target: 3, damage: 1 } : { settled_round: -1, target: null, damage: 0 }
    await page.route(API + '/api/v1/utiplay/rooms/puzzle-room/**', route => route.request().url().includes('/realtime') ? route.fulfill({ json: { data: { enabled: false } } }) : route.fulfill({ json: { data: state } }))
    await page.goto('/?game=live-arena&room=puzzle-room')
    await expect(page.getByRole('group', { name: 'Sisi kiri', exact: true })).toBeVisible({ timeout: 20_000 })
    if (mode === 'boss-raid') await expect(page.getByRole('status', { name: 'Status boss', exact: true })).toBeVisible()
    else await expect(page.getByRole('status').filter({ hasText: 'Nyawamu' })).toBeVisible()
    await page.screenshot({ path: shot(`matching-${mode}-1280.png`) })
  }
})