import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

async function setup(page: Page, mode: 'guest' | 'roster' | 'google' | 'school' = 'guest') {
  await mockUi(page, 'guest')
  if (mode === 'google' || mode === 'school') await page.route(API + '/api/v1/auth/session', route => route.fulfill({ json: { data: {
    id: 'character-account', name: 'Nama Akun', email: 'student@example.test', status: 'active', capabilities: { studio: false }, memberships: [],
    identities: [{ provider: mode === 'school' ? 'uticlass' : 'google', issuer: 'https://school.example.test', subject: 'character-account' }],
    school_student: mode === 'school' ? { id: '123', name: 'Nama Sekolah', class_id: '7', class_name: 'VIII B' } : null,
  } } }))
  const identity = mode === 'google' || mode === 'school' ? 'account' : mode
  const state = { character: '', finished: false, writes: [] as Record<string, unknown>[] }
  function snapshot(): TournamentSnapshot {
    const player = { id: 'character-player', name: 'Siswa Uji', class_name: 'VIII B', character_id: state.character }
    return {
      id: 'character-room', pin: 'T123456', title: 'Pesta Arcade', role: 'participant', status: state.finished ? 'finished' : 'lobby', phase: state.finished ? 'finished' : 'waiting',
      sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0, count: 0, kind: null, remaining_questions: 10, reserve_count: 0, capacity: 54, questions_per_round: 10, identity_mode: identity,
      result_state: 'provisional', result_revision: 1, joined_count: 1, expected_count: 1, ready_count: 1, answered_count: 0, question: null,
      ranking: state.finished ? [{ ...player, score: 200, tie_score: 0, rank: 1 }] : [], participants: [],
      me: { ...player, ready: true, answered: false, choice: null, can_answer: true }, presentation: { display_mode: 'projector', total_questions: 10 },
    }
  }
  await page.route(API + '/api/v1/utiplay/tournaments/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const path = new URL(route.request().url()).pathname
    const data = path.endsWith('/capabilities') ? { enabled: true, capacity: 100, bank_limit: 500 }
      : path.endsWith('/join/T123456') ? { id: 'character-room', title: 'Pesta Arcade', identity_mode: identity, status: 'lobby', characters: true }
        : path.endsWith('/results') ? { records: [], questions: [], result_state: 'provisional', result_revision: 1 }
          : path.endsWith('/realtime') ? { enabled: false } : snapshot()
    if (path.endsWith('/join')) {
      const body = route.request().postDataJSON(); state.writes.push(body); state.character = body.character_id
      return route.fulfill({ json: { data: snapshot() } })
    }
    return route.fulfill({ json: { data } })
  })
  await page.goto((process.env.PODIUM_PRODUCTION_URL || '') + '/join?pin=T123456')
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  return state
}

for (const mode of ['guest', 'roster', 'google', 'school'] as const) test(`${mode} selects a character that survives reload and appears on the podium`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const state = await setup(page, mode)
  if (mode === 'roster') await page.getByLabel('Kode peserta dari panitia').fill('KODE123')
  else if (mode !== 'school') {
    await page.getByLabel('Nama peserta', { exact: true }).fill('Siswa Uji')
    await page.getByLabel('Kelas asal', { exact: true }).fill('VIII B')
  }
  await page.locator('.tc-picker summary').click()
  await expect(page.getByRole('radio')).toHaveCount(8)
  await page.getByRole('radio', { name: 'Lumi', exact: true }).check()
  await expect(page.getByRole('radio', { name: 'Lumi', exact: true })).toBeChecked()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: test.info().outputPath(`character-${mode}.png`), fullPage: true })
  await page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
  await expect(page.locator('.ts-welcome-avatar [data-character="lumi"]')).toBeVisible()
  expect(state.writes[0].character_id).toBe('lumi')
  await page.reload()
  await expect(page.locator('.ts-welcome-avatar [data-character="lumi"]')).toBeVisible()
  state.finished = true
  await page.reload()
  await expect(page.locator('.tp-place-0 [data-character="lumi"]')).toBeVisible()
  await expect(page.locator('.tp-score')).toContainText('200')
})

test('automatic character needs no extra step and joining works with storage disabled', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.getItem = () => { throw new Error('storage unavailable') }; Storage.prototype.setItem = () => { throw new Error('storage unavailable') } })
  await page.setViewportSize({ width: 320, height: 568 })
  const state = await setup(page)
  await page.getByLabel('Nama peserta', { exact: true }).fill('Siswa Uji')
  await page.getByLabel('Kelas asal', { exact: true }).fill('VIII B')
  const automatic = await page.locator('.tc-picker summary .tc-character').getAttribute('data-character')
  expect(await page.locator('.tc-picker details').getAttribute('open')).toBeNull()
  await page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
  await expect(page.locator('.ts-welcome-avatar .tc-character')).toHaveAttribute('data-character', automatic!)
  expect(state.writes[0].character_id).toBe(automatic)
})
