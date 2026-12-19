import { expect, test, type Page, type APIRequestContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { LiveSnapshot } from '../src/services/live-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
type Fixture = { api: string; race_pack_id: string; tokens: Record<string, string> }
const fixture = process.env.LIVE_API_FIXTURE ? JSON.parse(readFileSync(process.env.LIVE_API_FIXTURE, 'utf8')) as Fixture : null
async function connect(page: Page, role: string) {
  await page.route(API + '/**', route => route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens[role] } }))
}
async function call(request: APIRequestContext, role: string, path: string, data?: unknown) {
  const options = { timeout: 90_000, headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' }, data }
  const response = data === undefined ? await request.get(fixture!.api + '/api/v1/utiplay/rooms' + path, options) : await request.post(fixture!.api + '/api/v1/utiplay/rooms' + path, options)
  expect(response.ok(), await response.text()).toBe(true)
  return (await response.json()).data as LiveSnapshot
}
async function create(request: APIRequestContext) {
  return call(request, 'teacher', '', { mode: 'arcade-race', pack_id: fixture!.race_pack_id, version: 1, capacity: 30, race_seconds: 300, command_id: randomUUID() })
}
async function findWord(page: Page, word: string) {
  const [first, last] = await page.locator('.ws-board').evaluate((root, target) => {
    const cells = Array.from(root.querySelectorAll('[data-ws-cell]'))
    const size = Math.sqrt(cells.length)
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, 1], [-1, -1]]) {
      const path = Array.from(target, (_, at) => ({ row: r + dr * at, col: c + dc * at }))
      if (path.every((cell, at) => cell.row >= 0 && cell.col >= 0 && cell.row < size && cell.col < size && cells[cell.row * size + cell.col].textContent === target[at])) return [path[0], path[path.length - 1]]
    }
    throw new Error('Word missing from visible grid: ' + target)
  }, word)
  await page.locator(`[data-ws-cell="${first.row}:${first.col}"]`).click()
  await page.locator(`[data-ws-cell="${last.row}:${last.col}"]`).click()
}
async function memory(page: Page) {
  const known = new Map<number, string>()
  const partner: Record<string, string> = { Cat: 'Kucing', Kucing: 'Cat', Dog: 'Anjing', Anjing: 'Dog' }
  for (let turn = 0; turn < 8 && await page.locator('.am-memory-card').count(); turn++) {
    const closed = await page.locator('.am-memory-card').evaluateAll(nodes => nodes.map((node, index) => node.classList.contains('is-matched') ? -1 : index).filter(index => index >= 0))
    if (!closed.length) break
    const first = closed[0]
    const card = page.locator('.am-memory-card').nth(first)
    await card.click()
    await expect(card).toHaveAttribute('aria-label', new RegExp(`^Kartu ${first + 1}:`))
    known.set(first, (await card.getAttribute('aria-label'))!.split(': ')[1])
    const second = closed.find(at => at !== first && known.get(at) === partner[known.get(first)!]) ?? closed.find(at => at !== first && !known.has(at)) ?? closed.find(at => at !== first)!
    const other = page.locator('.am-memory-card').nth(second)
    const [response] = await Promise.all([page.waitForResponse(value => value.request().method() === 'POST' && value.url().endsWith('/race')), other.click()])
    expect(response.ok()).toBe(true)
    // Read the same revealed payload as the browser; interval polling can miss a 900 ms mismatch.
    const next = (await response.json()).data as LiveSnapshot
    if (next.race?.phase === 'round-result') return
    const revealed = next.race!.deck[second]
    expect(revealed.text).not.toBe('')
    expect(next.race!.opened.includes(second) || next.race!.found.includes(revealed.pairId)).toBe(true)
    known.set(second, revealed.text)
    await expect(page.locator('.am-memory-card.is-open:not(.is-matched)')).toHaveCount(0)
  }
}

