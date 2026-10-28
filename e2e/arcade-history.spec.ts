import { expect, test, type Page } from '@playwright/test'
import type { ArcadeHistoryEntry, ArcadeHistoryResponse, ArcadeSnapshot } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const historyUrl = '/?game=arcade&view=play&history=1'
const question = { id: 'language', title: 'Bahasa persatuan', type: 'multiple-choice' as const, seconds: 60, prompt: 'Bahasa persatuan yang ditegaskan dalam Sumpah Pemuda adalah ...', options: ['Bahasa Indonesia', 'Bahasa Belanda'], answer: 0, explanation: 'Bahasa Indonesia menjembatani komunikasi masyarakat dari berbagai daerah.' }
const entries: ArcadeHistoryEntry[] = [
  { id: 'sprint-result', pack_id: 'sumpah', title: 'Sumpah Pemuda: Nalar dan Persatuan', subject: 'Umum', mode: 'sprint', version: 2, status: 'finished', score: 0, questions_count: 1, settled_questions: 1, completed_questions: 0, incorrect_questions: 1, timed_out_questions: 0, created_at: '2026-10-27T00:00:00Z', finished_at: '2026-10-27T00:05:00Z' },
  { id: 'learn-result', pack_id: 'sumpah-basic', title: 'Sumpah Pemuda Dasar', subject: 'Umum', mode: 'learn', version: 1, status: 'finished', score: 400, questions_count: 1, settled_questions: 1, completed_questions: 1, incorrect_questions: 0, timed_out_questions: 0, created_at: '2026-10-26T00:00:00Z', finished_at: '2026-10-26T00:02:00Z' },
  { id: 'stage-active', pack_id: 'stage-pack', title: 'Latihan Per Babak', subject: 'IPS', mode: 'staged', version: 1, status: 'ongoing', score: 0, questions_count: 1, settled_questions: 0, completed_questions: 0, incorrect_questions: 0, timed_out_questions: 0, created_at: '2026-10-25T00:00:00Z', finished_at: null },
  { id: 'old-expired', pack_id: 'old-pack', title: 'Latihan yang Kedaluwarsa', subject: 'IPS', mode: 'learn', version: 1, status: 'expired', score: 0, questions_count: 1, settled_questions: 0, completed_questions: 0, incorrect_questions: 0, timed_out_questions: 0, created_at: '2026-10-24T00:00:00Z', finished_at: null },
]

