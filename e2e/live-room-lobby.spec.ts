import { expect, test, type Locator, type Page } from '@playwright/test'
import type { LiveSnapshot } from '../src/services/live-api'
import { LIVE_MODE_LABELS, type LiveArenaMode } from '../src/games/live-arena/game-definition'
import { mockUi } from './fixtures/studio'

async function mockLobby(page: Page, mode: LiveArenaMode, role: LiveSnapshot['role'], count: number) {
  await mockUi(page)
  const snapshot: LiveSnapshot = {
    id: 'classroom-lobby', pin: 'L123456', mode, role,
    title: 'Kisi-Kisi ASAS Bahasa Inggris Kelas IX', status: 'lobby', ruleset: 'live.v1',
    round_phase: 'waiting', round: 0, count: 30, capacity: mode === 'arcade-race' ? 100 : 30,
    sequence: 1, server_now: Date.now(), deadline: null, remaining_ms: null, question: null, answered_count: 0, me: null,
    participants: Array.from({ length: count }, (_, index) => ({
      id: 'player-' + index, name: index === 0 ? 'Nadzira Putri Azzahra' : 'Peserta ' + (index + 1),
      score: 0, answered: false, is_me: role === 'participant' && index === 0,
    })),
  }
  await page.route('**/utiplay/rooms/classroom-lobby/**', route => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (new URL(route.request().url()).pathname.endsWith('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
    return route.fulfill({ json: { data: snapshot } })
  })
  await page.goto('/?game=live-arena&room=classroom-lobby')
  return snapshot.capacity
}

async function expectLobbyFits(lobby: Locator) {
  await expect.poll(() => lobby.evaluate(element => {
    const header = element.querySelector('header')!.getBoundingClientRect()
    const main = element.querySelector('main')!
    const footer = element.querySelector('footer')!.getBoundingClientRect()
    return {
      viewportFits: element.clientHeight === window.innerHeight,
      stageFits: element.scrollHeight <= element.clientHeight + 1,
      mainWidthFits: main.scrollWidth <= main.clientWidth + 1,
      mainHeightFits: main.scrollHeight <= main.clientHeight + 1,
      controlsFit: header.top >= 0 && footer.bottom <= window.innerHeight + 1,
    }
  })).toEqual({ viewportFits: true, stageFits: true, mainWidthFits: true, mainHeightFits: true, controlsFit: true })
}

test('Arcade Race host can read the PIN and roster with two players on a projector and phone', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  const capacity = await mockLobby(page, 'arcade-race', 'host', 2)
  const lobby = page.getByRole('region', { name: 'Layar guru Arcade Race' })
  const invite = lobby.getByRole('region', { name: 'Lobby Arcade Race' })
  await expect(invite.getByText('L123456', { exact: true })).toBeVisible({ timeout: 15000 })
  await expect(invite.getByRole('img', { name: 'QR untuk bergabung Arcade Race' })).toBeInViewport()
  await expect(lobby.getByRole('heading', { name: `Peserta (2/${capacity})` })).toBeVisible()
  await expectLobbyFits(lobby)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: test.info().outputPath('lobby-guru-arcade-race.png') })

  await page.setViewportSize({ width: 390, height: 844 })
  await expectLobbyFits(lobby)
  await expect(lobby.getByRole('button', { name: 'Mulai Arcade Race' })).toBeInViewport()
  await expect(lobby.getByRole('button', { name: 'Batalkan room' })).toBeInViewport()
  await expect(invite.getByRole('img', { name: 'QR untuk bergabung Arcade Race' })).toBeInViewport()
})

