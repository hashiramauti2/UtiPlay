import { expect, test, type Page } from '@playwright/test'
import type { ArcadeLeaderboard, ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const resultUrl = '/?game=arcade&view=play&run=result-run'
const question = { id: 'planet', type: 'multiple-choice' as const, title: 'Planet kita', prompt: 'Planet tempat kita tinggal?', options: ['Bumi', 'Mars'], answer: 0, seconds: 30 }
const longName = 'Nama Pemain Sangat Panjang yang Harus Tetap Terbaca Seluruhnya'
const longClass = 'IX Rombel Program Bahasa dan Ilmu Pengetahuan'
const entries: ArcadeLeaderboard['entries'] = [
  { rank: 1, name: longName, class_name: longClass, score: 1200, is_me: false },
  { rank: 2, name: 'Pemain Kedua', score: 1100, is_me: false },
  { rank: 3, name: 'Guru dengan Nama Lengkap', score: 1000, is_me: true },
]

async function mockResult(page: Page, options: { newTop?: boolean; muted?: boolean; title?: string; phase?: 'round-result' | 'finished' | 'expired'; ranking?: ArcadeLeaderboard; rankingFails?: boolean; total?: number; completed?: number } = {}) {
  await mockUi(page)
  await page.addInitScript(({ muted }) => {
    localStorage.setItem('utiplay.sound-muted', String(muted))
    const NativeAudio = window.Audio
    const played: string[] = []
    const tracks: HTMLAudioElement[] = []
    Object.assign(window, { resultAudioProbe: { played, tracks } })
    window.Audio = class extends NativeAudio {
      constructor(src?: string) { super(src); tracks.push(this) }
      play() { played.push(new URL(this.src).pathname.split('/').at(-1)!); return super.play() }
    }
  }, { muted: options.muted ?? false })
  let snapshot: ArcadeSnapshot = {
    id: 'result-run', pack_id: 'planet-pack', title: options.title ?? 'Tantangan Planet Kita', version: 2, ruleset: 'arcade.competitive.v3', sequence: 2,
    index: 0, count: 1, phase: options.phase ?? 'finished', server_now: Date.now(), deadline: null, remaining_ms: 0, score: 400,
    results: [{ questionId: question.id, questionType: question.type, title: question.title, status: 'complete', found: 1, total: 1, score: 400, remainingMs: 30000 }],
    feedback: 'complete', question, units: 1, puzzle: null, deck: [], order: [], presentation: {}, found: ['answer'], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
    streak: 0, charges: 0, powerUpsUsed: 0, roundPowerUpsUsed: 0,
    record: { previous_top_score: options.newTop ? 350 : 1200, previous_best_score: 1000, new_top_score: options.newTop ?? false, new_personal_best: options.newTop ?? false },
  }
  if (options.total !== undefined) {
    snapshot.count = options.total
    snapshot.results = Array.from({ length: options.total }, (_, index) => ({ ...snapshot.results[0], questionId: 'q-' + index, status: index < (options.completed ?? 0) ? 'complete' : 'timeout', score: index < (options.completed ?? 0) ? 400 : 50 }))
  }
  const ranking = options.ranking ?? { version: 2, ruleset: snapshot.ruleset, entries, me: { rank: 3, score: 1000, gap: 100 } }
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    if (route.request().url().includes('/leaderboard')) {
      if (options.rankingFails) return route.fulfill({ status: 503, json: { message: 'Peringkat sedang tidak tersedia' } })
      return route.fulfill({ json: { data: ranking } })
    }
    if (route.request().method() === 'POST') snapshot = { ...snapshot, phase: 'finished', sequence: 3, feedback: 'finish' }
    await route.fulfill({ json: { data: snapshot } })
  })
}

test('training target counts completed questions separately from points and partial credit', async ({ page }) => {
  await mockResult(page, { total: 20, completed: 14 })
  await page.goto(resultUrl)
  const target = page.getByRole('group', { name: 'Target latihan', exact: true })
  await expect(target).toContainText('Terus berlatih')
  await expect(target).toContainText('14/20 soal tuntas · 70%')
  await expect(target).toContainText('target 16/20 · 80%')
  await expect(target).toContainText('putaran berikutnya')
  await expect(target).toContainText('hasil antarputaran tidak dijumlahkan')
  await expect(target.getByRole('progressbar')).toHaveAttribute('value', '14')
})

