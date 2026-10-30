import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { TournamentSnapshot } from '../src/services/tournament-api'
import { connectLiveRealtime, type LiveRealtimeCredentials } from '../src/services/live-realtime'

// Opt-in protocol test. This deliberately accepts only the isolated local fixture.
// Real device/network acceptance and candidate-hosting measurement are separate gates.
const fixture = process.env.TOURNAMENT_API_FIXTURE
  ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as { api: string; teacher_token: string; bank_id: string; database?: string; workers?: number }
  : null
const enabled = process.env.TOURNAMENT_CAPACITY_TEST === '1'
const realtime = process.env.TOURNAMENT_REALTIME_CAPACITY === '1'
const duration = Number(process.env.TOURNAMENT_POLL_SECONDS || 1800)
const sizes = (process.env.TOURNAMENT_COUNTS || '54,60,100').split(',').map(Number)
test.use({ trace: 'off', screenshot: 'off' })

test.describe('Tournament capacity protocol (opt-in)', () => {
  test.skip(!enabled || !fixture, 'Requires isolated fixture and TOURNAMENT_CAPACITY_TEST=1.')
  for (const count of sizes) test(`${count} individual sessions on one IP, two rounds, polling and reconnect`, async ({ playwright }, testInfo) => {
    test.setTimeout((duration + 180) * 1000)
    expect(fixture!.api).toMatch(/^http:\/\/127\.0\.0\.1:8014$/)
    expect(count).toBeGreaterThanOrEqual(1); expect(count).toBeLessThanOrEqual(100)
    expect(duration).toBeGreaterThanOrEqual(5)
    const host = await playwright.request.newContext({ baseURL: fixture!.api, extraHTTPHeaders: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' } })
    const clients: APIRequestContext[] = []
    const sockets: { connected: boolean; losses: number; sequences: Set<number> }[] = []
    const stopSockets: (() => void)[] = []
    const broadcastSequences: number[] = []
    const latencies: Record<string, number[]> = { poll: [], answer: [], transition: [] }
    let bytes = 0, failures = 0, polls = 0, activePollSeconds = 0, resultPollSeconds = 0
    const timed = async (kind: string, operation: () => Promise<APIResponse>) => {
      const start = performance.now()
      const response = await operation()
      latencies[kind]?.push(performance.now() - start)
      const body = await response.body(); bytes += body.byteLength
      if (!response.ok()) { failures++; throw new Error(`${kind}: HTTP ${response.status()}: ${body.toString().slice(0, 250)}`) }
      return JSON.parse(body.toString()).data as TournamentSnapshot
    }
    let snapshot: TournamentSnapshot
    const path = () => '/api/v1/utiplay/tournaments/' + snapshot.id
    const command = async (action: string, extra: Record<string, unknown> = {}) => {
      snapshot = await timed('host', () => host.get(path() + '/snapshot'))
      snapshot = await timed('host', () => host.post(path() + '/commands', { data: { command_id: randomUUID(), sequence: snapshot.control_sequence, action, ...extra } }))
      if (realtime) broadcastSequences.push(snapshot.sequence)
    }
    try {
      snapshot = await timed('create', () => host.post('/api/v1/utiplay/tournaments', { data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: `QA capacity ${count}`, capacity: count, questions_per_round: 1, round_limit: 2, reserve_count: 0, identity_mode: 'guest', roster_limit: 3, presentation: { display_mode: 'devices', reading_seconds: 1 } } }))
      await Promise.all(Array.from({ length: count }, async (_, i) => {
        const bootstrap = await playwright.request.newContext({ baseURL: fixture!.api, extraHTTPHeaders: { Origin: 'http://127.0.0.1:5174', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } })
        const csrf = await bootstrap.get('/sanctum/csrf-cookie'); expect(csrf.ok()).toBe(true)
        const storageState = await bootstrap.storageState()
        const cookie = storageState.cookies.find(item => item.name === 'XSRF-TOKEN')
        expect(cookie).toBeDefined()
        const client = await playwright.request.newContext({ baseURL: fixture!.api, storageState, extraHTTPHeaders: { Origin: 'http://127.0.0.1:5174', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'X-XSRF-TOKEN': decodeURIComponent(cookie!.value) } })
        clients[i] = client
        await bootstrap.dispose()
        const joined = await timed('join', () => client.post('/api/v1/utiplay/tournaments/join', { data: { pin: snapshot.pin, name: `Peserta QA ${i + 1}`, class_name: `Kelas ${Math.floor(i / 3) + 1}` } }))
        expect(joined.me?.name).toBe(`Peserta QA ${i + 1}`)
        await timed('ready', () => client.post(path() + '/ready', { data: { ready: true } }))
      }))
      if (realtime) {
        const peers = [...clients, host]
        for (let offset = 0; offset < peers.length; offset += 10) {
          await Promise.all(peers.slice(offset, offset + 10).map(async peer => {
            const response = await peer.get(path() + '/realtime')
            expect(response.ok()).toBe(true)
            const credentials = (await response.json()).data as LiveRealtimeCredentials
            expect(credentials.enabled).toBe(true)
            const state = { connected: false, losses: 0, sequences: new Set<number>() }
            sockets.push(state)
            stopSockets.push(connectLiveRealtime(async () => credentials, sequence => state.sequences.add(sequence), connected => {
              if (state.connected && !connected) state.losses++
              state.connected = connected
            }))
            await expect.poll(() => state.connected, { timeout: 15000 }).toBe(true)
          }))
          await new Promise(resolve => setTimeout(resolve, 250))
        }
      }
      await command('start')
      const observed = new Set<string>()
      for (let round = 1; round <= 2; round++) {
        const transitionStart = performance.now()
        const current = await Promise.all(clients.map(async client => {
          let state: TournamentSnapshot
          do { state = await timed('poll', () => client.get(path() + '/snapshot')); if (state.phase !== 'answering') await new Promise(resolve => setTimeout(resolve, 250)) } while (state.phase !== 'answering')
          latencies.transition.push(Math.max(0, performance.now() - transitionStart - 4000))
          return state
        }))
        expect(new Set(current.map(state => state.question!.id)).size).toBe(1)
        expect(observed.has(current[0].question!.id)).toBe(false); observed.add(current[0].question!.id)
        if (round === 1) {
          const activeStart = performance.now()
          await Promise.all([...clients, host].map(async client => {
            while (performance.now() - activeStart < Math.min(duration, 30) * 1000) {
              const start = performance.now()
              const state = await timed('poll', () => client.get(path() + '/snapshot')); polls++
              expect(state.phase).toBe('answering')
              await new Promise(resolve => setTimeout(resolve, Math.max(0, 1000 - (performance.now() - start))))
            }
          }))
          activePollSeconds = Math.round((performance.now() - activeStart) / 1000)
          if (realtime) {
            await command('set_display_mode', { display_mode: 'projector' })
            await new Promise(resolve => setTimeout(resolve, 1250))
            await command('set_display_mode', { display_mode: 'devices' })
          }
        }
        await Promise.all(clients.map((client, i) => timed('answer', () => client.post(path() + '/answers', { data: { command_id: randomUUID(), round, index: 0, choice: i % 2 } }))))
        snapshot = await timed('poll', () => host.get(path() + '/snapshot'))
        expect(snapshot.phase).toBe('revealed')
        await command('next')
        if (round === 1) {
          const before = await timed('poll', () => clients[0].get(path() + '/snapshot'))
          const rejoined = await timed('rejoin', () => clients[0].post('/api/v1/utiplay/tournaments/join', { data: { pin: snapshot.pin } }))
          expect(rejoined.me!.id).toBe(before.me!.id)
          expect(snapshot.round).toBe(2)
        }
      }
      const report = await host.get(path() + '/results'); expect(report.ok()).toBe(true)
      const records = (await report.json()).data.records as { name: string; score: number }[]
      expect(records).toHaveLength(count)
      for (let i = 0; i < count; i++) expect(records.find(row => row.name === `Peserta QA ${i + 1}`)?.score).toBe(i % 2 ? 0 : 200)
      const pollStart = performance.now()
      await Promise.all([...clients, host].map(async client => {
        while (performance.now() - pollStart < Math.max(0, duration - 30) * 1000) {
          const start = performance.now()
          await timed('poll', () => client.get(path() + '/snapshot')); polls++
          await new Promise(resolve => setTimeout(resolve, Math.max(0, 1000 - (performance.now() - start))))
        }
      }))
      resultPollSeconds = Math.round((performance.now() - pollStart) / 1000)
      const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] ?? 0
      const delivered = () => sockets.filter(socket => broadcastSequences.every(sequence => socket.sequences.has(sequence))).length
      const deliveryDeadline = performance.now() + 6000
      while (realtime && delivered() < sockets.length && performance.now() < deliveryDeadline) await new Promise(resolve => setTimeout(resolve, 250))
      const transport = realtime ? { connections: sockets.length, connected_at_end: sockets.filter(socket => socket.connected).length, connection_losses: sockets.reduce((total, socket) => total + socket.losses, 0), expected_host_updates: broadcastSequences.length, received_all_host_updates: delivered(), missing_updates_per_connection: sockets.map(socket => broadcastSequences.filter(sequence => !socket.sequences.has(sequence)).length) } : null
      const summary = { participants: count, rounds: 2, database: fixture!.database ?? 'sqlite', php_workers: fixture!.workers ?? 1, active_polling_seconds: activePollSeconds, post_result_polling_seconds: resultPollSeconds, polls, failures, response_bytes: bytes, realtime: transport, requests: Object.fromEntries(Object.entries(latencies).map(([kind, values]) => [kind, { count: values.length, p50_ms: Math.round(percentile(values, .5)), p95_ms: Math.round(percentile(values, .95)), p99_ms: Math.round(percentile(values, .99)) }])), limitation: 'Isolated local PHP/database fixture. HTTP sessions and optional real Supabase sockets, not physical devices or production hosting. Active polling is capped at 30 seconds; remaining requested duration polls completed results.' }
      const metricsPath = testInfo.outputPath('capacity-metrics.json')
      writeFileSync(metricsPath, JSON.stringify(summary, null, 2))
      await testInfo.attach('capacity-metrics', { path: metricsPath, contentType: 'application/json' })
      console.log(JSON.stringify(summary))
      expect(failures).toBe(0)
      if (realtime) {
        expect(transport!.received_all_host_updates).toBe(count + 1)
        expect(transport!.connected_at_end).toBe(count + 1)
        expect(transport!.connection_losses).toBe(0)
      }
      expect(percentile(latencies.answer, .95)).toBeLessThanOrEqual(1000)
      expect(percentile(latencies.transition, .95)).toBeLessThanOrEqual(2500)
    } finally { stopSockets.forEach(stop => stop()); await Promise.all([...clients.filter(Boolean), host].map(client => client.dispose())) }
  })
})
