import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { LiveSnapshot } from '../src/services/live-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; battle_pack_id: string; class_pack_id: string; tokens: Record<string, string> }
const fixture = process.env.LIVE_API_FIXTURE ? JSON.parse(readFileSync(process.env.LIVE_API_FIXTURE, 'utf8')) as Fixture : null
async function connect(page: Page, role: string) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens[role] } }))
}
function options(role: string, data?: unknown) { return { headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' }, data } }
async function call(request: APIRequestContext, role: string, path: string, data?: unknown) {
  const url = fixture!.api + '/api/v1/utiplay/rooms' + path
  const response = data === undefined ? await request.get(url, options(role)) : await request.post(url, options(role, data))
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as LiveSnapshot
}
async function command(request: APIRequestContext, role: string, id: string, action: string) {
  const room = await call(request, role, '/' + id + '/snapshot')
  return call(request, role, '/' + id + '/commands', { action, sequence: room.sequence, command_id: randomUUID() })
}
async function publicSetup(page: Page, level = 'standard') {
  await page.goto('/?game=battle')
  await page.getByRole('button', { name: 'Cari lawan publik', exact: true }).click()
  await page.getByLabel('Paket Battle publik', { exact: true }).selectOption(fixture!.battle_pack_id)
  await page.getByLabel('Tingkat tantangan', { exact: true }).selectOption(level)
}

test.describe('Public Battle, Royale and Raid through the isolated API', () => {
  test.skip(!fixture, 'Requires LIVE_API_FIXTURE and isolated API.')
  test('two accounts discover an open challenge, finish the Battle and rematch privately', async ({ page, browser }) => {
    test.setTimeout(90000)
    await connect(page, 'student7')
    await publicSetup(page)
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.locator('.battle-public').evaluate(root => root.scrollWidth <= root.clientWidth + 1)).toBe(true)
    }
    await page.screenshot({ path: 'test-results/battle-public-lobby.png', fullPage: true })
    await page.getByRole('button', { name: 'Pasang tantangan', exact: true }).click()
    await expect(page.getByText('Tantangan publik · Menunggu pemain menerima tantangan.', { exact: true })).toBeVisible()
    const id = new URL(page.url()).searchParams.get('room')!
    const context = await browser.newContext()
    try {
      const rival = await context.newPage()
      await connect(rival, 'student8')
      await publicSetup(rival)
      await rival.getByRole('listitem').filter({ hasText: 'Peserta Live 7' }).getByRole('button', { name: 'Terima tantangan', exact: true }).click()
      await expect(rival.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Peserta (2/2)', exact: true })).toBeVisible({ timeout: 10000 })
      await expect(page.getByRole('button', { name: 'Batalkan room', exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: 'Saya siap', exact: true }).click()
      await rival.getByRole('button', { name: 'Saya siap', exact: true }).click()
      for (const names of [['A. Bumi', 'B. Mars'], ['Salah', 'Benar'], ['A. Ikon', 'B. Buku']]) {
        await expect(page.getByRole('button', { name: names[0], exact: true })).toBeEnabled({ timeout: 12000 })
        await expect(rival.getByRole('button', { name: names[1], exact: true })).toBeEnabled()
        await page.getByRole('button', { name: names[0], exact: true }).click()
        await rival.getByRole('button', { name: names[1], exact: true }).click()
        await expect(page.getByRole('button', { name: /Jawaban benar/ })).toHaveCount(1, { timeout: 10000 })
      }
      await expect(page.getByRole('heading', { name: 'Kamu menang!', exact: true })).toBeVisible({ timeout: 10000 })
      await expect(rival.getByRole('heading', { name: 'Lawan menang', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Rematch', exact: true }).click()
      await rival.getByRole('button', { name: 'Rematch', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      await expect(rival.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      const next = new URL(page.url()).searchParams.get('room')!
      expect(next).not.toBe(id)
      expect(new URL(rival.url()).searchParams.get('room')).toBe(next)
      await expect(page.getByRole('button', { name: 'Saya siap', exact: true })).toBeVisible()
    } finally { await context.close() }
  })

  test('automatic search waits honestly, matches another account, and can leave before readiness', async ({ page, browser }) => {
    test.setTimeout(60000)
    await connect(page, 'student9')
    await publicSetup(page, 'easy')
    await page.getByRole('button', { name: 'Cari lawan otomatis', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Belum ada lawan yang cocok.' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Daftar peserta' })).toContainText('Menunggu lawan')
    const id = new URL(page.url()).searchParams.get('room')
    await page.reload()
    await expect(page.getByRole('list', { name: 'Daftar peserta' })).toContainText('Menunggu lawan')
    const context = await browser.newContext()
    try {
      const rival = await context.newPage()
      await connect(rival, 'student10')
      await publicSetup(rival, 'easy')
      await rival.getByRole('button', { name: 'Cari lawan otomatis', exact: true }).click()
      await expect(rival.getByRole('heading', { name: 'Lobby Battle', exact: true })).toBeVisible()
      expect(new URL(rival.url()).searchParams.get('room')).toBe(id)
      await expect(page.locator('.live-participants li')).toHaveCount(2)
      await rival.getByRole('button', { name: 'Tinggalkan lobby', exact: true }).click()
      await rival.getByRole('dialog').getByRole('button', { name: 'Tinggalkan lobby', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Sesi dibatalkan', exact: true })).toBeVisible()
    } finally { await context.close() }
  })

  test('simultaneous public accepts and cancellation have one server decision', async ({ request }) => {
    const room = await call(request, 'student11', '', { mode: 'battle-public', pack_id: fixture!.battle_pack_id, version: 1, capacity: 2, lobby_kind: 'open', match_level: 'hard', command_id: randomUUID() })
    const responses = await Promise.all(['student12', 'student13', 'student14'].map(role => request.post(fixture!.api + '/api/v1/utiplay/rooms/' + room.id + '/accept', options(role, { command_id: randomUUID() }))))
    expect(responses.map(response => response.status()).sort()).toEqual([200, 409, 409])
    const state = await call(request, 'student11', '/' + room.id + '/snapshot')
    expect(state.participants).toHaveLength(2)
    await command(request, 'student11', room.id, 'leave')
    const race = await call(request, 'student11', '', { mode: 'battle-public', pack_id: fixture!.battle_pack_id, version: 1, capacity: 2, lobby_kind: 'open', match_level: 'hard', command_id: randomUUID() })
    const decisions = await Promise.all([
      request.post(fixture!.api + '/api/v1/utiplay/rooms/' + race.id + '/commands', options('student11', { action: 'cancel', sequence: race.sequence, command_id: randomUUID() })),
      request.post(fixture!.api + '/api/v1/utiplay/rooms/' + race.id + '/accept', options('student15', { command_id: randomUUID() })),
    ])
    expect(decisions.map(response => response.status()).sort()).toEqual([200, 409])
    const settled = await call(request, 'student11', '/' + race.id + '/snapshot')
    if (settled.status === 'lobby') await command(request, 'student11', race.id, 'leave')
  })

  for (const mode of ['battle-royale', 'boss-raid'] as const) test(`${mode} settles thirty simultaneous answers once`, async ({ request }) => {
    test.setTimeout(120000)
    const room = await call(request, 'teacher', '', { mode, pack_id: fixture!.class_pack_id, version: 1, capacity: 30, command_id: randomUUID() })
    const roles = Array.from({ length: 30 }, (_, index) => 'student' + (index + 1))
    await Promise.all(roles.map(role => call(request, role, '/join', { pin: room.pin, command_id: randomUUID() })))
    await command(request, 'teacher', room.id, 'start')
    await expect.poll(async () => (await call(request, 'student1', '/' + room.id + '/snapshot')).status).toBe('active')
    const timings: number[] = []
    await Promise.all(roles.map(async (role, index) => {
      const start = Date.now()
      await call(request, role, '/' + room.id + '/answers', { round: 0, choice: index < 15 ? 0 : 1, command_id: randomUUID() })
      timings.push(Date.now() - start)
    }))
    await command(request, 'teacher', room.id, 'lock')
    const state = await command(request, 'teacher', room.id, 'reveal')
    expect(state.participants).toHaveLength(30)
    if (mode === 'battle-royale') {
      expect(state.participants.filter(player => player.lives === 3)).toHaveLength(15)
      expect(state.participants.filter(player => player.lives === 2)).toHaveLength(15)
    } else {
      expect(state.class_state?.target).toBe(108)
      expect(state.class_state?.damage).toBe(15)
      expect(state.participants.filter(player => player.contribution === 1)).toHaveLength(15)
    }
    await command(request, 'teacher', room.id, 'end')
    timings.sort((a, b) => a - b)
    console.log(mode + ' local HTTP:', JSON.stringify({ participants: 30, p95_answer_ms: timings[Math.ceil(timings.length * 0.95) - 1], errors: 0, server: 'single PHP development server', database: 'isolated SQLite' }))
  })

  test('Royale eliminates once, preserves practice after reload, and produces a competitive recap', async ({ page, browser, request }) => {
    test.setTimeout(150000)
    await connect(page, 'teacher')
    await page.goto('/?game=live-arena')
    await page.getByRole('button', { name: 'Battle Royale', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.class_pack_id)
    await page.getByRole('button', { name: 'Buat room private', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Battle Royale', exact: true })).toBeVisible()
    const id = new URL(page.url()).searchParams.get('room')!
    const pin = await page.locator('.live-pin-display').innerText()
    const context = await browser.newContext()
    try {
      const student = await context.newPage()
      await student.setViewportSize({ width: 320, height: 568 })
      await connect(student, 'student1')
      await student.goto('/?view=join&pin=' + pin)
      await student.getByRole('button', { name: 'Gabung Live Arena', exact: true }).click()
      for (const role of ['student2', 'student3']) await call(request, role, '/join', { pin, command_id: randomUUID() })
      await expect(page.getByRole('heading', { name: 'Peserta (3/30)', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Mulai Battle Royale', exact: true }).click()
      const correct = ['A. Bumi', 'Salah', 'A. Ikon']
      const wrong = ['B. Mars', 'Benar', 'B. Buku']
      for (let round = 0; round < 6; round++) {
        const answer = round < 3 ? wrong[round % 3] : correct[round % 3]
        await expect(student.getByRole('button', { name: answer, exact: true })).toBeEnabled({ timeout: 10000 })
        if (round === 0) {
          for (const [width, height] of [[320, 568], [568, 320], [390, 844]]) {
            await student.setViewportSize({ width, height })
            const arena = student.getByRole('region', { name: 'Arena Battle Royale', exact: true })
            expect(await arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
          }
          await student.setViewportSize({ width: 320, height: 568 })
          await student.screenshot({ path: 'test-results/royale-active.png' })
          await page.getByRole('button', { name: 'Jeda ronde', exact: true }).click()
          await expect(student.getByRole('button', { name: answer, exact: true })).toBeDisabled()
          await page.getByRole('button', { name: 'Lanjutkan ronde', exact: true }).click()
        }
        await student.getByRole('button', { name: answer, exact: true }).click()
        await expect(student.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
        for (const role of ['student2', 'student3']) await call(request, role, '/' + id + '/answers', { round, choice: round % 3 === 1 ? false : 0, command_id: randomUUID() })
        await expect(page.getByRole('button', { name: 'Peserta · 3/3', exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'Kunci jawaban peserta', exact: true }).click()
        await page.getByRole('button', { name: 'Buka pembahasan', exact: true }).click()
        if (round === 2) {
          await expect(student.getByRole('status').filter({ hasText: 'Mode latihan · 0 nyawa' })).toBeVisible()
          await student.reload()
          await expect(student.getByRole('status').filter({ hasText: 'Mode latihan · 0 nyawa' })).toBeVisible()
        }
        if (round === 3) await expect(student.getByRole('status').filter({ hasText: /poin latihan$/ })).toBeVisible()
        await page.getByRole('button', { name: round === 5 ? 'Lihat hasil sesi' : 'Lanjut soal', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: 'Hasil Battle Royale', exact: true })).toBeVisible()
      await expect(student.getByRole('table').getByRole('row')).toHaveCount(2)
      await expect(student.getByRole('table')).toContainText('0/3')
      await expect(student.getByRole('table').getByRole('row').nth(1).getByRole('cell').nth(3)).toHaveText('0')
      await page.screenshot({ path: 'test-results/royale-results.png', fullPage: true })
    } finally { await context.close() }
  })

  for (const win of [true, false]) test(`Boss Raid records a shared ${win ? 'win' : 'loss'} without a versus podium`, async ({ page, browser, request }) => {
    test.setTimeout(120000)
    await connect(page, 'teacher')
    await page.goto('/?game=live-arena')
    await page.getByRole('button', { name: 'Boss Raid', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.class_pack_id)
    await page.getByRole('button', { name: 'Buat room private', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Boss Raid', exact: true })).toBeVisible()
    const id = new URL(page.url()).searchParams.get('room')!
    const pin = await page.locator('.live-pin-display').innerText()
    const context = await browser.newContext()
    try {
      const student = await context.newPage()
      await connect(student, 'student4')
      await student.setViewportSize({ width: 320, height: 568 })
      await student.goto('/?view=join&pin=' + pin)
      await student.getByRole('button', { name: 'Gabung Live Arena', exact: true }).click()
      await call(request, 'student5', '/join', { pin, command_id: randomUUID() })
      await expect(page.getByRole('heading', { name: 'Peserta (2/30)', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Mulai Boss Raid', exact: true }).click()
      await expect(student.getByRole('status', { name: 'Status boss', exact: true })).toContainText('8/8')
      for (let round = 0; round < (win ? 4 : 1); round++) {
        const answers = win ? ['A. Bumi', 'Salah', 'A. Ikon'] : ['B. Mars', 'Benar', 'B. Buku']
        await expect(student.getByRole('button', { name: answers[round % 3], exact: true })).toBeEnabled({ timeout: 10000 })
        if (round === 0) {
          for (const [width, height] of [[320, 568], [568, 320], [390, 844]]) {
            await student.setViewportSize({ width, height })
            const arena = student.getByRole('region', { name: 'Arena Boss Raid', exact: true })
            expect(await arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
          }
          await student.setViewportSize({ width: 320, height: 568 })
          await student.screenshot({ path: 'test-results/boss-active.png' })
        }
        await student.getByRole('button', { name: answers[round % 3], exact: true }).click()
        await expect(student.getByText('Jawaban diterima. Menunggu guru membuka pembahasan.', { exact: true })).toBeVisible()
        await call(request, 'student5', '/' + id + '/answers', { round, choice: round % 3 === 1 ? !win : win ? 0 : 1, command_id: randomUUID() })
        await expect(page.getByRole('button', { name: 'Peserta · 2/2', exact: true })).toBeVisible()
        await page.getByRole('button', { name: 'Kunci jawaban peserta', exact: true }).click()
        await page.getByRole('button', { name: 'Buka pembahasan', exact: true }).click()
        if (win && round < 3) await page.getByRole('button', { name: 'Lanjut soal', exact: true }).click()
      }
      if (!win) {
        await page.getByRole('button', { name: 'Akhiri sesi', exact: true }).click()
        await page.getByRole('dialog').getByRole('button', { name: 'Akhiri sesi', exact: true }).click()
      }
      await expect(page.getByRole('heading', { name: win ? 'Kelas menang!' : 'Boss bertahan', exact: true })).toBeVisible()
      await expect(student.getByRole('heading', { name: win ? 'Kelas menang!' : 'Boss bertahan', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Podium sesi', exact: true })).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Kontribusi kelas', exact: true })).toBeVisible()
      await expect(page.locator('.live-podium')).not.toContainText('#')
      await expect(student.getByRole('table').getByRole('row')).toHaveCount(2)
      await page.screenshot({ path: `test-results/boss-${win ? 'win' : 'loss'}.png`, fullPage: true })
      if (win) {
        for (const width of [320, 390]) {
          await page.setViewportSize({ width, height: 844 })
          expect(await page.locator('.live-width').evaluate(root => root.scrollWidth <= root.clientWidth + 1)).toBe(true)
        }
        await page.screenshot({ path: 'test-results/boss-win-mobile.png', fullPage: true })
      }
    } finally { await context.close() }
  })
})
