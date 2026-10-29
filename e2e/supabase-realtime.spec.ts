import { expect, test, type Page, type BrowserContext } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { mockUi } from './fixtures/studio'
import { RealtimeClient } from '@supabase/realtime-js'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const fixture = process.env.TOURNAMENT_API_FIXTURE ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as { api: string; teacher_token: string; bank_id: string } : null

function observe(page: Page) {
  const state = { subscribed: 0, changes: 0, joins: [] as boolean[], snapshots: 0 }
  page.on('request', request => { if (request.url().includes('/snapshot')) state.snapshots++ })
  page.on('websocket', socket => {
    if (!socket.url().includes('.supabase.co/realtime/v1')) return
    const read = (payload: string | Buffer) => {
      try {
        const value: unknown = JSON.parse(String(payload))
        if (Array.isArray(value)) return { event: value[3], payload: value[4] }
        return value as { event: string; payload: Record<string, unknown> }
      } catch { return null }
    }
    socket.on('framesent', frame => {
      const message = read(frame.payload)
      if (message?.event === 'phx_join') state.joins.push(message.payload?.config?.private === true)
    })
    socket.on('framereceived', frame => {
      const message = read(frame.payload)
      if (message?.event === 'phx_reply' && message.payload?.status === 'ok') state.subscribed++
      if (message?.event === 'broadcast' && message.payload?.event === 'changed') state.changes++
    })
  })
  return state
}

async function connect(page: Page, host = false) {
  await mockUi(page)
  await page.route(API + '/**', route => route.continue({
    url: route.request().url().replace(API, fixture!.api),
    headers: { ...route.request().headers(), ...(host ? { Authorization: 'Bearer ' + fixture!.teacher_token } : {}) },
  }))
}

