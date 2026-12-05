import { expect, test, type Locator } from '@playwright/test'
import type { LiveParticipant, LiveSnapshot } from '../src/services/live-api'
import { mockUi } from './fixtures/studio'

const finalRowsFit = (ranking: Locator) => ranking.evaluate(node => {
  const main = node.closest('main')!
  const rows = Array.from(node.children)
  return main.scrollWidth <= main.clientWidth + 1 && rows.every((row, index) => {
    const bounds = row.getBoundingClientRect()
    const contentFits = Array.from(row.children).every(child => {
      const content = child.getBoundingClientRect()
      return content.height === 0 || (content.top >= bounds.top && content.bottom <= bounds.bottom)
    })
    return contentFits && rows.slice(0, index).every(other => {
      const previous = other.getBoundingClientRect()
      return previous.right <= bounds.left || previous.bottom <= bounds.top
    })
  })
})

test('projector stays full screen from lobby to results and animates changes across ten ranks', async ({ page }) => {
  test.setTimeout(45000)
  await page.setViewportSize({ width: 1672, height: 941 })
  await mockUi(page)
  let players: LiveParticipant[] = Array.from({ length: 10 }, (_, index) => ({
    id: 'person-' + index, name: 'Peserta ' + (index + 1), score: 1000 - index * 100,
    completed: 1, finished: false, answered: false, is_me: false, rank: index + 1,
  }))
  let status: LiveSnapshot['status'] = 'lobby'
  let sequence = 1
  let deadline: number | null = null
  const snapshot = (): LiveSnapshot => ({
    id: 'race-room', pin: 'L123456', mode: 'arcade-race', ruleset: 'arcade-race.v1', title: 'Paket simulasi kelas',
    role: 'host', status, race_seconds: 335, round_phase: 'waiting', round: 0, count: 10, sequence, server_now: Date.now(), deadline,
    remaining_ms: null, capacity: 30, question: null, participants: players, answered_count: 0, me: null,
  })
  await page.route('**/utiplay/rooms/race-room/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/realtime')) return route.fulfill({ json: { data: null } })
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/commands')) {
      const { action } = route.request().postDataJSON()
      status = action === 'start' ? 'countdown' : 'finished'
      deadline = action === 'start' ? Date.now() + 3000 : null
      sequence++
    }
    if (path.endsWith('/results')) return route.fulfill({ json: { data: { room: snapshot(), records: [] } } })
    return route.fulfill({ json: { data: snapshot() } })
  })
  await page.addInitScript(() => {
    let fullscreen = false
    Object.defineProperties(document, {
      fullscreenEnabled: { get: () => true },
      fullscreenElement: { get: () => fullscreen ? document.documentElement : null },
      exitFullscreen: { value: async () => { fullscreen = false; document.dispatchEvent(new Event('fullscreenchange')) } },
    })
    Element.prototype.requestFullscreen = async () => { fullscreen = true; document.dispatchEvent(new Event('fullscreenchange')) }
    const animate = Element.prototype.animate
    Element.prototype.animate = function (keyframes, options) {
      if (this instanceof HTMLElement && this.dataset.participant) this.dataset.positionAnimated = 'true'
      return animate.call(this, keyframes, options)
    }
  })
  await page.goto('/?game=live-arena&room=race-room')
  const projector = page.getByRole('region', { name: 'Layar guru Arcade Race' })
  await expect(projector.getByRole('heading', { name: 'Lobby Arcade Race' })).toBeVisible({ timeout: 15000 })
  await projector.getByRole('button', { name: 'Layar penuh', exact: true }).click()
  await expect(projector.getByRole('button', { name: 'Keluar layar penuh' })).toBeVisible()
  await projector.getByRole('button', { name: 'Mulai Arcade Race' }).click()
  await expect(projector.getByRole('heading', { name: 'Bersiap untuk balapan' })).toBeVisible()
  status = 'active'
  deadline = Date.now() + 275000
  sequence++
  await expect(projector.getByRole('timer')).toHaveText(/^4:[0-9]{2}$/)
  const ranking = projector.getByRole('list', { name: 'Daftar peringkat sementara' })
  await expect(ranking.getByRole('listitem')).toHaveCount(10)
  const fits = await ranking.evaluate(node => node.getBoundingClientRect().bottom <= node.closest('main')!.getBoundingClientRect().bottom)
  expect(fits).toBe(true)
  await expect(projector).toHaveClass(/race-scene-ready/)
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(0, 0)
  await page.screenshot({ path: test.info().outputPath('race-projector-reference.png') })
  await page.setViewportSize({ width: 1280, height: 720 })
  const fitProjection = await ranking.evaluate(node => {
    const main = node.closest('main')!
    const bounds = node.getBoundingClientRect()
    return main.scrollWidth <= main.clientWidth + 1 && bounds.bottom <= main.getBoundingClientRect().bottom
  })
  expect(fitProjection).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  const fitPhone = await ranking.evaluate(node => node.closest('main')!.scrollWidth <= node.closest('main')!.clientWidth + 1)
  expect(fitPhone).toBe(true)
  await expect(projector.getByRole('button', { name: 'Akhiri sesi' })).toBeVisible()
  await page.setViewportSize({ width: 1672, height: 941 })
  await page.waitForResponse(response => response.url().includes('/rooms/race-room/snapshot'))
  players = [{ ...players[9], score: 1350 }, ...players.slice(0, 9)].map((player, index) => ({ ...player, rank: index + 1 }))
  sequence++
  const leader = ranking.getByRole('listitem').first()
  await expect(leader).toContainText('Peserta 10')
  await expect(leader).toHaveAttribute('data-position-animated', 'true')
  await projector.getByRole('button', { name: 'PIN & QR' }).click()
  const dialog = page.getByRole('dialog', { name: 'PIN & QR Arcade Race' })
  await expect(dialog.getByLabel('Tautan peserta')).toHaveValue('http://127.0.0.1:5174/join?pin=L123456')
  await dialog.getByRole('button', { name: 'Tutup detail' }).click()
  await expect(projector.getByRole('button', { name: 'Keluar layar penuh' })).toBeVisible()
  players = [{ ...players[0], rank: 1 }, { ...players[1], rank: 1, score: players[0].score }, ...players.slice(2)]
  status = 'finished'
  deadline = null
  sequence++
  const podium = projector.getByRole('region', { name: 'Podium Arcade Race' })
  await expect(podium.locator('[data-rank="1"]')).toContainText('Peserta 10')
  await expect(podium.locator('[data-rank="1"]')).toContainText('Peserta 1')
  await expect(podium.locator('[data-rank="2"]')).toHaveCount(0)
  await expect(projector.getByRole('button', { name: 'Keluar layar penuh' })).toBeVisible()
  await expect.poll(() => finalRowsFit(projector.getByRole('list', { name: 'Daftar peringkat akhir' }))).toBe(true)
})