test.describe('Arcade Race through the isolated API', () => {
  test.skip(!fixture, 'Requires LIVE_API_FIXTURE and isolated API.')
  test('the host lobby keeps its roster and recovers automatically from an interrupted snapshot', async ({ page, request }) => {
    test.setTimeout(45000)
    const room = await create(request)
    await call(request, 'student1', '/join', { pin: room.pin, command_id: randomUUID() })
    await connect(page, 'teacher')
    const snapshotUrl = API + '/api/v1/utiplay/rooms/' + room.id + '/snapshot'
    let interrupted = false
    let failures = 0
    await page.route(snapshotUrl + '*', async route => {
      if (interrupted) {
        failures++
        await route.abort('connectionrefused')
        return
      }
      await route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.teacher } })
    })
    await page.goto('/?game=live-arena&room=' + room.id)
    const start = page.getByRole('button', { name: 'Mulai Arcade Race' })
    const roster = page.getByRole('heading', { name: 'Peserta (1/30)' })
    await expect(roster).toBeVisible({ timeout: 15000 })
    await expect(start).toBeEnabled()

    interrupted = true
    await expect(page.getByRole('button', { name: 'Hubungkan ulang', exact: true })).toBeVisible()
    expect(failures).toBe(1)
    await expect(roster).toBeVisible()
    await expect(start).toBeDisabled()

    const recovered = page.waitForResponse(response => response.url().includes('/' + room.id + '/snapshot?after_sequence=') && response.status() === 204)
    interrupted = false
    await recovered
    await expect(start).toBeEnabled()
    await start.click()
    await expect(page.getByRole('heading', { name: /^(Bersiap untuk balapan|Pantau Arcade Race)$/ })).toBeVisible({ timeout: 10000 })
  })

  test('a room created for 100 racers fills, preserves rejoin and gives everyone a consistent podium', async ({ page, request }) => {
    test.setTimeout(180_000)
    const capacity = 100
    const roles = Array.from({ length: capacity }, (_, index) => 'student' + (index + 1))
    await connect(page, 'teacher')
    await page.goto('/?game=live-arena')
    await page.getByRole('button', { name: 'Arcade Race', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.race_pack_id)
    await page.getByLabel('Batas peserta', { exact: true }).fill('100')
    await expect(page.getByLabel('Batas peserta', { exact: true })).toHaveValue('100')
    const [created] = await Promise.all([
      page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/v1/utiplay/rooms')),
      page.getByRole('button', { name: 'Buat room private', exact: true }).click(),
    ])
    expect(created.status()).toBe(201)
    const room = (await created.json()).data as LiveSnapshot
    expect(room.capacity).toBe(capacity)
    const join = (role: string) => call(request, role, '/join', { pin: room.pin, command_id: randomUUID() })
    await Promise.all(roles.map(join))
    await expect(page.getByRole('heading', { name: 'Peserta (100/100)', exact: true })).toBeVisible()
    const overflow = await request.post(fixture!.api + '/api/v1/utiplay/rooms/join', {
      headers: { Authorization: 'Bearer ' + fixture!.tokens.student101, Accept: 'application/json' },
      data: { pin: room.pin, command_id: randomUUID() },
    })
    expect(overflow.status()).toBe(409)
    expect((await overflow.json()).message).toBe('Room sudah penuh.')
    await page.close()
    const ready = await call(request, 'teacher', '/' + room.id + '/snapshot')
    await call(request, 'teacher', '/' + room.id + '/commands', { action: 'start', sequence: ready.sequence, command_id: randomUUID() })
    await expect.poll(async () => (await call(request, 'student1', '/' + room.id + '/snapshot')).status).toBe('active')
    const positions = await call(request, 'student1', '/' + room.id + '/snapshot')
    const grid = positions.race!.puzzle!.grid
    const target = 'GALAKSI'
    let ends: { row: number; col: number }[] = []
    for (let row = 0; row < grid.length; row++) for (let col = 0; col < grid.length; col++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const path = Array.from(target, (_, at) => ({ row: row + dr * at, col: col + dc * at }))
      if (path.every((cell, at) => grid[cell.row]?.[cell.col] === target[at])) ends = [path[0], path[path.length - 1]]
    }
    expect(ends).toHaveLength(2)
    const latencies: number[] = []
    await Promise.all(roles.map(async role => {
      const start = Date.now()
      const state = await call(request, role, '/' + room.id + '/race', { command_id: randomUUID(), sequence: 1, round: 0, action: 'challenge', command: { kind: 'word', start: ends[0], end: ends[1] } })
      expect(state.race!.found).toEqual([target])
      latencies.push(Date.now() - start)
    }))
    const rejoined = await join('student1')
    expect(rejoined.me?.id).toBe(positions.me?.id)
    expect(rejoined.race!.found).toEqual([target])
    expect(rejoined.participants).toHaveLength(capacity)
    const host = await call(request, 'teacher', '/' + room.id + '/snapshot')
    const ended = await call(request, 'teacher', '/' + room.id + '/commands', { action: 'end', sequence: host.sequence, command_id: randomUUID() })
    expect(ended.participants).toHaveLength(capacity)
    expect(ended.participants.every(person => person.score === 33 && person.rank === 1 && person.finished)).toBe(true)
    for (const [role, count] of [['teacher', capacity], ['student1', 1]] as const) {
      const report = await request.get(fixture!.api + '/api/v1/utiplay/rooms/' + room.id + '/results', {
        headers: { Authorization: 'Bearer ' + fixture!.tokens[role], Accept: 'application/json' },
      })
      expect(report.ok()).toBe(true)
      expect((await report.json()).data.records).toHaveLength(count)
    }
    latencies.sort((a, b) => a - b)
    console.log('Race local HTTP evidence:', JSON.stringify({ participants: capacity, p95_answer_ms: latencies[Math.ceil(latencies.length * 0.95) - 1], errors: 0, server: 'single local PHP server', database: 'isolated SQLite' }))
  })
  test('teacher starts a private ten-type race; a fast member finishes independently, refreshes, and sees the session report', async ({ page, browser }) => {
    test.setTimeout(180000)
    await connect(page, 'teacher')
    await page.goto('/?game=live-arena')
    await page.getByRole('button', { name: 'Arcade Race', exact: true }).click()
    await page.getByLabel('Paket soal', { exact: true }).selectOption(fixture!.race_pack_id)
    await page.getByRole('button', { name: 'Buat room private', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Lobby Arcade Race', exact: true })).toBeVisible()
    const pin = await page.locator('.live-pin-display').innerText()
    const contexts = await Promise.all([browser.newContext(), browser.newContext()])
    try {
      const fast = await contexts[0].newPage(), slow = await contexts[1].newPage()
      await fast.setViewportSize({ width: 390, height: 844 })
      for (const [index, student] of [fast, slow].entries()) {
        await connect(student, 'student' + (index + 1))
        await student.goto('/?view=join&pin=' + pin)
        await student.getByRole('button', { name: 'Gabung Live Arena', exact: true }).click()
        await expect(student.getByRole('heading', { name: 'Lobby Arcade Race', exact: true })).toBeVisible({ timeout: 20000 })
      }
      await expect(page.getByRole('heading', { name: 'Peserta (2/30)', exact: true })).toBeVisible({ timeout: 18000 })
      await page.getByRole('button', { name: 'Mulai Arcade Race', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Pantau Arcade Race', exact: true })).toBeVisible({ timeout: 18000 })
      await expect(page.getByRole('timer')).toBeVisible()
      await page.getByRole('button', { name: 'PIN & QR', exact: false }).click()
      const share = page.getByRole('dialog', { name: 'PIN & QR Arcade Race' })
      await expect(share.getByLabel('Tautan peserta')).toHaveValue(new RegExp('/join\\?pin=' + pin))
      await share.getByRole('button', { name: 'Tutup detail' }).click()
      await slow.goto('/')
      await slow.getByRole('link', { name: /Lanjutkan Arcade Race/ }).click()
      await expect(slow.locator('.ws-board')).toBeVisible({ timeout: 15000 })
      const types = ['word-search', 'memory', 'multiple-choice', 'image-quiz', 'true-false', 'audio-quiz', 'matching', 'scramble', 'fill', 'grouping', 'ordering', 'hotspot']
      for (const type of types) {
        const arena = fast.locator('.arcade-play.ap-type-' + type)
        await expect(arena).toBeVisible({ timeout: 12000 })
        await expect(arena.locator('fieldset')).toBeEnabled()
        expect(await arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
        await fast.screenshot({ path: `test-results/race-${type}.png` })
        for (const [width, height] of [[320, 568], [568, 320]]) {
          await fast.setViewportSize({ width, height })
          await expect.poll(() => arena.evaluate(root => root.scrollWidth <= root.clientWidth + 1 && root.scrollHeight <= root.clientHeight + 1)).toBe(true)
        }
        await fast.setViewportSize({ width: 390, height: 844 })
        if (type === 'word-search') {
          for (const word of ['GALAKSI', 'PLANET', 'BINTANG']) {
            await findWord(fast, word)
            if (word !== 'BINTANG') await expect(fast.getByRole('listitem').filter({ hasText: word })).toContainText('Ditemukan')
          }
        } else if (type === 'memory') await memory(fast)
        else if (type === 'multiple-choice') {
          await fast.reload()
          await fast.getByRole('button', { name: /Bumi/ }).click()
        } else if (type === 'image-quiz') {
          await expect.poll(() => fast.locator('.am-quiz-image > img').evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
          await fast.getByRole('button', { name: /Ikon/ }).click()
        } else if (type === 'true-false') await fast.getByRole('button', { name: 'Salah (False)', exact: true }).click()
        else if (type === 'audio-quiz') {
          await expect.poll(() => fast.locator('audio').evaluate((node: HTMLAudioElement) => node.readyState)).toBeGreaterThan(0)
          await fast.getByRole('button', { name: /Satu/ }).click()
        } else if (type === 'matching') {
          for (const [left, right] of [['One', 'Satu'], ['Two', 'Dua']]) {
            await fast.getByRole('group', { name: 'Sisi kiri', exact: true }).getByRole('button', { name: left, exact: true }).click()
            await fast.getByRole('group', { name: 'Sisi kanan', exact: true }).getByRole('button', { name: right, exact: true }).click()
            if (left === 'One') await expect(fast.getByRole('group', { name: 'Sisi kiri', exact: true }).getByRole('button', { name: left, exact: true })).toBeDisabled()
          }
        } else if (type === 'scramble') {
          for (const token of ['I', 'like', 'school']) {
            const bank = fast.getByRole('group', { name: 'Bank kata susun kalimat', exact: true })
            await bank.getByRole('button', { name: token, exact: true }).click()
            if (token !== 'school') await expect(fast.getByRole('button', { name: 'Kembalikan kata ' + token, exact: true })).toBeVisible()
          }
        } else if (type === 'fill') {
          await fast.getByRole('button', { name: 'Isian 1, kosong', exact: true }).click()
          await fast.getByRole('group', { name: 'Bank kata isian', exact: true }).getByRole('button', { name: 'go', exact: true }).click()
          await expect(fast.getByRole('button', { name: 'Isian 1: go', exact: true })).toBeVisible()
          await fast.getByRole('button', { name: 'Isian 2, kosong', exact: true }).click()
          await fast.getByRole('group', { name: 'Bank kata isian', exact: true }).getByRole('button', { name: 'school', exact: true }).click()
        } else if (type === 'grouping') {
          for (const [item, group] of [['Apel', 'Buah'], ['Kucing', 'Hewan']]) {
            await fast.getByRole('group', { name: 'Bank item', exact: true }).getByRole('button', { name: item, exact: true }).click()
            await fast.getByRole('button', { name: 'Taruh di ' + group, exact: true }).click()
            if (item === 'Apel') await expect(fast.getByRole('group', { name: 'Bank item', exact: true }).getByRole('button', { name: item, exact: true })).toHaveCount(0)
          }
        } else if (type === 'ordering') {
          const bank = fast.getByRole('group', { name: 'Bank item urutan', exact: true })
          for (const item of ['Satu', 'Dua', 'Tiga']) {
            await bank.getByRole('button', { name: 'Tambahkan ' + item, exact: true }).click()
            if (item !== 'Tiga') await expect(fast.getByRole('button', { name: `Urutan 1: ${item}, sudah benar`, exact: true })).toBeVisible()
          }
        } else if (type === 'hotspot') {
          await expect.poll(() => fast.locator('.am-hotspot-canvas img').evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
          const bank = fast.getByRole('group', { name: 'Bank label diagram', exact: true })
          for (const [label, spot] of [['Utara', 1], ['Selatan', 2]] as const) {
            await bank.getByRole('button', { name: label, exact: true }).click()
            await fast.getByRole('button', { name: new RegExp(`^Titik ${spot}\\b`) }).click()
          }
          await expect(fast.getByRole('button', { name: /^Titik 1: Utara, sudah benar$/ })).toBeVisible()
        }
      }
      await expect(fast.getByRole('heading', { name: 'Putaranmu selesai', exact: true })).toBeVisible({ timeout: 10000 })
      await expect(page.getByRole('heading', { name: 'Papan peringkat', exact: true })).toBeVisible()
      await expect(page.getByRole('list', { name: 'Daftar peringkat sementara' })).toContainText('12/12 soal')
      await fast.reload()
      await expect(fast.getByRole('heading', { name: 'Putaranmu selesai', exact: true })).toBeVisible({ timeout: 18000 })
      await page.getByRole('button', { name: 'Akhiri sesi', exact: true }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Akhiri sesi', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Podium Arcade Race', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Buka rekap kelas', exact: true }).click()
      await expect(fast.getByRole('table')).toContainText('12/12')
      await expect(page.getByRole('table').getByRole('row')).toHaveCount(3)
      await expect(slow.getByRole('table').getByRole('row')).toHaveCount(2)
      await page.screenshot({ path: 'test-results/race-results.png', fullPage: true })
    } finally { await Promise.all(contexts.map(context => context.close())) }
  })

  test('accepted Race action retries once after its response is lost', async ({ page, request }) => {
    const room = await create(request)
    await call(request, 'student1', '/join', { pin: room.pin, command_id: randomUUID() })
    const state = await call(request, 'teacher', '/' + room.id + '/snapshot')
    await call(request, 'teacher', '/' + room.id + '/commands', { action: 'start', sequence: state.sequence, command_id: randomUUID() })
    await connect(page, 'student1')
    let lost = false
    await page.route(API + '/api/v1/utiplay/rooms/' + room.id + '/race', async route => {
      if (!lost) {
        lost = true
        const response = await route.fetch({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.student1 } })
        expect(response.ok()).toBe(true)
        await route.abort('failed')
      } else await route.continue({ url: route.request().url().replace(API, fixture!.api), headers: { ...route.request().headers(), Authorization: 'Bearer ' + fixture!.tokens.student1 } })
    })
    await page.goto('/?game=live-arena&room=' + room.id)
    await expect(page.locator('.ws-board')).toBeVisible({ timeout: 10000 })
    await findWord(page, 'GALAKSI')
    await expect(page.getByRole('listitem').filter({ hasText: 'GALAKSI' })).toContainText('Ditemukan')
    await expect(page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toHaveCount(0)
    const latest = await call(request, 'student1', '/' + room.id + '/snapshot')
    expect(latest.race?.found).toEqual(['GALAKSI'])
  })
})
