import { gameVisibilityFixture } from './fixtures/game-visibility'
import { expect, test, type Page } from '@playwright/test'
import type { MatchSnapshot } from '../src/services/utiplay-api'

const API_BASE_URL = 'http://127.0.0.1:8010'
const MATCH_ID = 'recovery-test-match'
const CONTROLLER_URL = `/?view=controller&online=1&match=${MATCH_ID}&pin=123456`

function snapshot(role: 'host' | 'controller', status: 'lobby' | 'playing'): MatchSnapshot {
  return {
    protocol_version: 'word-pull.v1',
    server_time: new Date().toISOString(),
    match: {
      id: MATCH_ID,
      status,
      sequence: 4,
      target_pulls: 5,
      pull_position: 0,
      winner_team: null,
      expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      countdown_ends_at: null,
    },
    join: null,
    pack: { slug: 'recovery-test', name: 'Recovery test' },
    viewer: { role, team: 'aurora' },
    teams: ['aurora', 'solar'].map((team) => ({
      team: team as 'aurora' | 'solar',
      display_name: team === 'aurora' ? 'Aurora' : 'Solar',
      occupied: true,
      is_ready: status === 'playing',
      cooldown_until: null,
    })),
    round: status === 'lobby' ? null : {
      id: 10,
      sequence: 1,
      status: 'active',
      starts_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    },
    last_resolution: null,
  }
}

async function mockRecoveryApi(page: Page, state: MatchSnapshot): Promise<string[]> {
  const mutations: string[] = []
  await page.route(`${API_BASE_URL}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === '/api/v1/utiplay/game-visibility') {
      await route.fulfill({ json: { data: gameVisibilityFixture() } })
      return
    }
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'POST') mutations.push(path)
    const headers = {
      'access-control-allow-credentials': 'true',
      'access-control-allow-origin': 'http://127.0.0.1:5174',
      'access-control-allow-headers': 'content-type,x-requested-with,x-xsrf-token',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers })
      return
    }
    // Session bootstrap finishes first in production; do not rejoin before the
    // initial authoritative snapshot arrives, even with a stale team in the URL.
    if (path.endsWith('/snapshot')) await new Promise((resolve) => setTimeout(resolve, 150))
    const body = path === '/api/v1/auth/session' ? { data: {
      id: 'recovery-test-user', name: 'Recovery tester', email: null, status: 'active', identities: [],
      memberships: [{ organization: { id: 'test-org', name: 'Test', slug: 'test', type: 'school' }, role: 'teacher', status: 'active' }],
    } } : path.endsWith('/snapshot') ? state : { error: { message: 'Unexpected recovery request' } }
    await route.fulfill({
      status: path === '/api/v1/auth/session' || path.endsWith('/snapshot') ? 200 : 500,
      contentType: 'application/json', headers, body: JSON.stringify(body),
    })
  })
  return mutations
}

for (const role of ['host', 'controller'] as const) {
  test(`${role}: akun tanpa assignment tetap harus memilih tim`, async ({ page }) => {
    const state = snapshot(role, 'lobby')
    state.viewer.team = null
    state.teams[0].occupied = false
    const mutations = await mockRecoveryApi(page, state)
    await page.goto(CONTROLLER_URL)
    await expect(page.getByRole('heading', { name: 'Pilih Tim Tanding' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Tim Aurora/ })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Aku Siap Tanding!' })).toHaveCount(0)
    expect(mutations).toEqual([])
  })

  test(`${role}: QR generik memulihkan Ready setelah reload tanpa join ulang`, async ({ page }) => {
    const mutations = await mockRecoveryApi(page, snapshot(role, 'lobby'))
    await page.goto(CONTROLLER_URL)
    await expect(page.getByRole('heading', { name: 'Tim Aurora' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Aku Siap Tanding!' })).toBeEnabled()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Aku Siap Tanding!' })).toBeEnabled()
    await expect(page.getByRole('heading', { name: 'Pilih Tim Tanding' })).toHaveCount(0)
    expect(mutations).toEqual([])
  })

  test(`${role}: reload saat playing memulihkan input pada tim server`, async ({ page }) => {
    const mutations = await mockRecoveryApi(page, snapshot(role, 'playing'))
    // A stale/conflicting URL must not override an existing server-side assignment.
    await page.goto(`${CONTROLLER_URL}&team=solar`)
    await expect(page.getByRole('heading', { name: 'Tim Aurora' })).toBeVisible()
    await expect(page.getByLabel('Ketik Jawaban Bahasa Inggris')).toBeEnabled()
    await page.reload()
    await expect(page.getByLabel('Ketik Jawaban Bahasa Inggris')).toBeEnabled()
    await page.getByLabel('Ketik Jawaban Bahasa Inggris').fill('test')
    await expect(page.getByRole('button', { name: 'Tarik Bintang! ✦' })).toBeEnabled()
    expect(mutations).toEqual([])
  })
}

test('koneksi terputus mengunci jawaban lalu pulih pada tim yang sama', async ({ context, page }) => {
  const mutations = await mockRecoveryApi(page, snapshot('controller', 'playing'))
  await page.goto(CONTROLLER_URL)
  const answerInput = page.getByLabel('Ketik Jawaban Bahasa Inggris')
  await expect(answerInput).toBeEnabled()
  await answerInput.fill('pending answer')
  const snapshotUrl = `${API_BASE_URL}/api/v1/utiplay/matches/${MATCH_ID}/snapshot*`
  await page.route(snapshotUrl, (route) => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await expect(page.getByText('Koneksi terputus. Snapshot terakhir tetap ditampilkan; jawaban dikunci sampai tersambung kembali.')).toBeVisible()
  await expect(answerInput).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Tim Aurora' })).toBeVisible()
  await page.unroute(snapshotUrl)
  await context.setOffline(false)
  await expect(answerInput).toBeEnabled()
  await expect(answerInput).toHaveValue('pending answer')
  await expect(page.getByRole('heading', { name: 'Pilih Tim Tanding' })).toHaveCount(0)
  expect(mutations).toEqual([])
})