test('projector pages one hundred ranks from top to bottom without scrolling', async ({ page }) => {
  test.setTimeout(45000)
  await page.setViewportSize({ width: 1672, height: 941 })
  await mockUi(page)

  const participants: LiveParticipant[] = Array.from({ length: 100 }, (_, index) => ({
    id: 'classmate-' + index, name: 'Peserta ' + (index + 1), score: 15000 - index * 120, rank: index + 1,
    completed: 4, finished: false, answered: false, is_me: false,
  }))
  const startedAt = Date.now()
  let status: LiveSnapshot['status'] = 'active'
  const snapshot = (): LiveSnapshot => ({
    id: 'wide-race', pin: 'L123456', mode: 'arcade-race', ruleset: 'arcade-race.v1', title: 'Simulasi 100 peserta',
    role: 'host', status, race_seconds: 300, round_phase: 'waiting', round: 0, count: 10,
    sequence: status === 'active' ? 1 : 2, server_now: Date.now(), deadline: status === 'active' ? startedAt + 235000 : null,
    remaining_ms: null, capacity: 100, question: null, participants, answered_count: 0, me: null,
  })
  await page.route('**/utiplay/rooms/wide-race/**', route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/realtime')) return route.fulfill({ json: { data: { enabled: false } } })
    if (path.endsWith('/results')) return route.fulfill({ json: { data: { room: snapshot(), records: [] } } })
    return route.fulfill({ json: { data: snapshot() } })
  })
  await page.goto('/?game=live-arena&room=wide-race')
  const projector = page.getByRole('region', { name: 'Layar guru Arcade Race' })
  const ranking = projector.getByRole('list', { name: 'Daftar peringkat sementara' })
  const previous = projector.getByRole('button', { name: 'Peringkat sebelumnya' })
  const next = projector.getByRole('button', { name: 'Peringkat berikutnya' })
  const range = projector.getByRole('navigation', { name: 'Halaman papan peringkat' }).getByRole('status')

  await expect(range).toHaveText('1–10 dari 100', { timeout: 15000 })
  await expect(previous).toBeDisabled()
  await expect(ranking).toHaveAttribute('start', '1')
  await expect(ranking.getByRole('listitem')).toHaveCount(10)

  const fitsViewport = () => ranking.evaluate(node => {
    const main = node.closest('main')!
    const stage = main.parentElement!
    const rows = Array.from(node.children).map(row => row.getBoundingClientRect())
    return {
      allWithinMain: rows.every(row => row.y >= main.getBoundingClientRect().y && row.bottom <= main.getBoundingClientRect().bottom + 1),
      columnOrder: rows.slice(0, 5).every((row, index) => row.x === rows[0].x && (!index || row.y > rows[index - 1].y)) &&
        rows.slice(5).every((row, index) => row.x === rows[5].x && row.x > rows[index].x && row.y === rows[index].y),
      viewportHeight: stage.clientHeight === window.innerHeight,
      mainFits: main.scrollHeight <= main.clientHeight + 1 && main.scrollWidth <= main.clientWidth + 1,
    }
  })
  const viewFits = { allWithinMain: true, columnOrder: true, viewportHeight: true, mainFits: true }
  await expect.poll(fitsViewport).toEqual(viewFits)
  await expect(projector).toHaveClass(/race-scene-ready/)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: test.info().outputPath('race-projector-100-peserta.png') })

  await next.click()
  await expect(range).toHaveText('11–20 dari 100')
  await expect(ranking).toHaveAttribute('start', '11')
  await expect(ranking.getByRole('listitem').first()).toContainText('Peserta 11')
  await expect(ranking.getByRole('listitem').last()).toContainText('Peserta 20')
  await expect.poll(fitsViewport).toEqual(viewFits)
  await next.press('ArrowRight')
  await expect(range).toHaveText('21–30 dari 100')
  for (let start = 31; start <= 91; start += 10) {
    await next.click()
    await expect(range).toHaveText(start + '–' + (start + 9) + ' dari 100')
  }
  await expect(ranking.getByRole('listitem').last()).toContainText('Peserta 100')
  await expect(next).toBeDisabled()
  await previous.click()
  await expect(range).toHaveText('81–90 dari 100')

  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 568, height: 320 }]) {
    await page.setViewportSize(viewport)
    await expect.poll(fitsViewport).toEqual(viewFits)
  }

  status = 'finished'
  const finalRanking = projector.getByRole('list', { name: 'Daftar peringkat akhir' })
  await expect(finalRanking.getByRole('listitem')).toHaveCount(10)
  await expect(range).toHaveText('1–10 dari 100')
  await next.click()
  await expect(range).toHaveText('11–20 dari 100')
  await expect(projector.getByRole('button', { name: 'Buka rekap kelas' })).toBeVisible()
  await expect.poll(() => finalRowsFit(finalRanking)).toBe(true)
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1672, height: 941 }]) {
    await page.setViewportSize(viewport)
    await expect.poll(() => finalRowsFit(finalRanking)).toBe(true)
    await expect.poll(() => finalRanking.evaluate(node => {
      const main = node.closest('main')!
      return main.scrollHeight <= main.clientHeight + 1
    })).toBe(true)
  }
  await page.screenshot({ path: test.info().outputPath('race-results-100-peserta.png') })
})

