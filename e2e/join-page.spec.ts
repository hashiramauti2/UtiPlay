import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { TournamentSnapshot } from '../src/services/tournament-api'
import type { LiveSnapshot } from '../src/services/live-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const tournamentRoom: TournamentSnapshot = {
  id: 'join-tournament', pin: 'T123456', title: 'Lomba UtiPlay', role: 'participant', status: 'lobby', phase: 'waiting',
  sequence: 1, control_sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, round: 0, index: 0, count: 0,
  kind: null, remaining_questions: 30, reserve_count: 0, capacity: 54, questions_per_round: 30, identity_mode: 'guest',
  result_state: 'provisional', result_revision: 1, joined_count: 1, expected_count: 1, ready_count: 0, answered_count: 0,
  question: null, ranking: [], participants: [], me: { id: 'player-1', name: 'Pemain Uji', class_name: 'VIII A', ready: false, answered: false, choice: null, can_answer: true },
}

async function mockTournament(page: Page, identity: 'guest' | 'roster' = 'guest') {
  const writes: Record<string, unknown>[] = []
  await page.route(API + '/api/v1/utiplay/tournaments/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/capabilities')) return route.fulfill({ json: { data: { enabled: true, capacity: 60, bank_limit: 500 } } })
    if (path.endsWith('/join/T123456')) return route.fulfill({ json: { data: { id: tournamentRoom.id, title: tournamentRoom.title, identity_mode: identity, status: 'lobby' } } })
    if (path.endsWith('/join')) { writes.push(route.request().postDataJSON()); return route.fulfill({ json: { data: { ...tournamentRoom, identity_mode: identity } } }) }
    if (path.endsWith('/snapshot')) return route.fulfill({ json: { data: { ...tournamentRoom, identity_mode: identity } } })
    return route.fallback()
  })
  return writes
}

async function expectEntranceFits(page: Page, width: number, height: number) {
  const layout = await page.locator('.join-page').evaluate(element => {
    const card = element.querySelector('.join-card')!
    const bounds = card.getBoundingClientRect()
    return { height: element.clientHeight, scroll: element.scrollHeight, scrollWidth: element.scrollWidth, cardScroll: card.scrollHeight, cardHeight: card.clientHeight, center: bounds.x + bounds.width / 2 }
  })
  expect(layout.height).toBe(height)
  expect(layout.scroll).toBeLessThanOrEqual(height + 1)
  expect(layout.scrollWidth).toBeLessThanOrEqual(width + 1)
  expect(layout.cardScroll).toBeLessThanOrEqual(layout.cardHeight + 1)
  expect(Math.abs(layout.center - width / 2)).toBeLessThanOrEqual(1)
  const submit = await page.locator('.room-pin-form button[type="submit"]').boundingBox()
  expect(submit!.y).toBeGreaterThanOrEqual(0)
  expect(submit!.y + submit!.height).toBeLessThanOrEqual(height)
}

for (const session of ['teacher', 'guest'] as const) for (const { width, height } of [
  { width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 },
  { width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 844, height: 390 }, { width: 390, height: 320 },
  // CSS viewport sizes corresponding to enlarged desktop browser content.
  { width: 1536, height: 703 }, { width: 1280, height: 585 }, { width: 960, height: 439 },
]) test(`PIN entrance centered at ${width}x${height} without scrolling for ${session}`, async ({ page }) => {
  await mockUi(page, session)
  await page.setViewportSize({ width, height })
  await page.goto('/join')
  const pin = page.getByLabel('PIN room', { exact: true })
  await expect(pin).toBeVisible()
  await expect(page.getByText('Memeriksa akun… PIN Tournament tetap bisa diperiksa.', { exact: true })).toHaveCount(0)
  await expect.poll(() => page.locator('.join-world img').evaluate(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0)).toBe(true)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: test.info().outputPath(`join-${width}-${height}.png`) })
  await expectEntranceFits(page, width, height)
  await pin.fill('l123456')
  await expect(page.getByRole('button', { name: session === 'guest' ? 'Masuk & gabung Live Arena' : 'Gabung Live Arena', exact: true })).toBeEnabled()
  await expectEntranceFits(page, width, height)
  await pin.fill('T123456')
  await expectEntranceFits(page, width, height)
})

for (const mode of ['battle-private', 'live-quiz'] as const) test(`shared entrance joins ${mode} and preserves its runtime destination`, async ({ page }) => {
  await mockUi(page)
  const pin = mode === 'battle-private' ? 'B123456' : 'L123456'
  const snapshot: LiveSnapshot = { id: 'joined-room', pin, mode, ruleset: 'live-v1', title: 'Kuis Teman', role: 'participant', status: 'lobby', round_phase: 'waiting', round: 0, count: 1, sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, capacity: 30, question: null, participants: [], answered_count: 0, me: { id: 'me', answered: false, choice: null, result: null } }
  await page.route(API + '/api/v1/utiplay/rooms/**', route => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    const path = new URL(route.request().url()).pathname
    if (!path.endsWith('/join') && !path.endsWith('/snapshot')) return route.fallback()
    if (path.endsWith('/join')) expect(route.request().postDataJSON().pin).toBe(pin)
    return route.fulfill({ json: { data: snapshot } })
  })
  await page.goto('/join?pin=' + pin)
  await page.getByRole('button', { name: mode === 'battle-private' ? 'Gabung Battle' : 'Gabung Live Arena', exact: true }).click()
  await expect(page).toHaveURL('/?game=' + (mode === 'battle-private' ? 'battle' : 'live-arena') + '&room=joined-room')
  await expect(page.getByRole('heading', { name: mode === 'battle-private' ? 'Lobby Battle' : 'Lobby Live Quiz', exact: true })).toBeVisible()
})