test.describe('Supabase private live transport', () => {
  test.skip(!fixture || process.env.UTIPLAY_REALTIME_E2E !== 'true', 'Requires the isolated API fixture with -Realtime and explicit external-test opt-in.')
  test('ten isolated browser participants receive private updates and retain every answer', async ({ page, browser, request }, testInfo) => {
    test.setTimeout(240000)
    expect(fixture!.api).toBe('http://127.0.0.1:8014')
    const contexts: BrowserContext[] = []
    const answerLatencies: number[] = []
    const created = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' }, data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Pilot 10 browser realtime', capacity: 10, questions_per_round: 1, reserve_count: 0, round_limit: 1, identity_mode: 'guest', roster_limit: 60, presentation: { display_mode: 'projector' } } })
    expect(created.ok()).toBe(true)
    const event = (await created.json()).data as { id: string; pin: string }
    const host = observe(page)
    await connect(page, true)
    await page.goto('/?game=live-tournament&room=' + event.id)
    const students: { page: Page; transport: ReturnType<typeof observe> }[] = []
    try {
      for (let i = 0; i < 10; i++) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } }); contexts.push(context)
        const student = await context.newPage(), transport = observe(student)
        student.on('requestfinished', req => { if (req.method() === 'POST' && new URL(req.url()).pathname.endsWith('/answers')) answerLatencies.push(req.timing().responseEnd) })
        await connect(student)
        await student.goto('/?game=live-tournament&pin=' + event.pin)
        await student.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
        await student.getByLabel('Nama peserta', { exact: true }).fill('Pilot browser ' + (i + 1))
        await student.getByLabel('Kelas asal', { exact: true }).fill('VIII QA')
        await student.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
        await expect.poll(() => transport.subscribed).toBeGreaterThan(0)
        students.push({ page: student, transport })
      }
      await expect(page.locator('.ts-player-grid .ts-player')).toHaveCount(10)
      await expect.poll(() => host.subscribed).toBeGreaterThan(1)
      const before = students.map(s => s.transport.snapshots)
      await page.waitForTimeout(6500)
      const idle = students.map((s, i) => s.transport.snapshots - before[i])
      expect(Math.max(...idle)).toBeLessThanOrEqual(1)
      await students[0].page.reload()
      await expect(students[0].page.getByRole('heading', { name: 'Tunggu guru memulai', exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click()
      await Promise.all(students.map(s => expect(s.page.getByRole('button', { name: 'Pilih A', exact: true })).toBeEnabled({ timeout: 20000 })))
      await Promise.all(students.map((s, i) => s.page.getByRole('button', { name: 'Pilih ' + (i % 2 ? 'B' : 'A'), exact: true }).click()))
      await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toBeVisible({ timeout: 20000 })
      await page.getByRole('button', { name: 'Lihat hasil akhir →', exact: true }).click()
      await expect(page.locator('.ts-report-row')).toHaveCount(10)
      const report = await request.get(fixture!.api + '/api/v1/utiplay/tournaments/' + event.id + '/results', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
      const records = (await report.json()).data.records as { name: string; score: number; correct: number; wrong: number }[]
      expect(records).toHaveLength(10)
      for (let i = 0; i < 10; i++) expect(records.find(r => r.name === 'Pilot browser ' + (i + 1))).toMatchObject({ score: i % 2 ? 0 : 100, correct: i % 2 ? 0 : 1, wrong: i % 2 ? 1 : 0 })
      for (const s of students) { expect(s.transport.changes).toBeGreaterThan(0); expect(s.transport.joins.every(Boolean)).toBe(true) }
      expect(answerLatencies).toHaveLength(10)
      const metrics = { participants: 10, main_questions: 1, own_context_per_participant: true, all_answers_retained: true, reconnect_without_duplicate_slot: true, idle_seconds: 6.5, idle_snapshot_counts: idle, host_broadcasts: host.changes, participant_broadcasts: students.map(s => s.transport.changes), answer_latency_ms: answerLatencies.map(Math.round), limitation: 'Local single-worker PHP/SQLite and ten browser contexts on one computer with real Supabase. This is not a test of cPanel load, physical phones, or 54/60 students.' }
      await testInfo.attach('ten-browser-metrics', { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' })
      const { writeFileSync } = await import('node:fs')
      writeFileSync(testInfo.outputPath('ten-browser-metrics.json'), JSON.stringify(metrics, null, 2))
      await page.screenshot({ path: testInfo.outputPath('ten-browser-results.png') })
    } finally { await Promise.all(contexts.map(context => context.close())) }
  })
  test('the real provider accepts the authorized room and refuses another room', async ({ request }) => {
    const created = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', {
      headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' },
      data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Channel authorization QA', capacity: 2, questions_per_round: 1, reserve_count: 0, round_limit: 1, identity_mode: 'guest', roster_limit: 60, presentation: { display_mode: 'projector' } },
    })
    expect(created.ok()).toBe(true)
    const id = (await created.json()).data.id as string
    const response = await request.get(fixture!.api + '/api/v1/utiplay/tournaments/' + id + '/realtime', { headers: { Authorization: 'Bearer ' + fixture!.teacher_token } })
    expect(response.ok()).toBe(true)
    const credentials = (await response.json()).data as { enabled: boolean; url: string; publishable_key: string; token: string; topics: string[] }
    expect(credentials.enabled).toBe(true)
    const client = new RealtimeClient(credentials.url + '/realtime/v1', { params: { apikey: credentials.publishable_key }, accessToken: async () => credentials.token, timeout: 5000 })
    try {
      await client.setAuth(credentials.token)
      let forgedMessages = 0
      const authorized = client.channel(credentials.topics[0], { config: { private: true, broadcast: { self: true, ack: true } } })
        .on('broadcast', { event: 'forged' }, () => { forgedMessages++ })
      const ownStatus: string[] = [], otherStatus: string[] = []
      authorized.subscribe(status => ownStatus.push(status))
      await expect.poll(() => ownStatus.includes('SUBSCRIBED')).toBe(true)
      await authorized.send({ type: 'broadcast', event: 'forged', payload: { sequence: 999 } })
      await new Promise(resolve => setTimeout(resolve, 1000))
      expect(forgedMessages).toBe(0)
      client.channel('utiplay:tournament:another-room-' + randomUUID(), { config: { private: true } }).subscribe(status => otherStatus.push(status))
      await expect.poll(() => otherStatus.includes('CHANNEL_ERROR')).toBe(true)
      expect(otherStatus).not.toContain('SUBSCRIBED')
    } finally { await client.removeAllChannels(); client.disconnect() }
  })
  test('real private sockets reduce idle polling and deliver a question and its reveal', async ({ page, browser, request }) => {
    test.setTimeout(90000)
    const created = await request.post(fixture!.api + '/api/v1/utiplay/tournaments', {
      headers: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' },
      data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: 'Supabase transport QA', capacity: 2, questions_per_round: 1, reserve_count: 0, round_limit: 1, identity_mode: 'guest', roster_limit: 60, presentation: { display_mode: 'projector' } },
    })
    expect(created.ok()).toBe(true)
    const event = (await created.json()).data as { id: string; pin: string }
    const host = observe(page)
    await connect(page, true)
    await page.goto('/?game=live-tournament&room=' + event.id)
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    try {
      const student = await context.newPage()
      const player = observe(student)
      await connect(student)
      await student.goto('/?game=live-tournament&pin=' + event.pin)
      await student.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
      await student.getByLabel('Nama peserta', { exact: true }).fill('Peserta Supabase QA')
      await student.getByLabel('Kelas asal', { exact: true }).fill('VIII A')
      await student.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
      await expect.poll(() => player.subscribed).toBeGreaterThan(0)
      await expect.poll(() => host.subscribed).toBeGreaterThan(1)
      expect(player.joins.length).toBeGreaterThan(0)
      expect([...host.joins, ...player.joins].every(Boolean)).toBe(true)
      await expect(page.locator('.ts-player-grid').getByText('Peserta Supabase QA', { exact: true })).toBeVisible()
      await student.waitForTimeout(1000)
      const before = player.snapshots
      await student.waitForTimeout(6500)
      const idleSnapshots = player.snapshots - before
      expect(idleSnapshots).toBeLessThanOrEqual(1)
      await page.getByRole('button', { name: 'Mulai soal ▶', exact: true }).click()
      await expect(student.getByRole('button', { name: 'Pilih A', exact: true })).toBeEnabled({ timeout: 15000 })
      await expect.poll(() => player.changes).toBeGreaterThan(0)
      await student.getByRole('button', { name: 'Pilih A', exact: true }).click()
      await expect(page.getByLabel('Statistik pilihan jawaban', { exact: true })).toBeVisible({ timeout: 10000 })
      await expect(page.getByText('Jawaban benar: A', { exact: true })).toBeVisible()
      await expect.poll(() => host.changes).toBeGreaterThan(0)
      await page.screenshot({ path: test.info().outputPath('supabase-live-reveal.png') })
      await page.getByRole('button', { name: 'Lihat hasil akhir →', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Laporan peserta', exact: true })).toBeVisible()
      await test.info().attach('transport-metrics', { body: JSON.stringify({ idle_seconds: 6.5, idle_participant_snapshots: idleSnapshots, host_broadcasts: host.changes, participant_broadcasts: player.changes, all_joins_private: [...host.joins, ...player.joins].every(Boolean) }), contentType: 'application/json' })
    } finally { await context.close() }
  })
})