test('final podium and ranking fit two racers on a projector and small phones', async ({ page }) => {
  await page.setViewportSize({ width: 1672, height: 941 })
  await mockUi(page)
  const longName = 'Fajar Pratama Muhammad Akbar Ramadhan'
  const participants: LiveParticipant[] = ['Nadia Ramadhani', longName].map((name, index) => ({
    id: 'finish-' + index, name, score: 14250 - index * 2440, rank: index + 1,
    completed: 40, finished: true, answered: false, is_me: false,
  }))
  const snapshot: LiveSnapshot = {
    id: 'finished-race', pin: 'L123456', mode: 'arcade-race', ruleset: 'arcade-race.v1', title: 'Kisi-Kisi ASAS Bahasa Inggris Kelas IX',
    role: 'host', status: 'finished', race_seconds: 300, round_phase: 'waiting', round: 0, count: 40, sequence: 1,
    server_now: Date.now(), deadline: null, remaining_ms: null, capacity: 100, question: null, participants, answered_count: 0, me: null,
  }
  await page.route('**/utiplay/rooms/finished-race/**', route => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'OPTIONS') return route.fallback()
    if (path.endsWith('/realtime')) return route.fulfill({ json: { data: null } })
    if (path.endsWith('/results')) return route.fulfill({ json: { data: { room: snapshot, records: [] } } })
    return route.fulfill({ json: { data: snapshot } })
  })

  await page.goto('/?game=live-arena&room=finished-race')
  const projector = page.getByRole('region', { name: 'Layar guru Arcade Race' })
  const podium = projector.getByRole('region', { name: 'Podium Arcade Race' })
  const ranking = projector.getByRole('list', { name: 'Daftar peringkat akhir' })
  await expect(podium.getByRole('img', { name: 'Peringkat 1' })).toBeVisible()
  await expect(podium.getByRole('img', { name: 'Peringkat 2' })).toBeVisible()
  await expect(podium.getByRole('img', { name: 'Peringkat 3' })).toHaveCount(0)
  await expect(podium.getByText(longName, { exact: true })).toBeVisible()
  await expect(ranking.getByText('40/40 soal · Selesai')).toHaveCount(2)
  await expect(ranking.getByText('11.810')).toBeVisible()
  await expect(projector).toHaveClass(/race-scene-ready/)
  await page.evaluate(() => document.fonts.ready)
  await expect.poll(() => finalRowsFit(ranking)).toBe(true)
  await page.screenshot({ path: test.info().outputPath('race-results-projector.png') })

  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 568, height: 320 }]) {
    await page.setViewportSize(viewport)
    await expect.poll(() => finalRowsFit(ranking)).toBe(true)
    await expect(projector.getByRole('button', { name: 'Buka rekap kelas' })).toBeInViewport()
    await expect(projector.getByRole('link', { name: 'Kembali ke Live Arena' })).toBeInViewport()
    if (viewport.width === 390) await page.screenshot({ path: test.info().outputPath('race-results-phone.png') })
  }
  await projector.getByRole('button', { name: 'Buka rekap kelas' }).click()
  await expect(page.getByRole('dialog', { name: 'Rekap kelas' })).toBeVisible()
})