for (const identity of ['guest', 'roster'] as const) test(`Tournament ${identity} enters without login or a second PIN field`, async ({ page }) => {
  await mockUi(page, 'guest')
  const writes = await mockTournament(page, identity)
  await page.goto('/join?pin=T123456')
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  await expect(page.getByRole('heading', { name: tournamentRoom.title, exact: true })).toBeVisible()
  await expect(page.getByLabel('PIN room', { exact: true })).toHaveCount(0)
  if (identity === 'guest') {
    await page.getByLabel('Nama peserta', { exact: true }).fill('Pemain Uji')
    await page.getByLabel('Kelas asal', { exact: true }).fill('VIII A')
  } else await page.getByLabel('Kode peserta dari panitia', { exact: true }).fill('kode-pribadi')
  await page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).click()
  await expect(page).toHaveURL('/?game=live-tournament&room=join-tournament')
  await expect(page.getByRole('heading', { name: 'Lobby Tournament', exact: true })).toBeVisible()
  expect(writes).toEqual([identity === 'roster' ? { pin: 'T123456', code: 'kode-pribadi' } : { pin: 'T123456', name: 'Pemain Uji', class_name: 'VIII A', takeover: false }])
})

test('Tournament changes its PIN after inspection without submitting an identity', async ({ page }) => {
  await mockUi(page, 'guest')
  const writes = await mockTournament(page)
  await page.goto('/?game=live-tournament&pin=T123456')
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  await page.getByRole('button', { name: 'Ubah PIN', exact: true }).click()
  await expect(page.getByLabel('PIN room', { exact: true })).toHaveValue('T123456')
  await page.getByLabel('PIN room', { exact: true }).fill('B123456')
  await expect(page.getByRole('button', { name: 'Masuk & gabung Battle', exact: true })).toBeEnabled()
  expect(writes).toHaveLength(0)
})

test('a failed account check permits guest Tournament and can be retried for Battle', async ({ page }) => {
  await mockUi(page, 'guest')
  await mockTournament(page)
  await page.route(API + '/api/v1/auth/session', route => route.abort('failed'))
  await page.goto('/join?pin=T123456')
  await expect(page.getByRole('alert')).toContainText('Akun belum dapat diperiksa')
  await expect(page.getByRole('button', { name: 'Gabung Tournament', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  await expect(page.getByLabel('Nama peserta', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Ubah PIN', exact: true }).click()
  await page.getByLabel('PIN room', { exact: true }).fill('B123456')
  await expect(page.getByRole('button', { name: 'Gabung Battle', exact: true })).toBeDisabled()
  await page.unroute(API + '/api/v1/auth/session')
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Masuk & gabung Battle', exact: true })).toBeEnabled()
})

test('visual viewport keyboard resize keeps identity actions visible', async ({ page }) => {
  await mockUi(page, 'guest')
  await mockTournament(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const viewport = new EventTarget()
    Object.assign(viewport, { height: 320, offsetTop: 24, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: viewport })
  })
  await page.goto('/join?pin=T123456')
  await expect(page.locator('.join-page')).toHaveAttribute('data-short-viewport', '')
  await expect(page.locator('.join-page')).toHaveCSS('height', '320px')
  await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
  const button = await page.getByRole('button', { name: 'Masuk ke lobby lomba', exact: true }).boundingBox()
  expect(button!.y + button!.height).toBeLessThanOrEqual(344)
  expect(await page.locator('.join-card').evaluate(card => card.scrollHeight <= card.clientHeight + 1)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('join-keyboard-viewport.png') })
})

for (const pin of ['B123456', 'L123456', 'T123456']) test(`both provider links and the auth callback retain ${pin}`, async ({ page }) => {
  await mockUi(page, 'guest')
  await page.route(API + '/api/v1/auth/providers', route => route.fulfill({ json: { data: { utiverse: true, uticlass: true } } }))
  if (pin.startsWith('T')) {
    await mockTournament(page)
    await page.route(API + '/api/v1/utiplay/tournaments/join/' + pin, route => route.fulfill({ json: { data: { id: tournamentRoom.id, title: tournamentRoom.title, identity_mode: 'account', status: 'lobby' } } }))
  }
  await page.goto('/join?pin=' + pin)
  if (pin.startsWith('T')) {
    await page.getByRole('button', { name: 'Gabung Tournament', exact: true }).click()
    await page.getByRole('link', { name: 'Masuk dengan Google / UtiClass', exact: true }).click()
  } else await page.getByRole('button', { name: pin.startsWith('B') ? 'Masuk & gabung Battle' : 'Masuk & gabung Live Arena', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Masuk atau daftar', exact: true })).toBeVisible()
  let returnTo = ''
  for (const provider of ['Utiverse', 'UtiClass']) {
    const href = await page.getByRole('link', { name: 'Lanjutkan dengan ' + provider, exact: true }).getAttribute('href')
    returnTo = new URL(href!).searchParams.get('return_to')!
    expect(returnTo).toMatch(/^\/\?/)
    const params = new URLSearchParams(returnTo.split('?')[1])
    expect(params.get('view')).toBe('join')
    expect(params.get('pin')).toBe(pin)
  }
  await mockUi(page)
  await page.goto('/auth/callback?return_to=' + encodeURIComponent(returnTo))
  await expect(page).toHaveURL('/join?pin=' + pin)
  await expect(page.getByLabel('PIN room', { exact: true })).toHaveValue(pin)
})
