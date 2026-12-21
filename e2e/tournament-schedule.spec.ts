import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { TournamentInfo, TournamentSchedule, TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

function witaInput(offsetMinutes: number): string {
  const date = new Date(Date.now() + offsetMinutes * 60_000)
  return new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Makassar' }).format(date).replace(' ', 'T')
}

function witaInputToIso(value: string): string {
  return new Date(`${value}:00+08:00`).toISOString()
}

const emptySchedule: TournamentSchedule = {
  opens_at: null, starts_at: null, closes_at: null, status: 'always', server_now: Date.now(),
}

function lobbySnapshot(schedule: TournamentSchedule): TournamentSnapshot {
  return {
    id: 'schedule-room', title: 'Lomba terjadwal', pin: 'T123456', role: 'host', status: 'lobby', phase: 'waiting',
    sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0,
    count: 0, kind: null, remaining_questions: 10, reserve_count: 0, capacity: 60, questions_per_round: 2,
    identity_mode: 'guest', result_state: 'provisional', result_revision: 1, joined_count: 0, expected_count: 0,
    ready_count: 0, answered_count: 0, question: null, ranking: [], participants: [], me: null,
    presentation: { display_mode: 'projector', total_questions: 10, speed_scoring: true },
    schedule, can_edit_schedule: true,
  }
}

test('halaman masuk menahan peserta sebelum jadwal buka lalu memeriksa ulang ke server', async ({ page }) => {
  await mockUi(page, 'guest')
  const title = 'Lomba terjadwal'
  let infoCalls = 0
  const scheduled: TournamentInfo = {
    id: 'schedule-room', title, identity_mode: 'guest', status: 'lobby', characters: false,
    schedule: { opens_at: '2026-12-21T02:00:00+00:00', starts_at: '2026-12-21T03:00:00+00:00', closes_at: null, status: 'scheduled', server_now: Date.now() },
  }
  await page.route(API + '/api/v1/utiplay/tournaments/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/capabilities')) return route.fulfill({ json: { data: { enabled: true, capacity: 60, schedule: true } } })
    if (path.endsWith('/join/T123456')) {
      infoCalls++
      return route.fulfill({ json: { data: infoCalls === 1 ? scheduled : { ...scheduled, schedule: { ...scheduled.schedule!, status: 'open' } } } })
    }
    return route.fallback()
  })
  await page.goto('/join?pin=T123456')
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  const gate = page.locator('.tor-schedule-gate')
  await expect(gate).toContainText('Lobby belum dibuka · dibuka 21 Des 2026, 10.00 WITA.')
  await expect(page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true })).toBeDisabled()
  await page.screenshot({ path: 'docs/game-modes/evidence/2026-12-21/schedule-join-gate-1280x720.png' })

  await gate.getByRole('button', { name: 'Periksa ulang', exact: true }).click()
  await expect(gate).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true })).toBeEnabled()
  expect(infoCalls).toBe(2)
})

test('panitia membuat jadwal dalam WITA, melihat status lobby, lalu mengubah jadwal sebelum mulai', async ({ page }) => {
  await mockUi(page)
  const opensAt = witaInput(60)
  const startsAt = witaInput(120)
  const closesAt = witaInput(180)
  const newClosesAt = witaInput(240)
  let sent: Record<string, unknown> | undefined
  const commands: Record<string, unknown>[] = []
  let current = lobbySnapshot(emptySchedule)
  current.can_edit_schedule = true

  await page.route(API + '/api/v1/utiplay/tournaments**', async route => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fallback()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/capabilities')) return route.fulfill({ json: { data: { enabled: true, capacity: 60, presentation: true, schedule: true } } })
    if (path.endsWith('/snapshot')) return route.fulfill({ json: { data: current } })
    if (path.endsWith('/commands')) {
      const body = request.postDataJSON() as Record<string, unknown>
      commands.push(body)
      if (body.action === 'schedule') {
        current = {
          ...current,
          sequence: current.sequence + 1, control_sequence: current.control_sequence + 1,
          schedule: { opens_at: body.opens_at as string | null, starts_at: body.starts_at as string | null, closes_at: body.closes_at as string | null, status: 'open', server_now: Date.now() },
        }
      }
      return route.fulfill({ json: { data: current } })
    }
    if (request.method() === 'POST' && path.endsWith('/tournaments')) {
      sent = request.postDataJSON() as Record<string, unknown>
      current = lobbySnapshot({
        opens_at: sent.opens_at as string, starts_at: sent.starts_at as string, closes_at: sent.closes_at as string,
        status: 'scheduled', server_now: Date.now(),
      })
      return route.fulfill({ status: 201, json: { data: current } })
    }
    return route.fulfill({ json: { data: [] } })
  })
  await page.route(API + '/api/v1/utiplay/question-banks', route => route.fulfill({ json: { data: [{ id: 'bank-100', title: 'Bank IPA', subject: 'IPA', revision: 1, published_version: 1, questions_count: 150 }] } }))

  await page.goto('/?game=live-tournament&host=1')
  await page.getByLabel('Bank soal', { exact: true }).selectOption('bank-100')
  await page.getByLabel('Lobby dibuka (WITA)', { exact: true }).fill(opensAt)
  await page.getByLabel('Mulai lomba (WITA)', { exact: true }).fill(startsAt)
  await page.getByLabel('Pendaftaran baru ditutup (WITA)', { exact: true }).fill(closesAt)
  await page.getByRole('button', { name: 'Buka lobby live →', exact: true }).click()

  await expect.poll(() => sent?.opens_at).toBe(witaInputToIso(opensAt))
  expect(sent).toMatchObject({ starts_at: witaInputToIso(startsAt), closes_at: witaInputToIso(closesAt) })

  const panel = page.locator('.ts-lobby .tor-schedule')
  await expect(panel.locator('.tor-schedule-badge')).toHaveText('Belum dibuka')
  await expect(panel).toContainText('Lobby belum dibuka.')
  await page.screenshot({ path: 'docs/game-modes/evidence/2026-12-21/schedule-lobby-host-1280x720.png' })
  await page.getByRole('button', { name: 'Ubah jadwal', exact: true }).click()
  await page.getByLabel('Pendaftaran baru ditutup (WITA)', { exact: true }).fill(newClosesAt)
  await page.getByRole('button', { name: 'Simpan jadwal', exact: true }).click()

  await expect.poll(() => commands.length).toBe(1)
  expect(commands[0]).toMatchObject({ action: 'schedule', opens_at: witaInputToIso(opensAt), starts_at: witaInputToIso(startsAt), closes_at: witaInputToIso(newClosesAt) })
  await expect(panel.locator('.tor-schedule-badge')).toHaveText('Lobby terbuka')
  await expect(panel).toContainText('ditutup')
})