for (const [mode, label] of Object.entries(LIVE_MODE_LABELS) as [LiveArenaMode, string][]) {
  test(`classroom host lobby fits the projector for ${label}`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    const count = mode === 'arcade-race' ? 100 : mode === 'battle-royale' ? 1 : 0
    const capacity = await mockLobby(page, mode, 'host', count)
    const lobby = page.getByRole('region', { name: 'Layar guru ' + label, exact: true })
    await expect(lobby.getByRole('heading', { name: 'Lobby ' + label })).toBeVisible({ timeout: 15000 })
    await expect(lobby.getByRole('heading', { name: `Peserta (${count}/${capacity})` })).toBeVisible()
    const qr = lobby.getByRole('img', { name: 'QR untuk bergabung ' + label, exact: true })
    await expect.poll(() => qr.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0)
    const start = lobby.getByRole('button', { name: 'Mulai ' + label, exact: true })
    if (count === 100) {
      await expect(start).toBeEnabled()
      await expect(lobby).toHaveClass(/race-arena-theme/)
      await expect(lobby.locator('progress')).toHaveAttribute('value', '100')
      const roster = lobby.getByRole('list', { name: 'Daftar peserta' })
      await expect(roster.getByRole('listitem')).toHaveCount(100)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: test.info().outputPath('lobby-guru-100-peserta.png') })
      await roster.getByText('Peserta 100', { exact: true }).scrollIntoViewIfNeeded()
    } else {
      await expect(start).toBeDisabled()
    }
    await expectLobbyFits(lobby)
    if (mode === 'battle-royale') await page.screenshot({ path: test.info().outputPath('lobby-guru-battle-royale.png') })
    await page.setViewportSize({ width: 960, height: 439 })
    await expectLobbyFits(lobby)
    await lobby.getByRole('button', { name: 'PIN & QR' }).click()
    const share = page.getByRole('dialog', { name: 'PIN & QR ' + label })
    await expect(share.getByLabel('Tautan peserta')).toHaveValue('http://127.0.0.1:5174/join?pin=L123456')
    await share.getByRole('button', { name: 'Tutup detail' }).click()
    await expect(lobby.getByRole('button', { name: 'Layar penuh' })).toBeVisible()
    if (mode === 'battle-royale') {
      await lobby.getByRole('button', { name: 'Batalkan room' }).click()
      const confirm = page.getByRole('dialog', { name: 'Batalkan room?' })
      await expect(confirm).toBeVisible()
      await confirm.getByRole('button', { name: 'Kembali', exact: true }).click()
      await expect(lobby.getByRole('heading', { name: 'Lobby ' + label })).toBeVisible()
    }
  })

  test(`classroom student lobby shows the waiting state on phones for ${label}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    const capacity = await mockLobby(page, mode, 'participant', 3)
    const lobby = page.getByRole('region', { name: 'Layar peserta ' + label, exact: true })
    await expect(lobby.getByRole('heading', { name: 'Lobby ' + label })).toBeVisible()
    await expect(lobby.getByRole('status')).toHaveText('Menunggu guru memulai sesi…')
    await expect(lobby.getByText('Nadzira Putri Azzahra')).toBeVisible()
    await expect(lobby.getByRole('button', { name: 'Mulai ' + label })).toHaveCount(0)
    await expectLobbyFits(lobby)
    if (mode === 'arcade-race') {
      await expect(lobby).toHaveClass(/race-arena-theme/)
      await expect(lobby.getByRole('link', { name: 'Kembali ke Live Arena' })).toHaveAttribute('href', '/?game=live-arena')
      await page.setViewportSize({ width: 390, height: 844 })
      await expectLobbyFits(lobby)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: test.info().outputPath('lobby-siswa-arcade-race.png') })
    }
    if (mode === 'battle-royale') await page.screenshot({ path: test.info().outputPath('lobby-siswa-battle-royale.png') })
    await page.setViewportSize({ width: 568, height: 320 })
    await expectLobbyFits(lobby)
    await lobby.getByRole('button', { name: `Peserta (3/${capacity})` }).click()
    const roster = page.getByRole('dialog', { name: 'Peserta ' + label })
    await expect(roster.getByRole('listitem')).toHaveCount(3)
    await expect(roster.getByText('Nadzira Putri Azzahra (Kamu)')).toBeVisible()
    await roster.getByRole('button', { name: 'Tutup detail' }).click()
    await lobby.getByRole('button', { name: 'Cara main dan aturan' }).click()
    await expect(page.getByRole('dialog', { name: 'Cara main dan aturan ' + label })).toBeVisible()
  })
}
