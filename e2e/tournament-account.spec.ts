import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const participants = Array.from({ length: 54 }, (_, i) => ({ id: `student-${i}`, name: `Siswa ${String(i + 1).padStart(2, '0')}`, class_name: `VII ${String.fromCharCode(65 + Math.floor(i / 3))}`, joined: true, ready: i < 51, connected: true, revoked: false }))
const lobby: TournamentSnapshot = {
  id: 'account-room', pin: 'T123456', title: 'Arena Sumpah Pemuda', role: 'participant', status: 'lobby', phase: 'waiting',
  sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0, count: 0,
  kind: null, remaining_questions: 150, reserve_count: 0, capacity: 54, questions_per_round: 20, identity_mode: 'account',
  result_state: 'provisional', result_revision: 1, joined_count: 54, expected_count: 54, ready_count: 51, answered_count: 0,
  question: null, ranking: [], participants: [], me: { id: 'student-0', name: 'Nama Google', class_name: 'VII A', ready: false, answered: false, choice: null, can_answer: true },
}

async function setup(page: Page, mode: 'google' | 'school' | 'missing' | 'guest' | 'projection', takeover = false) {
  await mockUi(page, mode === 'guest' ? 'guest' : 'teacher')
  const writes: Record<string, unknown>[] = []
  if (mode !== 'guest') await page.route(API + '/api/v1/auth/session', route => route.fulfill({ json: { data: {
    id: 'student-account', name: 'Nama Akun', email: 'student@example.test', status: 'active', capabilities: { studio: mode === 'projection' }, memberships: [],
    identities: [{ provider: mode === 'school' || mode === 'missing' ? 'uticlass' : 'google', issuer: 'https://school.example.test', subject: 'student-account' }],
    school_student: mode === 'school' ? { id: '123', name: 'Nama Sekolah', class_id: '7', class_name: 'VIII B' } : null,
  } } }))
  const snapshot: TournamentSnapshot = mode === 'projection' ? { ...lobby, role: 'projection', me: null, participants } : { ...lobby, me: { ...lobby.me!, ...(mode === 'school' ? { name: 'Nama Sekolah', class_name: 'VIII B' } : {}) } }
  await page.route(API + '/api/v1/utiplay/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    if (request.method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/capabilities')) return route.fulfill({ json: { data: { enabled: true, capacity: 60, bank_limit: 500, account_join: true } } })
    if (path.endsWith('/join/T123456')) return route.fulfill({ json: { data: { id: lobby.id, title: lobby.title, identity_mode: 'account', status: 'lobby' } } })
    if (path.endsWith('/join')) {
      const body = request.postDataJSON(); writes.push(body)
      if (takeover && !body.takeover) return route.fulfill({ status: 409, json: { message: 'Akun sudah terdaftar. Konfirmasi pindah perangkat untuk melanjutkan dan menutup sesi lama.' } })
      return route.fulfill({ json: { data: snapshot } })
    }
    if (path.endsWith('/snapshot')) return route.fulfill({ json: { data: snapshot } })
    return route.fallback()
  })
  await page.goto(mode === 'projection' ? '/?game=live-tournament&room=account-room&projection=1' : '/?game=live-tournament&pin=T123456')
  if (mode !== 'projection') await page.getByRole('button', { name: 'Periksa PIN' }).click()
  return writes
}

test('Google joins with name and class; a second device requires explicit takeover', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const writes = await setup(page, 'google', true)
  await page.getByLabel('Nama peserta').fill('Nama Google')
  await page.getByLabel('Kelas asal').fill('VII A')
  await page.getByRole('button', { name: 'Masuk ke lobby lomba' }).click()
  await page.getByRole('button', { name: 'Lanjutkan di perangkat ini dan tutup sesi lama' }).click()
  await expect(page.getByRole('heading', { name: 'Lobby Tournament' })).toBeVisible()
  expect(writes).toHaveLength(2)
  expect(writes[0]).toMatchObject({ pin: 'T123456', name: 'Nama Google', class_name: 'VII A', takeover: false })
  expect(writes[1].takeover).toBe(true)
  expect(writes[1]).not.toHaveProperty('nisn')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('UtiClass shows trusted metadata without manual inputs', async ({ page }) => {
  const writes = await setup(page, 'school')
  await expect(page.locator('.tor-school-card')).toContainText('Nama Sekolah')
  await expect(page.getByLabel('Nama peserta')).toHaveCount(0)
  await expect(page.getByLabel('Kelas asal')).toHaveCount(0)
  await page.getByRole('button', { name: 'Masuk ke lobby lomba' }).click()
  await expect(page.getByRole('heading', { name: 'Nama Sekolah · VIII B' })).toBeVisible()
  expect(writes[0]).toEqual({ pin: 'T123456', takeover: false })
})

test('missing school data blocks join and a guest login preserves the PIN', async ({ page }) => {
  await setup(page, 'missing')
  await expect(page.getByText('Data kelas UtiClass belum lengkap.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Masuk ke lobby lomba' })).toBeDisabled()
  await page.unrouteAll({ behavior: 'wait' })
  await setup(page, 'guest')
  const link = page.getByRole('link', { name: 'Masuk dengan Google / UtiClass' })
  await expect(link).toBeVisible()
  expect(decodeURIComponent((await link.getAttribute('href'))!)).toContain('/?game=live-tournament&pin=T123456')
})

test('projection shows all 54 students without host controls', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await setup(page, 'projection')
  await expect(page.locator('.tor-player-grid article')).toHaveCount(54)
  await expect(page.getByText('54/54 masuk · 51 siap')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mulai Tournament' })).toHaveCount(0)
  await expect(page.getByText('Siswa 54', { exact: true })).toBeVisible()
  const lastStudent = await page.locator('.tor-player-grid article').last().boundingBox()
  expect(lastStudent!.y + lastStudent!.height).toBeLessThanOrEqual(1080)
  await page.screenshot({ path: 'docs/game-modes/evidence/2026-10-28/account-lobby-54-projector.png', fullPage: true })
})
