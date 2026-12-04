import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { LiveSnapshot } from '../src/services/live-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; pack_id: string; tokens: Record<string, string> }
const fixture = process.env.LIVE_API_FIXTURE ? JSON.parse(readFileSync(process.env.LIVE_API_FIXTURE, 'utf8')) as Fixture : null

async function connect(page: Page, role: string) {
  await page.route(API + '/**', async route => {
    await route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens[role] } })
  })
}
async function call(request: APIRequestContext, role: string, path: string, data?: unknown) {
  const options = { headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' }, data }
  const response = data === undefined ? await request.get(fixture!.api + '/api/v1/utiplay/rooms' + path, options) : await request.post(fixture!.api + '/api/v1/utiplay/rooms' + path, options)
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as LiveSnapshot
}
async function create(request: APIRequestContext) {
  return call(request, 'teacher', '', { mode: 'live-quiz', pack_id: fixture!.pack_id, version: 1, capacity: 30, command_id: randomUUID() })
}

test('guest PIN link keeps its destination and never pretends to join', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/?game=live-arena&view=join&pin=L123456')
  await expect(page.getByRole('heading', { name: 'Siap main bareng?', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gabung Live Arena', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Masuk & gabung Live Arena', exact: true }).click()
  await expect(page).toHaveURL(/return_to=.*L123456/)
})

test.describe('Live Quiz through the isolated real API', () => {
  test.skip(!fixture, 'Requires LIVE_API_FIXTURE and the isolated server on 8012.')
  test('teacher and two participants finish a private three-type session with pause, reload, reveal and recap', async ({ page, browser }) => {
    test.setTimeout(120000)
    await connect(page, 'teacher')
    await page.goto('/?game=live-arena&view=host')
    await page.getByRole('button', { name: 'Live Quiz', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.pack_id)
    await page.getByRole('button', { name: 'Buat room private', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Live Quiz', exact: true })).toBeVisible()
    await page.screenshot({ path: 'test-results/live-host-lobby.png', fullPage: true })
    const pin = (await page.locator('.live-pin-display').innerText()).trim()
    await expect(page.getByRole('img', { name: 'QR untuk bergabung Live Quiz', exact: true })).toBeVisible()
    const contexts = await Promise.all([browser.newContext(), browser.newContext()])
    try {
      const students = await Promise.all(contexts.map(context => context.newPage()))
      for (const [index, student] of students.entries()) {
        await connect(student, 'student' + (index + 1))
        await student.goto('/?game=live-arena&view=join&pin=' + pin)
        await student.getByRole('button', { name: 'Gabung Live Arena', exact: true }).click()
        await expect(student.getByText('Menunggu guru memulai sesi…', { exact: true })).toBeVisible()
      }
      await expect(page.getByRole('heading', { name: 'Peserta (2/30)', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Mulai Live Quiz', exact: true }).click()
      for (const [index, names] of [['A. Bumi', 'B. Mars'], ['Salah', 'Benar'], ['A. Ikon', 'B. Buku']].entries()) {
        await expect(students[0].getByRole('group', { name: 'Pilihan jawaban', exact: true })).toBeVisible({ timeout: 10000 })
        if (index === 0) {
          await page.getByRole('button', { name: 'Jeda ronde', exact: true }).click()
          await expect(students[0].getByRole('button', { name: names[0], exact: true })).toBeDisabled()
          await page.getByRole('button', { name: 'Lanjutkan ronde', exact: true }).click()
        }
        for (const [at, student] of students.entries()) {
          await student.getByRole('button', { name: names[at], exact: true }).click()
          await expect(student.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
        }
        await students[0].reload()
        await expect(students[0].getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
        if (index === 2) {
          const image = students[0].locator('.live-question img')
          await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
        }
        await expect(page.getByRole('button', { name: 'Peserta · 2/2', exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'Kunci jawaban peserta', exact: true }).click()
        await page.getByRole('button', { name: 'Buka pembahasan', exact: true }).click()
        await expect(students[0].getByRole('button', { name: /Jawaban benar/ })).toHaveCount(1)
        if (index === 0) {
          await page.screenshot({ path: 'test-results/live-host-reveal.png' })
          await page.reload()
          await expect(page.getByRole('button', { name: 'Lanjut soal', exact: true })).toBeVisible()
        }
        await page.getByRole('button', { name: index === 2 ? 'Lihat hasil sesi' : 'Lanjut soal', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Hasil Live Quiz', exact: true })).toBeVisible()
      await expect(page.getByRole('table').getByRole('row')).toHaveCount(3)
      for (const student of students) {
        await expect(student.getByRole('heading', { name: 'Rekap jawabanmu', exact: true })).toBeVisible()
        await expect(student.getByRole('table').getByRole('row')).toHaveCount(2)
      }
      await expect(students[0].getByRole('table')).toContainText('3/3')
      await expect(students[1].getByRole('table')).toContainText('0/3')
      await page.screenshot({ path: 'test-results/live-host-results.png', fullPage: true })
    } finally { await Promise.all(contexts.map(context => context.close())) }
  })

  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1440, 900]]) test(`participant arena stays in one viewport at ${width}x${height}`, async ({ page, request }) => {
    const room = await create(request)
    await call(request, 'student1', '/join', { pin: room.pin, command_id: randomUUID() })
    const ready = await call(request, 'teacher', '/' + room.id + '/snapshot')
    await call(request, 'teacher', '/' + room.id + '/commands', { command_id: randomUUID(), sequence: ready.sequence, action: 'start' })
    await page.setViewportSize({ width, height })
    await connect(page, 'student1')
    await page.goto('/?game=live-arena&room=' + room.id)
    await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true })).toBeVisible({ timeout: 10000 })
    const arena = page.getByRole('region', { name: 'Arena Live Quiz', exact: true })
    expect(await arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
    await page.screenshot({ path: `test-results/live-participant-${width}.png` })
    await page.getByRole('button', { name: 'A. Bumi', exact: true }).click()
    await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
  })

  test('an accepted command with a lost response retries the same action without restarting the room', async ({ page, request }) => {
    const room = await create(request)
    await call(request, 'student1', '/join', { pin: room.pin, command_id: randomUUID() })
    await connect(page, 'teacher')
    let dropped = false
    await page.route(API + '/api/v1/utiplay/rooms/' + room.id + '/commands', async route => {
      if (!dropped) {
        dropped = true
        const response = await route.fetch({ url: fixture!.api + '/api/v1/utiplay/rooms/' + room.id + '/commands', headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.teacher } })
        expect(response.ok()).toBe(true)
        await route.abort('failed')
      } else await route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.teacher } })
    })
    await page.goto('/?game=live-arena&room=' + room.id)
    await page.getByRole('button', { name: 'Mulai Live Quiz', exact: true }).click()
    await page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true }).click()
    await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true })).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toHaveCount(0)
  })

  test('snapshot outage keeps the current question and locks answers until reconnection', async ({ page, request }) => {
    const room = await create(request)
    await call(request, 'student1', '/join', { pin: room.pin, command_id: randomUUID() })
    const ready = await call(request, 'teacher', '/' + room.id + '/snapshot')
    await call(request, 'teacher', '/' + room.id + '/commands', { command_id: randomUUID(), sequence: ready.sequence, action: 'start' })
    await connect(page, 'student1')
    await page.route(API + '/api/v1/utiplay/rooms/' + room.id + '/realtime', route => route.fulfill({ json: { data: { enabled: false } } }))
    let offline = false
    await page.route(API + '/api/v1/utiplay/rooms/' + room.id + '/snapshot*', async route => {
      if (offline) await route.abort('connectionrefused')
      else await route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.student1 } })
    })
    await page.goto('/?game=live-arena&room=' + room.id)
    await expect(page.getByRole('button', { name: 'A. Bumi', exact: true })).toBeEnabled({ timeout: 10000 })
    offline = true
    await expect(page.getByRole('button', { name: 'Hubungkan ulang', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Planet tempat tinggal kita?', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'A. Bumi', exact: true })).toBeDisabled()
    await expect(page.getByRole('link', { name: 'Masuk ke akun', exact: true })).toBeVisible()
    offline = false
    await page.getByRole('button', { name: 'Hubungkan ulang', exact: true }).click()
    await expect(page.getByRole('button', { name: 'A. Bumi', exact: true })).toBeEnabled()
    await page.getByRole('button', { name: 'A. Bumi', exact: true }).click()
    await expect(page.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
  })

  test('thirty simultaneous HTTP participants receive consistent scores and private reports', async ({ request }) => {
    test.setTimeout(90000)
    const room = await create(request)
    const roles = Array.from({ length: 30 }, (_, index) => 'student' + (index + 1))
    const joinedAt = Date.now()
    await Promise.all(roles.map(role => call(request, role, '/join', { pin: room.pin, command_id: randomUUID() })))
    const ready = await call(request, 'teacher', '/' + room.id + '/snapshot')
    expect(ready.participants).toHaveLength(30)
    await call(request, 'teacher', '/' + room.id + '/commands', { command_id: randomUUID(), sequence: ready.sequence, action: 'start' })
    await expect.poll(async () => (await call(request, 'teacher', '/' + room.id + '/snapshot')).round_phase, { timeout: 10000 }).toBe('answering')
    const began = Date.now()
    const durations = await Promise.all(roles.map(async role => {
      const start = Date.now()
      await call(request, role, '/' + room.id + '/answers', { command_id: randomUUID(), round: 0, choice: 0 })
      return Date.now() - start
    }))
    const snapshot = await call(request, 'teacher', '/' + room.id + '/snapshot')
    expect(snapshot.answered_count).toBe(30)
    await call(request, 'teacher', '/' + room.id + '/commands', { command_id: randomUUID(), sequence: snapshot.sequence, action: 'end' })
    const results = await request.get(fixture!.api + '/api/v1/utiplay/rooms/' + room.id + '/results', { headers: { Authorization: 'Bearer ' + fixture!.tokens.student1 } })
    expect(results.ok()).toBe(true)
    expect((await results.json()).data.records).toHaveLength(1)
    console.log('Live 30 participant local HTTP evidence:', JSON.stringify({ join_and_countdown_ms: began - joinedAt, answer_batch_ms: Date.now() - began, p95_answer_ms: durations.sort((a, b) => a - b)[28], errors: 0, database: 'isolated SQLite', server: 'local PHP development server' }))
  })
})

