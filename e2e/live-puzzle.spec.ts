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
  let answeredState: LiveSnapshot | null = null
  const sent: unknown[] = []
  await page.route(API + '/api/v1/utiplay/rooms/puzzle-room/**', async route => {
    const url = route.request().url()
    if (url.includes('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
    if (url.endsWith('/answers')) {
      sent.push(route.request().postDataJSON())
      answeredState = { ...state, me: { ...state.me!, answered: true, choice: (route.request().postDataJSON() as { choice: never }).choice } }
      return route.fulfill({ json: { data: answeredState } })
    }
    return route.fulfill({ json: { data: answeredState ?? state } })
  })
  await page.route(API + '/api/v1/utiplay/rooms/01J00000000000000000000000/audio**', route => route.fulfill({ body: silentWav(), contentType: 'audio/wav' }))
  await page.goto('/?game=live-arena&room=puzzle-room&try=' + rooms)
  await expect(page.getByRole('region', { name: 'Arena Live Quiz', exact: true })).toBeVisible({ timeout: 20_000 })
  return sent
}

/** WAV senyap 0,2 detik agar pemutar Tebak Audio memuat audio sungguhan di tes. */
function silentWav(): Buffer {
  const rate = 8000
  const samples = Math.round(rate * 0.2)
  const header = Buffer.alloc(44)
  header.write('RIFF', 0); header.writeUInt32LE(36 + samples, 4); header.write('WAVE', 8)
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate, 28); header.writeUInt16LE(1, 32); header.writeUInt16LE(8, 34)
  header.write('data', 36); header.writeUInt32LE(samples, 40)
  return Buffer.concat([header, Buffer.alloc(samples, 128)])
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

/** Memory: kartu terbuka berpasangan, dikirim sebagai daftar indeks kartu. */
const memoryQuestion: NonNullable<Scenario['question']> = {
  title: 'Memory', type: 'memory', prompt: 'Temukan pasangan kartu yang cocok.', seconds: 60,
  answer: { pairs: [{ left: 'A', right: '1' }, { left: 'B', right: '2' }] },
}
const memoryDeck = [{ index: 0, text: 'A' }, { index: 1, text: 'B' }, { index: 2, text: 'A' }, { index: 3, text: 'B' }]

const card = (page: Page, index: number) => page.locator(`[data-memory-card="${index}"]`)

test('memory: two taps make a pair and all pairs are sent as one answer', async ({ page }) => {
  const sent = await mockRoom(page, { question: memoryQuestion, presentation: { memoryDeck } })
  await expect(card(page, 0)).toHaveAccessibleName('A')
  await card(page, 0).click()
  await expect(card(page, 0)).toHaveAccessibleName('A, dipilih')
  await card(page, 2).click()
  await card(page, 1).click()
  await card(page, 3).click()
  const submit = page.getByRole('button', { name: 'Kirim pasangan', exact: true })
  await expect(submit).toBeEnabled()
  await expect(page.locator('.am-memory h3')).toHaveText('Ketuk dua kartu berpasangan · 2/2')
  await page.screenshot({ path: shot('memory-desktop-1280.png') })
  await submit.click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { matches: [number, number][] } }).choice.matches).toEqual([[0, 2], [1, 3]])
  await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
})

test('memory reveal lists the correct pairs and closes the board', async ({ page }) => {
  await mockRoom(page, {
    question: memoryQuestion,
    presentation: { memoryDeck },
    phase: 'revealed',
    answer: { choice: 'x', correct: true, points: 1500 },
  })
  await expect(page.getByRole('button', { name: 'Kirim pasangan', exact: true })).toHaveCount(0)
  await expect(page.locator('.live-puzzle-answer')).toContainText('A → 1; B → 2')
  await expect(card(page, 0)).toBeDisabled()
  await page.screenshot({ path: shot('memory-revealed-1280.png') })
})

test('memory keeps the card grid inside a phone viewport', async ({ page }) => {
  for (const [width, height] of [[390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height })
    await mockRoom(page, { question: memoryQuestion, presentation: { memoryDeck } })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await card(page, 0).click()
    await card(page, 2).click()
    await page.screenshot({ path: shot(`memory-${width}x${height}.png`) })
  }
})

/** Cari Kata: peserta memilih huruf awal lalu huruf akhir tiap kata. */
const wsGrid = [
  ['G', 'A', 'L', 'A', 'K', 'S', 'I'],
  ['P', 'L', 'A', 'N', 'E', 'T', 'Q'],
  ['B', 'I', 'N', 'T', 'A', 'N', 'G'],
  ['Z', 'Q', 'W', 'E', 'R', 'T', 'Y'],
  ['U', 'I', 'O', 'P', 'A', 'S', 'D'],
  ['F', 'G', 'H', 'J', 'K', 'L', 'M'],
  ['N', 'B', 'V', 'C', 'X', 'Z', 'Q'],
]
const wsWords = ['GALAKSI', 'PLANET', 'BINTANG']
const wsQuestion: NonNullable<Scenario['question']> = {
  title: 'Cari Kata', type: 'word-search', prompt: 'Cari kata yang tersembunyi pada papan huruf.', seconds: 90,
  answer: { words: wsWords },
}
const wsPresentation: LiveSnapshot['presentation'] = {
  wordSearch: {
    size: 7, grid: wsGrid, words: wsWords,
    placements: [
      { word: 'GALAKSI', cells: [0, 1, 2, 3, 4, 5, 6].map(col => ({ row: 0, col })) },
      { word: 'PLANET', cells: [0, 1, 2, 3, 4, 5].map(col => ({ row: 1, col })) },
      { word: 'BINTANG', cells: [0, 1, 2, 3, 4, 5, 6].map(col => ({ row: 2, col })) },
    ],
  },
}
const cell = (page: Page, row: number, col: number) => page.locator(`[data-ws-cell="${row}:${col}"]`)