test('training target is achieved at 80 percent in a finished run', async ({ page }) => {
  await mockResult(page, { total: 20, completed: 16 })
  await page.goto(resultUrl)
  await expect(page.getByRole('group', { name: 'Target latihan', exact: true })).toContainText('Target latihan tercapai!')
})

test('expired runs do not receive a completed training target', async ({ page }) => {
  await mockResult(page, { phase: 'expired' })
  await page.goto(resultUrl)
  await expect(page.getByRole('heading', { name: 'Mulai tantangan baru, yuk.' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Target latihan', exact: true })).toHaveCount(0)
})

for (const [width, height] of [[320, 568], [390, 844], [1440, 900], [1920, 880], [1536, 704], [568, 320]]) {
  test(`finished challenge keeps score, target and actions reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await mockResult(page, { newTop: true, title: 'Misi Spreadsheet: IF, COUNTIF, dan SUMIF' })
    await page.goto(resultUrl)
    const metrics = page.locator('.am-result-metrics')
    await expect(metrics).toContainText('400')
    await expect(metrics).toContainText('#3')
    await expect(metrics).toContainText('Rekor 1.000 poin')
    await expect(page.getByRole('list', { name: 'Podium tiga pemain teratas' })).toHaveCount(0)
    await expect(page.getByRole('list', { name: 'Hasil setiap soal' })).toHaveCount(0)
    // The result can scroll on short screens; every section and action must remain reachable.
    for (const selector of ['h1', '.am-finish-score', '.am-training-target', '.am-finish-actions']) {
      const section = page.locator('.am-stage-content').locator(selector)
      await section.scrollIntoViewIfNeeded()
      await expect.poll(() => section.evaluate(node => { const box = node.getBoundingClientRect(); return box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 })).toBe(true)
    }
    await expect.poll(() => page.locator('.am-finish-actions').evaluate(root => Array.from(root.querySelectorAll('button')).every(button => {
      const box = button.getBoundingClientRect()
      const icon = button.querySelector('svg')?.getBoundingClientRect()
      const nodes = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      while (nodes.nextNode()) {
        if (!nodes.currentNode.textContent?.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(nodes.currentNode)
        for (const rect of Array.from(range.getClientRects())) {
          if (rect.left < box.left + 1 || rect.right > box.right - 1 || rect.top < box.top || rect.bottom > box.bottom) return false
          if (icon && rect.left < icon.right && rect.right > icon.left && rect.top < icon.bottom && rect.bottom > icon.top) return false
        }
      }
      return true
    }))).toBe(true)
    await page.screenshot({ path: `test-results/arcade-results-${width}.png` })
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Leaderboard', exact: true })).toBeVisible()
    await expect(page.getByText('101 poin lagi untuk melewati peringkat di atas.', { exact: true })).toBeVisible()
    const podium = page.getByRole('list', { name: 'Podium tiga pemain teratas' })
    await expect(podium.getByRole('listitem')).toHaveCount(3)
    await expect(podium.getByText(longName, { exact: true })).toBeVisible()
    await expect(podium.getByText('Kelas ' + longClass, { exact: true })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Peringkat pemain' }).getByText('Kelas ' + longClass, { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await expect(page.getByRole('list', { name: 'Peringkat pemain' }).getByRole('listitem')).toHaveCount(3)
    await page.screenshot({ path: `test-results/arcade-ranking-popup-${width}.png` })
    await page.getByRole('button', { name: 'Tutup detail' }).click()
    await expect(page.getByRole('button', { name: 'Leaderboard', exact: true })).toBeFocused()
    await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
    await expect(page.getByRole('list', { name: 'Hasil setiap soal' }).getByRole('listitem')).toHaveCount(1)
  })
}

for (const count of [0, 1, 2]) {
  test(`podium handles ${count} recorded players without inventing opponents`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 })
    await mockResult(page, { ranking: { version: 2, ruleset: 'arcade.competitive.v3', entries: entries.slice(0, count).map(entry => ({ ...entry, rank: 1, score: 1200 })), me: null } })
    await page.goto(resultUrl)
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    if (count === 0) {
      await expect(page.getByText('Belum ada rekor. Jadilah pemain pertama yang menuntaskan paket ini!', { exact: true })).toBeVisible()
      await expect(page.getByRole('list', { name: 'Podium tiga pemain teratas' })).toHaveCount(0)
    } else {
      const podium = page.getByRole('list', { name: 'Podium tiga pemain teratas' })
      await expect(podium.getByText('#1', { exact: true })).toHaveCount(count)
      await expect(podium.getByText('Belum ada pemain', { exact: true })).toHaveCount(3 - count)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const newTop of [true, false]) {
  test(`confirmed ${newTop ? 'new record plays epic audio once' : 'tied or lower finish plays normal win audio'}`, async ({ page }) => {
    await mockResult(page, { newTop, phase: 'round-result' })
    await page.goto(resultUrl)
    await page.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
    const cue = newTop ? 'epic-rank.mp3' : 'win.mp3'
    await expect.poll(() => page.evaluate(filename => (window as unknown as { resultAudioProbe: { played: string[] } }).resultAudioProbe.played.filter(name => name === filename).length, cue)).toBe(1)
    await expect.poll(() => page.evaluate(filename => (window as unknown as { resultAudioProbe: { tracks: HTMLAudioElement[] } }).resultAudioProbe.tracks.some(track => track.src.endsWith(filename) && track.currentTime > 0 && !track.paused), cue)).toBe(true)
    const otherCue = newTop ? 'win.mp3' : 'epic-rank.mp3'
    expect(await page.evaluate(filename => (window as unknown as { resultAudioProbe: { played: string[] } }).resultAudioProbe.played.includes(filename), otherCue)).toBe(false)
    await expect(page.getByText('Rekor tertinggi baru saat finis!', { exact: true })).toHaveCount(newTop ? 1 : 0)
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await page.getByRole('button', { name: 'Segarkan peringkat', exact: true }).click()
    expect(await page.evaluate(filename => (window as unknown as { resultAudioProbe: { played: string[] } }).resultAudioProbe.played.filter(name => name === filename).length, cue)).toBe(1)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
    await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
    await page.getByRole('button', { name: 'Segarkan peringkat', exact: true }).click()
    expect(await page.evaluate(() => (window as unknown as { resultAudioProbe: { played: string[] } }).resultAudioProbe.played.filter(name => ['win.mp3', 'epic-rank.mp3'].includes(name)))).toEqual([])
  })
}

test('muting suppresses the special record sound', async ({ page }) => {
  await mockResult(page, { newTop: true, muted: true, phase: 'round-result' })
  await page.goto(resultUrl)
  await page.getByRole('button', { name: 'Simpan dan lihat hasil', exact: true }).click()
  await expect(page.getByText('Rekor tertinggi baru saat finis!', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { resultAudioProbe: { played: string[] } }).resultAudioProbe.played)).toEqual([])
})

test('leaderboard failure keeps the saved score and retry accessible', async ({ page }) => {
  await mockResult(page, { rankingFails: true })
  await page.goto(resultUrl)
  await expect(page.locator('.am-result-metrics')).toContainText('400')
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Peringkat belum dapat dimuat')
  await expect(page.getByRole('button', { name: 'Segarkan peringkat', exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Podium tiga pemain teratas' })).toHaveCount(0)
})

test('players outside the visible top fifty still see their personal rank', async ({ page }) => {
  await mockResult(page, { ranking: { version: 2, ruleset: 'arcade.competitive.v3', entries: entries.map(entry => ({ ...entry, is_me: false })), me: { rank: 51, score: 400, gap: 50 } } })
  await page.goto(resultUrl)
  await expect(page.locator('.am-result-metrics')).toContainText('#51')
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
  await expect(page.getByText('51 poin lagi untuk melewati peringkat di atas.', { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Podium tiga pemain teratas' })).toBeVisible()
})

test('expired runs show temporary points without a podium or record badge', async ({ page }) => {
  await mockResult(page, { phase: 'expired' })
  await page.goto(resultUrl)
  await expect(page.getByText('POIN SEMENTARA · TIDAK DIPERINGKATKAN', { exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Podium tiga pemain teratas' })).toHaveCount(0)
  await expect(page.getByText('Rekor tertinggi baru saat finis!', { exact: true })).toHaveCount(0)
})