for (const [mode, label] of [['live-quiz', 'Live Quiz'], ['battle-royale', 'Battle Royale'], ['boss-raid', 'Boss Raid']] as const) for (const role of ['host', 'participant'] as const) for (const [width, height] of [[320, 568], [568, 320]]) test(`long questions and six choices fit ${mode} ${role} at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await mockUi(page)
  const text = 'Kalimat panjang untuk memastikan soal dan pilihan tetap bisa dibaca secara lengkap. '
  const snapshot: LiveSnapshot = {
    id: 'layout-fixture', pin: 'L123456', mode, ruleset: mode + '.v1', title: 'Materi panjang', role,
    status: 'active', round_phase: 'answering', round: 0, count: 1, sequence: 1, server_now: Date.now(), deadline: Date.now() + 60000, remaining_ms: null, capacity: 30,
    participants: [{ id: 'one', name: 'Peserta dengan nama yang panjang', score: 0, rank: mode === 'boss-raid' ? undefined : 1, answered: false, is_me: role === 'participant', lives: 3, eliminated: false, contribution: 0 }], answered_count: 0,
    class_state: mode === 'live-quiz' ? null : { settled_round: -1, target: mode === 'boss-raid' ? 1 : null, damage: 0 },
    me: role === 'host' ? null : { id: 'one', answered: false, choice: null, result: null },
    question: { title: 'Panjang', prompt: text.repeat(6), type: 'multiple-choice', seconds: 60, options: Array.from({ length: 6 }, (_, index) => `Pilihan ${index + 1}: ` + text.repeat(2)) },
  }
  await page.route(API + '/api/v1/utiplay/rooms/layout-fixture/snapshot*', route => route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=live-arena&room=layout-fixture')
  const arena = page.getByRole('region', { name: 'Arena ' + label, exact: true })
  await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true }).getByRole('button')).toHaveCount(6)
  await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1 && Array.from(root.querySelectorAll('.live-options button')).every(button => button.scrollHeight <= button.clientHeight + 1))).toBe(true)
  if (role === 'participant') {
    await expect(page.locator('.live-question h1')).toHaveText(snapshot.question!.prompt)
    for (const text of await page.locator('.live-question h1, .live-choice-label strong').all()) {
      expect(await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(15)
    }
    await expect(page.getByRole('button', { name: 'Baca soal lengkap' })).toHaveCount(0)
  } else {
    await page.getByRole('button', { name: 'Baca soal lengkap', exact: true }).click()
    const detail = page.getByRole('dialog', { name: 'Soal dan pembahasan', exact: true })
    await expect(detail).toContainText(snapshot.question!.prompt)
    await expect(detail.getByRole('listitem')).toHaveCount(6)
    await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  }
  await expect(page.getByRole('group', { name: 'Pilihan jawaban', exact: true }).getByRole('button')).toHaveCount(6)
})