test('word-search: start and end letters mark each word and send the lines', async ({ page }) => {
  const sent = await mockRoom(page, { question: wsQuestion, presentation: wsPresentation })
  await expect(cell(page, 0, 0)).toHaveAccessibleName('G, baris 1, kolom 1')
  await cell(page, 0, 0).click()
  await cell(page, 0, 6).click()
  await cell(page, 1, 0).click()
  await cell(page, 1, 5).click()
  await cell(page, 2, 0).click()
  await cell(page, 2, 6).click()
  await expect(page.locator('.ws-live-words li.is-found')).toHaveCount(3)
  const submit = page.getByRole('button', { name: 'Kirim jawaban', exact: true })
  await expect(submit).toBeEnabled()
  await page.screenshot({ path: shot('wordsearch-desktop-1280.png') })
  await submit.click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: { answers: { start: { row: number; col: number }; end: { row: number; col: number } }[] } }).choice.answers).toEqual([
    { start: { row: 0, col: 0 }, end: { row: 0, col: 6 } },
    { start: { row: 1, col: 0 }, end: { row: 1, col: 5 } },
    { start: { row: 2, col: 0 }, end: { row: 2, col: 6 } },
  ])
  await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
})

test('word-search rejects a line that is not one of the remaining words', async ({ page }) => {
  await mockRoom(page, { question: wsQuestion, presentation: wsPresentation })
  await cell(page, 3, 0).click()
  await cell(page, 3, 3).click()
  await expect(page.locator('.live-puzzle-note')).toHaveText('Belum cocok dengan kata yang tersisa. Coba lagi.')
  await expect(page.locator('.ws-live-words li.is-found')).toHaveCount(0)
  await page.screenshot({ path: shot('wordsearch-wrong-line-1280.png') })
})

test('word-search reveal marks every answer cell and lists the words', async ({ page }) => {
  await mockRoom(page, {
    question: wsQuestion,
    presentation: wsPresentation,
    phase: 'revealed',
    answer: { choice: 'x', correct: true, points: 18000 },
  })
  await expect(page.getByRole('button', { name: 'Kirim jawaban', exact: true })).toHaveCount(0)
  await expect(page.locator('.live-puzzle-answer')).toContainText('GALAKSI, PLANET, BINTANG')
  await expect(page.locator('.ws-live-cell.is-matched')).toHaveCount(20)
  await page.screenshot({ path: shot('wordsearch-revealed-1280.png') })
})

test('word-search keeps the board and word list inside a phone viewport', async ({ page }) => {
  for (const [width, height] of [[390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height })
    await mockRoom(page, { question: wsQuestion, presentation: wsPresentation })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await cell(page, 0, 0).click()
    await cell(page, 0, 6).click()
    await page.screenshot({ path: shot(`wordsearch-${width}x${height}.png`) })
  }
})

/** Tebak Audio: audio ronde dari endpoint room, jawaban hanya indeks opsi. */
const audioQuestion: NonNullable<Scenario['question']> = {
  title: 'Tebak Audio', type: 'audio-quiz', prompt: 'Alat musik apa yang terdengar?', seconds: 30,
  options: ['Piano', 'Gitar', 'Biola'], answer: 2,
  audioUrl: '/api/v1/utiplay/rooms/01J00000000000000000000000/audio?round=3',
}

test('audio-quiz: loads the round audio and sends the chosen option index', async ({ page }) => {
  const sent = await mockRoom(page, { question: audioQuestion, presentation: {} })
  await expect(page.locator('.live-audio-panel audio')).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.live-audio-panel audio')).not.toHaveAttribute('src', '')
  await expect(page.getByText('Tebak Audio', { exact: true })).toBeVisible()
  await page.screenshot({ path: shot('audioquiz-desktop-1280.png') })
  await page.getByRole('button', { name: 'C. Biola', exact: true }).click()
  await expect.poll(() => sent.length).toBe(1)
  expect((sent[0] as { choice: number }).choice).toBe(2)
  await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
})

test('audio-quiz reveal shows the explanation with its own player', async ({ page }) => {
  await mockRoom(page, {
    question: { ...audioQuestion, explanation: 'Biola memakai busur dan bersuara tinggi.' },
    presentation: {},
    phase: 'revealed',
    answer: { choice: 2, correct: true, points: 1200 },
  })
  await expect(page.locator('.live-controls')).toContainText('Benar!')
  await expect(page.getByRole('button', { name: 'C. Biola · Jawaban benar', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Soal dan pembahasan', exact: true })
  await expect(dialog.locator('audio[aria-label="Audio pembahasan"]')).toBeVisible()
  await expect(dialog).toContainText('Biola memakai busur dan bersuara tinggi.')
  await page.screenshot({ path: shot('audioquiz-revealed-1280.png') })
})

test('audio-quiz keeps the player and options inside a phone viewport', async ({ page }) => {
  for (const [width, height] of [[390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height })
    await mockRoom(page, { question: audioQuestion, presentation: {} })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await expect(page.locator('.live-audio-panel audio')).toHaveAttribute('aria-busy', 'false')
    await page.screenshot({ path: shot(`audioquiz-${width}x${height}.png`) })
  }
})