async function mockHistory(page: Page, options: { empty?: boolean; failInitially?: boolean; guest?: boolean; paginate?: boolean } = {}) {
  await mockUi(page, options.guest ? 'guest' : 'teacher')
  const requests: string[] = []
  let fail = options.failInitially ?? false
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const url = new URL(route.request().url())
    requests.push(route.request().method() + ' ' + url.pathname + url.search)
    if (url.pathname.endsWith('/leaderboard')) return route.fulfill({ json: { data: { entries: [], me: null, version: 2, ruleset: 'arcade.competitive.v4' } } })
    if (url.pathname.endsWith('/catalog')) return route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, subjects: [] } } })
    if (url.pathname.endsWith('/runs')) {
      if (options.guest) return route.fulfill({ status: 401, json: { error: { code: 'unauthenticated', message: 'Masuk terlebih dahulu.' } } })
      if (fail) return route.fulfill({ status: 503, json: { error: { code: 'unavailable', message: 'Coba lagi.' } } })
      const filtered = (options.empty ? [] : entries).filter(entry => (!url.searchParams.get('mode') || entry.mode === url.searchParams.get('mode')) && (!url.searchParams.get('status') || entry.status === url.searchParams.get('status')) && entry.title.toLocaleLowerCase().includes((url.searchParams.get('search') ?? '').toLocaleLowerCase()))
      const data: ArcadeHistoryResponse = { data: filtered, summary: options.empty ? { total: 0, finished: 0, ongoing: 0, expired: 0 } : { total: 4, finished: 2, ongoing: 1, expired: 1 }, meta: { page: Number(url.searchParams.get('page') ?? 1), last_page: options.paginate ? 2 : 1, total: filtered.length, per_page: 12 } }
      return route.fulfill({ json: data })
    }
    const entry = entries.find(item => url.pathname.endsWith('/runs/' + item.id))
    if (entry) {
      const finished = entry.status === 'finished'
      const snapshot: ArcadeSnapshot = {
        id: entry.id, pack_id: entry.pack_id, title: entry.title, version: entry.version, ruleset: 'arcade.competitive.v4', sequence: 3,
        index: 0, count: 1, phase: finished ? 'finished' : entry.status === 'expired' ? 'expired' : 'playing', server_now: Date.now(), deadline: entry.status === 'ongoing' ? Date.now() + 120000 : null, remaining_ms: 120000, score: entry.score,
        results: finished ? [{ questionId: question.id, questionType: question.type, title: question.title, status: entry.incorrect_questions ? 'incorrect' : 'complete', found: entry.completed_questions, total: 1, score: entry.score, remainingMs: 0, submitted: entry.incorrect_questions ? 'Bahasa Belanda' : 'Bahasa Indonesia' }] : [],
        feedback: finished ? 'finish' : 'start', question: { ...question, answer: finished ? 0 : -1, explanation: finished ? question.explanation : undefined }, units: 1, puzzle: null, deck: [], order: [0, 1], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
        flow: { mode: entry.mode, seconds: 120, bonusSeconds: 0, bonusCapSeconds: 0 }, review: finished ? [question] : [], solution: null, autoAdvanceAt: null,
      }
      return route.fulfill({ json: { data: snapshot } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  return Object.assign(requests, { recover: () => { fail = false } })
}

for (const width of [320, 1280]) {
  test(`history reopens a completed Sprint and its saved discussion after reload at ${width}px`, async ({ page }) => {
    const requests = await mockHistory(page)
    await page.setViewportSize({ width, height: 800 })
    await page.goto(historyUrl)
    await expect(page.getByRole('heading', { name: 'Riwayat belajar', exact: true })).toBeVisible()
    const list = page.getByRole('list', { name: 'Riwayat putaran Arcade' })
    await expect(list.getByRole('listitem')).toHaveCount(4)
    const card = list.getByRole('article').filter({ has: page.getByRole('heading', { name: entries[0].title, exact: true }) })
    await expect(card).toContainText('Sprint')
    await expect(card).toContainText('1 belum tepat')
    await expect(card).toContainText('27 Okt 2026')
    expect(await page.locator('.am-history').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await page.screenshot({ path: `test-results/arcade-history-overview-${width}.png` })
    await card.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/arcade-history-${width}.png` })
    await card.getByRole('button', { name: 'Lihat hasil & pembahasan', exact: true }).click()
    await expect(page).toHaveURL(/run=sprint-result.*review=1/)
    const review = page.getByRole('dialog', { name: 'Pembahasan putaran' })
    await expect(review).toContainText('Jawabanmu: Bahasa Belanda')
    await expect(review).toContainText('Jawaban benar: Bahasa Indonesia')
    await expect(review).toContainText(question.explanation)
    await page.reload()
    await expect(review).toBeVisible()
    await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
    await page.getByRole('button', { name: 'Riwayat belajar', exact: true }).click()
    await expect(list.getByRole('listitem')).toHaveCount(4)
    expect(requests.some(request => request.startsWith('POST'))).toBe(false)
  })
}

test('mode, status and search filters update history, reset its page, and survive reload', async ({ page }) => {
  const requests = await mockHistory(page, { paginate: true })
  await page.goto(historyUrl)
  await page.getByRole('button', { name: 'Berikutnya', exact: true }).click()
  await expect(page.getByText('Halaman 2 / 2', { exact: true })).toBeVisible()
  await page.getByLabel('Mode yang dimainkan', { exact: true }).selectOption('sprint')
  await page.getByLabel('Status putaran', { exact: true }).selectOption('finished')
  await page.getByLabel('Cari paket dalam riwayat', { exact: true }).fill('Nalar')
  await expect.poll(() => requests.at(-1)).toContain('search=Nalar')
  await expect(page.getByRole('list', { name: 'Riwayat putaran Arcade' }).getByRole('listitem')).toHaveCount(1)
  await expect(page.getByText('Halaman 1 / 2', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Mode yang dimainkan', { exact: true })).toHaveValue('sprint')
  await expect(page.getByLabel('Status putaran', { exact: true })).toHaveValue('finished')
  await expect(page.getByLabel('Cari paket dalam riwayat', { exact: true })).toHaveValue('Nalar')
})

test('opening an unfinished stage continues the saved run without exposing discussion or starting a new run', async ({ page }) => {
  const requests = await mockHistory(page)
  await page.goto(historyUrl)
  await page.getByRole('button', { name: 'Lanjutkan putaran', exact: true }).click()
  await expect(page).toHaveURL(/run=stage-active/)
  await expect(page.getByRole('button', { name: 'Bahasa Indonesia', exact: false })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Pembahasan putaran' })).toHaveCount(0)
  await expect(page.locator('.am-answer-review')).toHaveCount(0)
  expect(requests.some(request => request.startsWith('POST'))).toBe(false)
})

test('a review URL cannot open final discussion while a stage is still running', async ({ page }) => {
  await mockHistory(page)
  await page.goto('/?game=arcade&view=play&run=stage-active&review=1')
  await expect(page.getByRole('button', { name: 'Bahasa Indonesia', exact: false })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Pembahasan putaran' })).toHaveCount(0)
  await expect(page.getByText(question.explanation, { exact: true })).toHaveCount(0)
})

test('empty history explains how recorded play differs from local previews', async ({ page }) => {
  await mockHistory(page, { empty: true })
  await page.goto(historyUrl)
  await expect(page.getByRole('heading', { name: 'Perjalananmu dimulai di sini' })).toBeVisible()
  await expect(page.getByText('Contoh dan pratinjau lokal tidak masuk riwayat.', { exact: false })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Riwayat putaran Arcade' })).toHaveCount(0)
})

test('history recovers from API failure and asks guests to use their playing account', async ({ page }) => {
  const requests = await mockHistory(page, { failInitially: true })
  await page.goto(historyUrl)
  await expect(page.getByRole('alert')).toContainText('Riwayat belum dapat dimuat')
  requests.recover()
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Riwayat putaran Arcade' }).getByRole('listitem')).toHaveCount(4)
  await mockHistory(page, { guest: true })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Masuk untuk melihat perjalanan belajarmu' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Masuk ke UtiPlay', exact: true })).toHaveAttribute('href', /return_to=.*history/)
})

for (const width of [320, 1280]) {
  test(`the Arcade catalog provides a history entry without squeezing its heading at ${width}px`, async ({ page }) => {
    await mockHistory(page)
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/?game=arcade&view=play')
    expect(await page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true }).evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await expect(page.getByText('Buka lagi skor, jawaban & pembahasanmu')).toBeVisible()
    await page.screenshot({ path: `test-results/arcade-history-entry-${width}.png` })
    await page.getByRole('button', { name: 'Riwayat belajar', exact: true }).click()
    await expect(page).toHaveURL(/history=1/)
    await expect(page.getByRole('list', { name: 'Riwayat putaran Arcade' }).getByRole('listitem')).toHaveCount(4)
  })
}


test('returning to a package offers saved discussions before starting another run', async ({ page }) => {
  const requests = await mockHistory(page)
  await page.route(API + '/api/v1/utiplay/arcade/catalog/sumpah', route => route.fulfill({ json: { data: {
    id: 'sumpah', title: entries[0].title, description: 'Belajar persatuan bersama.', subject: 'Umum', version: 2,
    questions_count: 20, types: ['multiple-choice'], ruleset: 'arcade.competitive.v4',
    flow: { mode: 'sprint', seconds: 600, bonusSeconds: 0, bonusCapSeconds: 0 },
  } } }))
  await page.goto('/?game=arcade&view=play&pack=sumpah')
  await expect(page.getByRole('heading', { name: entries[0].title, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Riwayat belajar', exact: true }).click()
  await expect(page).toHaveURL(/history=1/)
  await expect(page.getByRole('button', { name: 'Lihat hasil & pembahasan', exact: true })).toHaveCount(2)
  expect(requests.some(request => request.startsWith('POST'))).toBe(false)
})
