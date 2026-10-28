import { expect, test, type APIRequestContext, type APIResponse } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { TournamentSnapshot } from '../src/services/tournament-api'

// Opt-in protocol test. This deliberately accepts only the isolated local fixture.
// Real device/network acceptance and candidate-hosting measurement are separate gates.
const fixture = process.env.TOURNAMENT_API_FIXTURE
  ? JSON.parse(readFileSync(process.env.TOURNAMENT_API_FIXTURE, 'utf8')) as { api: string; teacher_token: string; bank_id: string }
  : null
const enabled = process.env.TOURNAMENT_CAPACITY_TEST === '1'
const duration = Number(process.env.TOURNAMENT_POLL_SECONDS || 1800)
const sizes = (process.env.TOURNAMENT_COUNTS || '54,60').split(',').map(Number)
test.use({ trace: 'off', screenshot: 'off' })

test.describe('Tournament capacity protocol (opt-in)', () => {
  test.skip(!enabled || !fixture, 'Requires isolated fixture and TOURNAMENT_CAPACITY_TEST=1.')
  for (const count of sizes) test(`${count} individual sessions on one IP, two rounds, polling and reconnect`, async ({ playwright }, testInfo) => {
    test.setTimeout((duration + 180) * 1000)
    expect(fixture!.api).toMatch(/^http:\/\/127\.0\.0\.1:8014$/)
    expect(count).toBeGreaterThanOrEqual(1); expect(count).toBeLessThanOrEqual(60)
    expect(duration).toBeGreaterThanOrEqual(5)
    const host = await playwright.request.newContext({ baseURL: fixture!.api, extraHTTPHeaders: { Authorization: 'Bearer ' + fixture!.teacher_token, Accept: 'application/json' } })
    const clients: APIRequestContext[] = []
    const latencies: Record<string, number[]> = { poll: [], answer: [], transition: [] }
    let bytes = 0, failures = 0, polls = 0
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
    const command = async (action: string) => {
      snapshot = await timed('host', () => host.get(path() + '/snapshot'))
      snapshot = await timed('host', () => host.post(path() + '/commands', { data: { command_id: randomUUID(), sequence: snapshot.control_sequence, action } }))
    }
    try {
      snapshot = await timed('create', () => host.post('/api/v1/utiplay/tournaments', { data: { request_id: randomUUID(), bank_id: fixture!.bank_id, version: 1, title: `QA capacity ${count}`, capacity: count, questions_per_round: 1, round_limit: 2, reserve_count: 0, identity_mode: 'guest', roster_limit: 3 } }))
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
      await command('start')
      const observed = new Set<string>()
      for (let round = 1; round <= 2; round++) {
        const transitionStart = performance.now()
        const current = await Promise.all(clients.map(async client => {
          let state: TournamentSnapshot
          do { state = await timed('poll', () => client.get(path() + '/snapshot')); if (state.phase !== 'answering') await new Promise(resolve => setTimeout(resolve, 250)) } while (state.phase !== 'answering')
          latencies.transition.push(Math.max(0, performance.now() - transitionStart - 3000))
          return state
        }))
        expect(new Set(current.map(state => state.question!.id)).size).toBe(1)
        expect(observed.has(current[0].question!.id)).toBe(false); observed.add(current[0].question!.id)
        await Promise.all(clients.map((client, i) => timed('answer', () => client.post(path() + '/answers', { data: { command_id: randomUUID(), round, index: 0, choice: i % 2 } }))))
        await command('lock'); await command('next')
        if (round === 1) {
          const before = await timed('poll', () => clients[0].get(path() + '/snapshot'))
          const rejoined = await timed('rejoin', () => clients[0].post('/api/v1/utiplay/tournaments/join', { data: { pin: snapshot.pin } }))
          expect(rejoined.me!.id).toBe(before.me!.id)
          await command('draw')
        }
      }
      const report = await host.get(path() + '/results'); expect(report.ok()).toBe(true)
      const records = (await report.json()).data.records as { name: string; score: number }[]
      expect(records).toHaveLength(count)
      for (let i = 0; i < count; i++) expect(records.find(row => row.name === `Peserta QA ${i + 1}`)?.score).toBe(i % 2 ? 0 : 200)
      const pollStart = performance.now()
      await Promise.all([...clients, host].map(async client => {
        while (performance.now() - pollStart < duration * 1000) {
          const start = performance.now()
          await timed('poll', () => client.get(path() + '/snapshot')); polls++
          await new Promise(resolve => setTimeout(resolve, Math.max(0, 1000 - (performance.now() - start))))
        }
      }))
      const percentile = (values: number[], p: number) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] ?? 0
      const summary = { participants: count, rounds: 2, polling_seconds: Math.round((performance.now() - pollStart) / 1000), polls, failures, response_bytes: bytes, requests: Object.fromEntries(Object.entries(latencies).map(([kind, values]) => [kind, { count: values.length, p50_ms: Math.round(percentile(values, .5)), p95_ms: Math.round(percentile(values, .95)), p99_ms: Math.round(percentile(values, .99)) }])), limitation: 'Local single-worker PHP/SQLite; HTTP sessions, not physical devices or production hosting. Sustained polling is after the two scored rounds.' }
      const metricsPath = testInfo.outputPath('capacity-metrics.json')
      writeFileSync(metricsPath, JSON.stringify(summary, null, 2))
      await testInfo.attach('capacity-metrics', { path: metricsPath, contentType: 'application/json' })
      console.log(JSON.stringify(summary))
      expect(failures).toBe(0)
      expect(percentile(latencies.answer, .95)).toBeLessThanOrEqual(1000)
      expect(percentile(latencies.transition, .95)).toBeLessThanOrEqual(2500)
    } finally { await Promise.all([...clients.filter(Boolean), host].map(client => client.dispose())) }
  })
})
