import { expect, test, type Page } from '@playwright/test'
import readExcelFile from 'read-excel-file/node'
import { mockUi } from './fixtures/studio'
import { closeArcadeFlow, openArcadeFlow } from './fixtures/arcade-editor'
import type { ActivitySession, PresenceHeartbeat } from '../src/services/presence-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const packId = 'asesmen-sumpah-pemuda'
const flow = { mode: 'assessment', seconds: 600, bonusSeconds: 0, bonusCapSeconds: 0 }
const identity = {
  status: 'verified',
  message: 'Identitas terverifikasi.',
  school_id: 'school-1',
  directory_student_id: 'dir-student-1',
  name: 'Rani Pratiwi',
  class_external_id: 'class-9a',
  class_name: 'IX A',
}
const access = {
  is_assessment: true,
  identity,
  participant: { id: 'participant-1', name: 'Rani Pratiwi', class_external_id: 'class-9a', class_name: 'IX A', extra_attempts: 0 },
  status: 'not_started',
  attempt_limit: 2,
  extra_attempts: 0,
  max_attempts: 2,
  used_attempts: 0,
  remaining_attempts: 2,
  finished_attempts: 0,
  average: null,
  passing_score: 75,
  passed: false,
  final: false,
  attempts: [],
  remedial: null,
  review_policy: 'after_all_windows_close',
  review_available: false,
  review_release_at: null,
  opens_at: null,
  closes_at: null,
  extended_until: null,
  effective_closes_at: null,
  schedule_status: 'always',
  is_locked: false,
  can_start_new: true,
  can_start_remedial: false,
  can_resume: false,
  ongoing_run: null,
  ready_run_id: null,
  blocked_reason: null,
  student_blocked_reason: null,
  is_teacher: false,
  is_owner_preview: false,
  is_ranked: true,
}
const summary = {
  id: packId,
  short_code: 'asesmen123',
  title: 'Asesmen Sumpah Pemuda',
  description: 'Asesmen kelas IX tentang Sumpah Pemuda.',
  subject: 'Sejarah',
  version: 1,
  ruleset: 'arcade.assessment.v1',
  questions_count: 2,
  types: ['multiple-choice'],
  flow,
  assessment: { passing_score: 75, review: 'after_attempt', classrooms: [{ id: 'class-9a', name: 'IX A' }] },
  my_access: access,
}
const playingQuestion = {
  id: 'q1',
  type: 'multiple-choice',
  title: 'Sumpah Pemuda',
  prompt: 'Kapan Sumpah Pemuda diperingati?',
  options: ['28 Oktober', '17 Agustus'],
  answer: -1,
  seconds: 30,
}

function readySnapshot() {
  return {
    id: 'assessment-ready-run',
    pack_id: packId,
    title: summary.title,
    version: 1,
    ruleset: summary.ruleset,
    sequence: 0,
    phase: 'ready',
    index: 0,
    count: 2,
    server_now: Date.now(),
    deadline: null,
    remaining_ms: 0,
    score: 0,
    results: [],
    feedback: 'ready',
    flow,
    question: { id: '', type: 'multiple-choice', title: '', prompt: '', options: [], answer: -1, seconds: 0 },
    units: 0,
    puzzle: null,
    deck: [],
    order: [],
    presentation: {},
    found: [],
    opened: [],
    revealUntil: null,
    arrangement: [],
    fill: [],
    hintUsed: false,
    attempt_number: 1,
    run_kind: 'main',
    assessment: access,
  }
}

function playingSnapshot() {
  return {
    ...readySnapshot(),
    sequence: 1,
    phase: 'playing',
    feedback: 'start',
    deadline: Date.now() + 600_000,
    remaining_ms: 600_000,
    question: playingQuestion,
    units: 1,
    order: [0, 1],
  }
}

function finishedSnapshot(reviewAvailable: boolean) {
  return {
    ...readySnapshot(),
    sequence: 4,
    phase: 'finished',
    feedback: 'finished',
    score: 50,
    count: 2,
    correct_count: 1,
    questions_total: 2,
    results: [
      { questionId: 'q1', title: 'Sumpah Pemuda', questionType: 'multiple-choice', status: 'complete', score: 100, found: 1, total: 1, powerUpsUsed: 0 },
      { questionId: 'q2', title: 'Kongres Pemuda', questionType: 'true-false', status: 'incorrect', score: 0, found: 0, total: 1, powerUpsUsed: 0 },
    ],
    review: [],
    assessment: { ...access, used_attempts: 1, remaining_attempts: 1, finished_attempts: 1, average: 50, status: 'failed', review_available: reviewAvailable },
  }
}

async function mockDirectoryRoster(page: Page) {
  await page.route(API + '/api/v1/utiplay/directory/classes**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/students')) {
      return route.fulfill({
        json: {
          data: {
            classroom: { id: 'cls-9a', name: 'IX A', level: '9', year_name: '2026/2027' },
            students: [
              { id: 'stu-1', name: 'Alya Putri', nis: null, nisn: null, gender: null, identity_mapping: { status: 'verified' } },
              { id: 'stu-2', name: 'Zaki Pratama', nis: null, nisn: null, gender: null, identity_mapping: { status: 'not_seen' } },
            ],
          },
        },
      })
    }
    return route.fulfill({
      json: {
        data: {
          configured: true,
          synced_at: null,
          revision: 1,
          classes: [{ id: 'cls-9a', name: 'IX A', level: '9', year_name: '2026/2027', students_count: 2 }],
        },
      },
    })
  })
}

async function setupRun(page: Page, options: { identity?: unknown; snapshot: () => unknown; failStart?: boolean } = { snapshot: readySnapshot }) {
  await mockUi(page)
  const actions: string[] = []
  let current = options.snapshot()
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/commands')) {
      actions.push(route.request().postDataJSON().action)
      if (options.failStart) return route.fulfill({ status: 503, json: { message: 'Koneksi belum siap' } })
      current = playingSnapshot()
      return route.fulfill({ json: { data: current } })
    }
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity: options.identity ?? identity, assessments: [summary] } } })
    }
    if (path.endsWith('/leaderboard')) {
      return route.fulfill({ json: { data: { version: 1, ruleset: summary.ruleset, entries: [], me: null } } })
    }
    if (path.endsWith(`/catalog/${packId}`)) {
      return route.fulfill({ json: { data: summary } })
    }
    return route.fulfill({ json: { data: current } })
  })
  return actions
}

test('Arcade Lobby displays prominent Asesmen Saya shortcut beside Riwayat belajar', async ({ page }) => {
  await setupRun(page)
  await page.route(API + '/api/v1/utiplay/arcade/catalog**', (route) => route.fulfill({
    json: { data: [], meta: { current_page: 1, last_page: 1, total: 0, subjects: [] } },
  }))
  await page.goto('/?game=arcade&view=play')
  const shortcut = page.getByRole('button', { name: 'Asesmen Saya', exact: true })
  await expect(shortcut).toBeVisible({ timeout: 20000 })
  await shortcut.click()
  await expect(page).toHaveURL(/view=assessments/)
  await expect(page.getByRole('heading', { name: 'Asesmen kelas', exact: true })).toBeVisible()
})

test('Asesmen Saya lists the verified class assessment and explains the fixed rule set', async ({ page }) => {
  await setupRun(page)
  await page.goto('/?game=arcade&view=assessments')
  await expect(page.getByRole('heading', { name: 'Asesmen kelas', exact: true })).toBeVisible({ timeout: 20000 })
  const card = page.locator('.am-assess-card')
  await expect(card).toHaveCount(1)
  await expect(card).toContainText('Asesmen Sumpah Pemuda')
  await expect(card).toContainText('Belum mengerjakan')
  await expect(card).toContainText('2')
  await expect(card.getByRole('button', { name: 'Mulai percobaan 1', exact: true })).toBeVisible()

  await card.getByRole('button', { name: 'Info asesmen Asesmen Sumpah Pemuda', exact: true }).click()
  const infoDialog = page.getByRole('dialog', { name: 'Info asesmen', exact: true })
  await expect(infoDialog).toBeVisible()
  await expect(infoDialog).toContainText('Asesmen kelas IX tentang Sumpah Pemuda.')
})

test('assessment champion strip shows the top student and opens Papan Rekor', async ({ page }) => {
  await mockUi(page)
  const championSummary = { ...summary, champion: { name: 'Alya Putri', class_name: 'IX A', score: 100 } }
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity, assessments: [championSummary] } } })
    }
    if (path.endsWith('/leaderboard')) {
      return route.fulfill({ json: { data: {
        version: 1,
        ruleset: summary.ruleset,
        entries: [{ rank: 1, name: 'Alya Putri', class_name: 'IX A', score: 100, active_ms: 32_000, is_me: true }],
        me: { rank: 1, score: 100, active_ms: 32_000, gap: null },
      } } })
    }
    return route.fulfill({ json: { data: readySnapshot() } })
  })

  await page.goto('/?game=arcade&view=assessments')
  const strip = page.getByRole('button', { name: 'Juara Asesmen Sumpah Pemuda: Alya Putri. Lihat Papan Rekor', exact: true })
  await expect(strip).toBeVisible({ timeout: 20000 })
  await expect(strip).toContainText('Juara 1 · Kelas IX A')
  await expect(strip).toContainText('100')
  await strip.click()

  const records = page.getByRole('dialog', { name: 'Papan Rekor', exact: true })
  await expect(records.getByRole('list', { name: 'Peringkat pemain' })).toContainText('Alya Putri')
})

test('assessment cards stay compact in two columns on a phone', async ({ page }) => {
  await mockUi(page)
  const assessments = [
    { ...summary, champion: { name: 'Alya Putri', class_name: 'IX A', score: 100 } },
    { ...summary, id: 'asesmen-bahasa', title: 'Asesmen Bahasa Indonesia Kelas IX', subject: 'Bahasa Indonesia' },
  ]
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity, assessments } } })
    }
    return route.fulfill({ json: { data: readySnapshot() } })
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?game=arcade&view=assessments')
  const cards = page.locator('.am-assess-card')
  await expect(cards).toHaveCount(2, { timeout: 20000 })
  const boxes = await cards.evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect()
    return { left: box.left, right: box.right, top: box.top }
  }))

  expect(boxes[1].left).toBeGreaterThan(boxes[0].left)
  expect(Math.abs(boxes[1].top - boxes[0].top)).toBeLessThan(2)
  expect(boxes[1].right).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await expect(cards.first().getByText('Belum mengerjakan', { exact: true })).toBeVisible()
})

test('assessment card keeps enlarged text inside its bounds on a narrow phone', async ({ page }) => {
  await setupRun(page)
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/?game=arcade&view=assessments')
  const card = page.locator('.am-assess-card')
  await expect(card).toHaveCount(1, { timeout: 20000 })

  await page.addStyleTag({ content: `
    .am-assess-body h2 { font-size: 32px !important; }
    .am-assess-body .am-mode-badge,
    .am-assess-body .am-card-meta,
    .am-assess-body .am-card-access-note { font-size: 24px !important; }
    .am-assess-status { font-size: 18px !important; }
    .am-assess-average { font-size: 20px !important; }
    .am-assess-actions .am-play-button,
    .am-assess-review-latest { font-size: 24px !important; }
  ` })
  await page.evaluate(async () => { await document.fonts.ready })

  const overflow = await card.evaluate((node) => {
    const bounds = node.getBoundingClientRect()
    return Array.from(node.querySelectorAll<HTMLElement>('*')).flatMap((element) => {
      const style = getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden' || !element.textContent?.trim()) return []
      const box = element.getBoundingClientRect()
      const outside = box.left < bounds.left - 1 || box.right > bounds.right + 1 || box.top < bounds.top - 1 || box.bottom > bounds.bottom + 1
      const contentOverflow = element.scrollWidth > element.clientWidth + 1
      return outside || contentOverflow ? [{ name: element.className, text: element.textContent?.trim().slice(0, 60), outside, contentOverflow }] : []
    })
  })
  expect(overflow).toEqual([])
})

async function setupBlockedAssessment(page: Page, myAccess: unknown) {
  await mockUi(page)
  const blockedSummary = { ...summary, my_access: myAccess }
  let starts = 0
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/runs')) {
      starts += 1
      return route.fulfill({ status: 500, json: { message: 'Tidak boleh memulai percobaan baru.' } })
    }
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity, assessments: [blockedSummary] } } })
    }
    if (path.endsWith(`/catalog/${packId}`)) {
      return route.fulfill({ json: { data: blockedSummary } })
    }
    if (path.endsWith('/leaderboard')) {
      return route.fulfill({ json: { data: {
        version: 1,
        ruleset: summary.ruleset,
        entries: [{ rank: 1, name: 'Bima Putra', class_name: 'IX B', score: 100, active_ms: 38_000, is_me: false }],
        me: null,
      } } })
    }
    return route.fulfill({ json: { data: readySnapshot() } })
  })
  return { starts: () => starts }
}

test('Teacher Asesmen Saya shows Uji Coba and asks for a NISN before starting', async ({ page }) => {
  await mockUi(page)
  const teacherAccess = {
    ...access,
    identity: { ...identity, status: 'not_uticlass', is_teacher: true },
    participant: null,
    status: 'not_started',
    attempt_limit: null,
    max_attempts: null,
    used_attempts: 0,
    remaining_attempts: null,
    is_teacher: true,
    is_owner_preview: true,
    is_ranked: false,
  }
  const teacherSummary = { ...summary, cover: { preset: 'cards', image: '/assets/arcade/lobby-hero.webp' }, my_access: teacherAccess }
  let posted: Record<string, unknown> | null = null
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() === 'POST' && path.endsWith('/runs')) {
      posted = route.request().postDataJSON()
      return route.fulfill({ json: { data: readySnapshot() } })
    }
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity: { ...identity, status: 'not_uticlass', is_teacher: true }, assessments: [teacherSummary] } } })
    }
    if (path.endsWith(`/catalog/${packId}`)) {
      return route.fulfill({ json: { data: teacherSummary } })
    }
    return route.fulfill({ json: { data: readySnapshot() } })
  })

  await page.goto('/?game=arcade&view=assessments')
  const card = page.locator('.am-assess-card')
  await expect(card).toHaveCount(1)
  await expect(card.locator('img[data-cover-loaded]')).toHaveCount(1)
  await expect(card.locator('.am-cover-sprite')).toBeHidden()
  await card.getByRole('button', { name: 'Uji Coba', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Uji Coba Asesmen', exact: true })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Masuk dengan NISN', exact: true })).toBeVisible()
  await dialog.getByLabel('NISN / NIS siswa', { exact: true }).fill('0012345678')
  await dialog.getByRole('button', { name: 'Mulai Uji Coba', exact: true }).click()
  await expect.poll(() => posted?.preview_nisn).toBe('0012345678')
})

test('Exhausted assessment card still opens its cover and record board without starting', async ({ page }) => {
  const state = await setupBlockedAssessment(page, {
    ...access,
    status: 'failed',
    final: true,
    used_attempts: 2,
    remaining_attempts: 0,
    finished_attempts: 2,
    average: 65,
    can_start_new: false,
    can_start_remedial: false,
    blocked_reason: 'attempt_limit_reached',
  })
  await page.goto('/?game=arcade&view=assessments')
  const card = page.locator('.am-assess-card')
  const exhausted = card.getByRole('button', { name: 'Kesempatan utama selesai: buka cover dan Papan Rekor Asesmen Sumpah Pemuda', exact: true })
  await expect(exhausted).toBeVisible({ timeout: 20000 })
  await expect(exhausted).toBeEnabled()
  await exhausted.click()

  const cover = page.getByRole('region', { name: 'Siap bermain', exact: true })
  await expect(cover).toContainText('Asesmen Sumpah Pemuda')
  await expect(cover.getByRole('button', { name: 'Kesempatan habis', exact: true })).toBeDisabled()
  await cover.getByRole('button', { name: 'Papan Rekor', exact: true }).click()
  const records = page.getByRole('dialog', { name: 'Papan Rekor', exact: true })
  await expect(records).toContainText('Bima Putra')
  expect(state.starts()).toBe(0)
})

test('Locked assessment card still opens its cover and record board', async ({ page }) => {
  const state = await setupBlockedAssessment(page, {
    ...access,
    is_locked: true,
    can_start_new: false,
    blocked_reason: 'pack_locked',
    student_blocked_reason: 'pack_locked',
  })
  await page.goto('/?game=arcade&view=assessments')
  const card = page.locator('.am-assess-card')
  const locked = card.getByRole('button', { name: 'Sedang dikunci guru: buka cover dan Papan Rekor Asesmen Sumpah Pemuda', exact: true })
  await expect(locked).toBeVisible({ timeout: 20000 })
  await expect(locked).toBeEnabled()
  await locked.click()

  const cover = page.getByRole('region', { name: 'Siap bermain', exact: true })
  await expect(cover).toContainText('Asesmen Sumpah Pemuda')
  await expect(cover.getByRole('button', { name: 'Paket dikunci', exact: true })).toBeDisabled()
  await expect(cover.getByRole('button', { name: 'Papan Rekor', exact: true })).toBeVisible()
  expect(state.starts()).toBe(0)
})

test('Asesmen Saya scrolls vertically when assessment cards overflow the viewport', async ({ page }) => {
  await mockUi(page)
  const manyAssessments = Array.from({ length: 8 }, (_, index) => ({
    ...summary,
    id: `${packId}-${index + 1}`,
    title: `Asesmen Kelas ${index + 1}`,
  }))
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/assessments')) {
      return route.fulfill({ json: { data: { identity, assessments: manyAssessments } } })
    }
    return route.fulfill({ json: { data: readySnapshot() } })
  })

  await page.setViewportSize({ width: 1280, height: 680 })
  await page.goto('/?game=arcade&view=assessments')
  await expect(page.locator('.am-assess-card')).toHaveCount(8, { timeout: 20000 })

  const stageContent = page.locator('.am-stage-content')
  const metrics = await stageContent.evaluate((node) => ({
    overflowY: getComputedStyle(node).overflowY,
    scrollHeight: node.scrollHeight,
    clientHeight: node.clientHeight,
  }))
  expect(metrics.overflowY).toBe('auto')
  expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight)

  const lastButton = page.locator('.am-assess-card').last().getByRole('button', { name: 'Mulai percobaan 1', exact: true })
  await lastButton.scrollIntoViewIfNeeded()
  await expect(lastButton).toBeInViewport()
  expect(await stageContent.evaluate((node) => node.scrollTop)).toBeGreaterThan(0)
})

test('Unmapped UtiClass identity is blocked before any assessment is shown', async ({ page }) => {
  await setupRun(page, {
    identity: { ...identity, status: 'unmapped', message: 'Akun belum cocok dengan satu siswa Direktori Utiverse.' },
    snapshot: readySnapshot,
  })
  await page.goto('/?game=arcade&view=assessments')
  await expect(page.getByRole('heading', { name: 'Identitas belum terpetakan', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.am-assess-card')).toHaveCount(0)
  await expect(page.getByText('Akun belum cocok dengan satu siswa Direktori Utiverse.')).toBeVisible()
})

test('A non-UtiClass session is prompted to sign in through UtiClass', async ({ page }) => {
  await setupRun(page, {
    identity: { ...identity, status: 'not_uticlass', message: 'Asesmen hanya dapat dibuka lewat login UtiClass.' },
    snapshot: readySnapshot,
  })
  await page.goto('/?game=arcade&view=assessments')
  await expect(page.getByRole('heading', { name: 'Masuk lewat UtiClass', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.am-assess-card')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ganti ke akun sekolah', exact: true })).toBeVisible()
})

test('School link opens Utiverse immediately and keeps the assessment destination', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.route(API + '/api/v1/auth/providers', async (route) => {
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5174', 'Access-Control-Allow-Credentials': 'true' },
      json: { data: { google: true, utiverse: true, uticlass: true, school_login: true } },
    })
  })
  await page.route(API + '/api/v1/auth/utiverse/availability', (route) => route.fulfill({ json: { data: { available: true } } }))
  await page.route(API + '/auth/utiverse/redirect**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Login Utiverse</h1>' }))
  await page.goto('/siswa')
  await expect(page.getByRole('heading', { name: 'Login Utiverse' })).toBeVisible()
  const destination = new URL(page.url())
  expect(destination.searchParams.get('mode')).toBe('school')
  expect(destination.searchParams.get('return_to')).toBe('/?game=arcade&view=assessments')
})

test('a shared assessment asks a signed-out recipient to log in before opening the cover', async ({ page }) => {
  await mockUi(page, 'guest')
  let signedIn = false
  await page.route(`${API}/api/v1/auth/session`, route => signedIn
    ? route.fulfill({ json: { data: { id: 'student', name: identity.name, status: 'active', memberships: [], identities: [] } } })
    : route.fulfill({ status: 401, json: {} }))
  await page.route(`${API}/api/v1/auth/providers`, route => route.fulfill({ json: { data: { utiverse: true, school_login: true } } }))
  await page.route(`${API}/api/v1/auth/utiverse/availability`, route => route.fulfill({ json: { data: { available: true } } }))
  const path = `/a/${summary.short_code}`
  await page.route(`${API}/api/v1/utiplay/arcade/catalog/${summary.short_code}`, route => signedIn
    ? route.fulfill({ json: { data: summary } })
    : route.fulfill({ status: 404, json: {} }))
  await page.route(`${API}/auth/utiverse/redirect?**`, route => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('mode')).toBe('school')
    expect(params.get('return_to')).toBe(`/?game=arcade&view=play&pack=${summary.short_code}`)
    signedIn = true
    const callback = new URL('/auth/callback', page.url())
    callback.searchParams.set('return_to', params.get('return_to')!)
    return route.fulfill({ status: 302, headers: { location: callback.href } })
  })

  await page.goto(path)
  await expect(page.getByRole('heading', { name: summary.title, exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Masuk dengan NISN kamu', exact: true }).click()
  await expect(page.getByRole('heading', { name: summary.title, exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeEnabled()
})

test('Assessment pre-start dialog explains the average and only starts after the countdown', async ({ page }) => {
  const actions = await setupRun(page)
  await page.goto('/?game=arcade&run=assessment-ready-run')
  const play = page.getByRole('button', { name: 'Mainkan', exact: true })
  const dialog = page.getByRole('dialog', { name: 'Siap mulai Asesmen?' })
  await expect(play).toBeVisible({ timeout: 20000 })
  await page.getByRole('button', { name: `Bagikan ${summary.title}`, exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Tautan tantangan' })).toHaveValue(new URL(`/a/${summary.short_code}`, page.url()).href)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await play.click()
  await expect(dialog).toBeVisible({ timeout: 20000 })
  await expect(dialog).toContainText('Nilai akhir adalah rata-rata dari semua percobaan yang kamu kerjakan.')
  await expect(dialog).toContainText('Target ketuntasanmu 75.')
  await expect(dialog).toContainText('Bonus waktu, petunjuk, dan power-up tidak aktif.')

  await page.clock.install()
  await dialog.getByRole('button', { name: 'Belum siap', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(actions).toEqual([])

  await play.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Mulai percobaan 1', exact: true }).click()
  await expect(page.locator('.am-assessment-countdown')).toContainText('3')
  expect(actions).toEqual([])
  await page.clock.runFor(3000)
  await expect(page.locator('.arcade-play')).toBeVisible()
  expect(actions).toEqual(['start'])
})

test('Assessment starts and sends answers when the browser has no fullscreen API', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined })
  })
  const actions = await setupRun(page)
  await page.clock.install()
  await page.goto('/?game=arcade&run=assessment-ready-run')
  await page.getByRole('button', { name: 'Mainkan', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Siap mulai Asesmen?' })
  await expect(dialog).toContainText('Browser ini belum mendukung layar penuh. Kamu tetap bisa mengerjakan di tab ini.')
  await dialog.getByRole('button', { name: 'Mulai percobaan 1', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('Mulai dalam')
  await page.clock.runFor(3000)
  await page.getByRole('button', { name: 'A: 28 Oktober', exact: true }).click()
  await expect.poll(() => actions).toEqual(['start', 'challenge'])
  await page.getByRole('button', { name: 'Menu dan cara main' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu dan cara main' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Layar penuh', exact: true })).toHaveCount(0)
})

test('Assessment cover opens the package record board before starting', async ({ page }) => {
  const actions = await setupRun(page)
  await page.route(`**/catalog/${packId}`, route => route.fulfill({ json: { data: summary } }))
  await page.route(`**/catalog/${packId}/leaderboard**`, route => {
    expect(new URL(route.request().url()).searchParams.get('version')).toBe('1')
    return route.fulfill({ json: { data: {
      version: 1,
      ruleset: summary.ruleset,
      entries: [{ rank: 1, name: 'Bima Putra', class_name: 'IX A', score: 100, active_ms: 38_000, is_me: false }],
      me: null,
    } } })
  })

  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('/?game=arcade&run=assessment-ready-run')
  const cover = page.getByRole('region', { name: 'Siap bermain', exact: true })
  await expect(cover).toContainText('Sejarah')
  const record = cover.getByRole('button', { name: 'Lihat rekor tertinggi dan leaderboard' })
  await expect(record).toContainText('Bima Putra')
  await expect(record).toContainText('100')
  await expect(record).toContainText('0:38')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await record.click()
  const records = page.getByRole('dialog', { name: 'Papan Rekor', exact: true })
  const entry = records.getByRole('list', { name: 'Peringkat pemain' }).getByRole('listitem')
  await expect(entry).toContainText('Bima Putra')
  await expect(entry).toContainText('100')
  await records.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeVisible()
  expect(actions).toEqual([])
})

test('Assessment retains its session on refresh, hides questions out of fullscreen, and allows transfer to a browser without fullscreen', async ({ page, context }) => {
  test.setTimeout(60_000)
  const url = '/?game=arcade&run=assessment-ready-run'
  const path = API + '/api/v1/utiplay/arcade/runs/assessment-ready-run'
  const playing = playingSnapshot()
  const revision = '11111111-1111-4111-8111-111111111111'
  let owner: string | undefined
  let canTransfer = false
  const setupSession = async (tab: Page) => {
    await mockUi(tab)
    await tab.route(path, route => {
      const key = route.request().headers()['x-assessment-session']
      if (!owner && key) owner = key
      const status = key && key === owner ? 'owned' : canTransfer ? 'transferable' : 'locked'
      return route.fulfill({ json: { data: {
        ...playing, server_now: Date.now(), assessment_session: { status, revision, retry_after_ms: status === 'locked' ? 60_000 : 0 },
      } } })
    })
    await tab.route(path + '/assessment-session', route => {
      const body = route.request().postDataJSON()
      expect(canTransfer).toBe(true)
      expect(body).toMatchObject({ action: 'claim', revision })
      expect(body.assessment_session_key).not.toBe(owner)
      owner = body.assessment_session_key
      return route.fulfill({ json: { data: { ...playing, server_now: Date.now(), assessment_session: { status: 'owned', revision, retry_after_ms: 0 } } } })
    })
  }
  await setupSession(page)
  await page.goto(url)
  const answer = page.getByRole('button', { name: 'A: 28 Oktober', exact: true })
  const enter = page.getByRole('button', { name: 'Aktifkan layar penuh', exact: true })
  await expect(enter).toBeVisible({ timeout: 15_000 })
  await expect(answer).toHaveCount(0)
  await enter.click()
  await expect(answer).toBeVisible()
  await page.evaluate(() => document.exitFullscreen())
  await expect(answer).toHaveCount(0)
  const keyBeforeReload = owner!
  await page.reload()
  await expect(enter).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.getItem('utiplay:assessment-tab'))).toBe(keyBeforeReload)

  const duplicate = await context.newPage()
  await duplicate.addInitScript(key => {
    sessionStorage.setItem('utiplay:assessment-tab', key)
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  }, keyBeforeReload)
  await setupSession(duplicate)
  await duplicate.goto(url)
  await expect(duplicate.getByRole('heading', { name: 'Asesmen sedang dikerjakan di sesi lain' })).toBeVisible()
  await expect(duplicate.getByRole('group', { name: 'Pilihan jawaban' })).toHaveCount(0)

  canTransfer = true
  await duplicate.getByRole('button', { name: 'Periksa sesi' }).click()
  await duplicate.getByRole('button', { name: 'Pindahkan pengerjaan ke sini' }).click()
  await expect(duplicate.getByRole('button', { name: 'A: 28 Oktober', exact: true })).toBeVisible()
  expect(owner).not.toBe(keyBeforeReload)
})

for (const { answer, correctCount } of [
  { answer: 'A: 28 Oktober', correctCount: 1 },
  { answer: 'B: 17 Agustus', correctCount: 0 },
]) {
  test(`Assessment saves ${answer} without displaying the verdict or provisional grade`, async ({ page }) => {
    await setupRun(page, { snapshot: playingSnapshot })
    const score = correctCount * 50
    await page.route('**/runs/assessment-ready-run/commands', route => {
      const playing = playingSnapshot()
      return route.fulfill({ json: { data: {
        ...playing,
        sequence: 2,
        phase: 'round-result',
        feedback: correctCount ? 'complete' : 'incorrect',
        score,
        correct_count: correctCount,
        questions_total: 2,
        autoAdvanceAt: playing.server_now + 60_000,
        results: [{ questionId: 'q1', questionType: 'multiple-choice', title: playingQuestion.title, activeMs: 1000, status: correctCount ? 'complete' : 'incorrect' }],
      } } })
    })

    await page.goto('/?game=arcade&run=assessment-ready-run')
    await page.getByRole('button', { name: 'Aktifkan layar penuh', exact: true }).click({ timeout: 20_000 })
    await expect(page.locator('.ap-score')).toHaveCount(0)
    await page.getByRole('button', { name: answer, exact: true }).click({ timeout: 20_000 })
    await expect(page.getByRole('heading', { name: 'Jawaban tersimpan.', exact: true })).toBeVisible()
    await expect(page.getByText(/Jawaban benar|Belum tepat|Nilai sementara/i)).toHaveCount(0)
    await expect(page.locator('.ap-score')).toHaveCount(0)
  })
}

test('Solo Arcade monitor shows the actual assessment question as the student advances', async ({ page }) => {
  test.setTimeout(60_000)
  await setupRun(page, { snapshot: playingSnapshot })
  const heartbeats: PresenceHeartbeat[] = []
  await page.route(API + '/api/v1/utiplay/activity', async route => {
    heartbeats.push(route.request().postDataJSON())
    await route.fulfill({ json: { data: {} } })
  })
  await page.route('**/runs/assessment-ready-run/commands', route => route.fulfill({ json: { data: {
    ...playingSnapshot(),
    sequence: 2,
    index: 1,
    question: { ...playingQuestion, id: 'q2', title: 'Kongres Pemuda', prompt: 'Kapan Kongres Pemuda II berlangsung?' },
    results: [{ questionId: 'q1', questionType: 'multiple-choice', title: playingQuestion.title, status: 'complete', found: 1, total: 1, score: 1, remainingMs: 1000 }],
  } } }))

  await page.goto('/?game=arcade&run=assessment-ready-run')
  await page.getByRole('button', { name: 'Aktifkan layar penuh', exact: true }).click({ timeout: 20_000 })
  const answer = page.getByRole('button', { name: 'A: 28 Oktober', exact: true })
  await expect(answer).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => heartbeats.at(-1)?.progress?.question_number, { timeout: 10_000 }).toBe(1)
  const first = heartbeats.at(-1)!
  expect(first.progress?.question_title).toBe('Sumpah Pemuda')
  await answer.click()
  await expect.poll(() => heartbeats.at(-1)?.progress?.question_number, { timeout: 10_000 }).toBe(2)
  const second = heartbeats.at(-1)!
  expect(second.session_key).toBe(first.session_key)
  expect(second.progress).toEqual({
    phase: 'playing', pack_id: packId, flow: 'assessment', pack_title: 'Asesmen Sumpah Pemuda', question_number: 2,
    question_total: 2, question_title: 'Kongres Pemuda', question_type: 'multiple-choice', settled: 1,
  })

  const student: Partial<ActivitySession> = { game: 'arcade', mode: 'run', status: 'online', idle_ms: 2000, visibility: 'visible' }
  await page.route(API + '/api/v1/utiplay/activity/monitor**', route => route.fulfill({ json: { data: {
    sessions: [
      { ...student, id: 'one', name: 'Rani Pratiwi', class_name: 'IX A', progress: second.progress },
      { ...student, id: 'two', name: 'Bima Putra', class_name: 'IX B', progress: first.progress, progress_source: 'server' },
      { ...student, id: 'old', name: 'Siswa lama', class_name: 'IX A', context: 'Sesi permainan' },
    ],
    summary: { sessions: 3, online: 3, idle: 0, disconnected: 0, ended: 0 },
    diagnosis: {}, events: [], health: { query_ms: 2 },
  } } }))
  await page.goto('/?view=monitor&tab=activity')
  const studentRow = (name: string) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
  const rani = studentRow('Rani Pratiwi IX A')
  const bima = studentRow('Bima Putra IX B')
  const oldStudent = studentRow('Siswa lama IX A')
  await expect(rani).toContainText('Soal 2/2', { timeout: 15_000 })
  const raniProgress = rani.getByRole('progressbar')
  await expect(raniProgress).toHaveAttribute('aria-valuetext', '1/2 soal diproses')
  await expect(raniProgress).toHaveJSProperty('position', 0.5)
  await rani.getByRole('button', { name: 'Detail Rani Pratiwi' }).click()
  await expect(page.getByText('Kongres Pemuda', { exact: true })).toBeVisible()
  await expect(bima).toContainText('Soal 1/2')
  await expect(bima.getByRole('progressbar')).toHaveJSProperty('position', 0)
  await bima.getByRole('button', { name: 'Detail Bima Putra' }).click()
  await expect(page.getByText('Progres terakhir di server', { exact: false })).toBeVisible()
  await expect(oldStudent.getByRole('progressbar')).toHaveCount(0)
  await oldStudent.getByRole('button', { name: 'Detail Siswa lama' }).click()
  await expect(page.getByText('Progres soal belum tersedia')).toBeVisible()
  await page.getByRole('combobox', { name: 'Tahap permainan' }).selectOption('playing')
  await expect(oldStudent).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Cari nama, kelas, atau paket' }).fill('IX A')
  await expect(rani).toBeVisible()
  await expect(bima).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 740 })
  await expect(page.getByText('Kongres Pemuda', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('Assessment hides discussion until the review window is released', async ({ page }) => {
  await setupRun(page, { snapshot: () => finishedSnapshot(false) })
  await page.goto('/?game=arcade&run=assessment-ready-run&review=1')
  await expect(page.getByRole('heading', { name: 'Nilai percobaan tersimpan.', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.am-finish-score').first()).toContainText('50/100')
  await expect(page.getByText('1 benar dari 2 soal.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Papan Rekor', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lihat pembahasan', exact: true })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Assessment reveals discussion when the review policy allows it', async ({ page }) => {
  await setupRun(page, { snapshot: () => finishedSnapshot(true) })
  await page.goto('/?game=arcade&run=assessment-ready-run')
  await expect(page.getByRole('heading', { name: 'Nilai percobaan tersimpan.', exact: true })).toBeVisible({ timeout: 20000 })
  await expect(page.getByRole('button', { name: 'Lihat pembahasan', exact: true })).toBeVisible()
})

const report = {
  pack: { id: packId, title: 'Asesmen Sumpah Pemuda', mode: 'assessment', published_version: 1, attempt_limit: 2, opens_at: null, closes_at: null, versions: [{ number: 2, questions_count: 2 }, { number: 1, questions_count: 2 }] },
  config: { passing_score: 75, review: 'after_attempt', classrooms: [{ id: 'class-9a', name: 'IX A' }] },
  classes: ['IX A', 'IX B'],
  students: [
    {
      participant_id: 'participant-1', name: 'Rani Pratiwi', class_name: 'IX A', class_external_id: 'class-9a',
      status: 'failed', final: false, average: 50, first_score: 50, passing_score: 75, passed: false,
      attempt_limit: 2, extra_attempts: 0, max_attempts: 2, used_attempts: 1, remaining_attempts: 1,
      extended_until: null,
      last_activity_at: '2026-12-01T03:00:00Z',
      last_finished_at: '2026-12-01T03:00:00Z',
      last_main_at: '2026-12-01T03:00:00Z',
      last_remedial_at: null,
      attempts: [{ id: 'run-1', kind: 'main', number: 1, phase: 'finished', score: 50, correct_count: 1, questions_total: 2, active_ms: 125000, finished_at: '2026-12-01T03:00:00Z', excused: false, review_available: true }],
      remedial: { assigned: false, version: null, opens_at: null, closes_at: null, note: null, score: null, attempts: [] },
      can_assign_remedial: true, can_extend: true,
    },
    {
      participant_id: 'participant-2', name: 'Bima Pratama', class_name: 'IX B', class_external_id: 'class-9b',
      status: 'not_started', final: false, average: null, first_score: null, passing_score: 75, passed: false,
      attempt_limit: 2, extra_attempts: 0, max_attempts: 2, used_attempts: 0, remaining_attempts: 2,
      extended_until: null, attempts: [],
      remedial: { assigned: false, version: null, opens_at: null, closes_at: null, note: null, score: null, attempts: [] },
      can_assign_remedial: false, can_extend: true,
    },
  ],
  runs: [
    {
      id: 'log-2', participant_id: 'participant-1', name: 'Rani Pratiwi', class_name: 'IX A',
      kind: 'remedial', attempt_number: 1, phase: 'finished', score: 83, correct_count: 5, questions_total: 6,
      active_ms: 240000, started_at: new Date().toISOString(), finished_at: new Date().toISOString(), excused: false,
    },
    {
      id: 'log-1', participant_id: 'participant-1', name: 'Rani Pratiwi', class_name: 'IX A',
      kind: 'main', attempt_number: 1, phase: 'finished', score: 50, correct_count: 1, questions_total: 2,
      active_ms: 125000, started_at: '2026-12-01T03:00:00Z', finished_at: '2026-12-01T03:02:00Z', excused: false,
    },
  ],
  runs_truncated: false,
  summary: { participants: 2, not_started: 1, in_progress: 0, passed: 0, failed: 1, passed_remedial: 0 },
}

test('Studio confirms and deletes only the selected assessment result', async ({ page }) => {
  await mockUi(page)
  const revision = 'a'.repeat(64)
  let deleted = false
  await page.route(API + '/api/v1/utiplay/arcade/reports/' + packId + '**', route => {
    const request = route.request()
    if (request.method() === 'DELETE') {
      const url = new URL(request.url())
      expect(url.pathname).toMatch(/\/participants\/participant-1\/results$/)
      expect(url.searchParams.get('revision')).toBe(revision)
      deleted = true
      return route.fulfill({ json: { data: { deleted_count: 1 } } })
    }
    const student = deleted
      ? { ...report.students[0], status: 'not_started', average: null, first_score: null, used_attempts: 0, remaining_attempts: 2, attempts: [], results_revision: null }
      : { ...report.students[0], results_revision: revision }
    return route.fulfill({ json: { data: { ...report, students: [student, report.students[1]] } } })
  })

  await page.goto('/?view=studio&section=reports&kind=arcade&pack=' + packId)
  await expect(page.getByRole('heading', { name: report.pack.title, exact: true })).toBeVisible({ timeout: 25_000 })
  const recap = page.getByRole('region', { name: 'Tabel rekap Asesmen' })
  const student = recap.getByRole('row', { name: /Rani Pratiwi/ })
  const deleteResults = student.getByRole('button', { name: 'Hapus hasil', exact: true })
  await deleteResults.click()
  const confirmation = page.getByRole('dialog', { name: 'Hapus hasil Rani Pratiwi?' })
  await confirmation.getByRole('button', { name: 'Batal', exact: true }).click()
  expect(deleted).toBe(false)

  await deleteResults.click()
  await confirmation.getByRole('button', { name: 'Hapus permanen', exact: true }).click()
  await expect(page.getByText('Hasil Rani Pratiwi di paket ini sudah dihapus.', { exact: true })).toBeVisible()
  await expect(student.getByText('0/2×', { exact: true })).toBeVisible()
  await expect(deleteResults).toHaveCount(0)
  await expect(recap.getByRole('row', { name: /Bima Pratama/ })).toBeVisible()
})

test('Assessment report filters participants and opens remedial and extension actions', async ({ page }) => {
  await mockUi(page)
  const actions: string[] = []
  await page.route(API + '/api/v1/utiplay/arcade/reports/' + packId + '**', async (route) => {
    const url = new URL(route.request().url())
    if (route.request().method() === 'POST') {
      actions.push(url.pathname.split('/').pop() ?? '')
      return route.fulfill({ json: { data: report.students[0] } })
    }
    return route.fulfill({ json: { data: report } })
  })
  await page.goto('/?view=studio&section=reports&kind=arcade&pack=' + packId)
  await expect(page.getByRole('heading', { name: 'Asesmen Sumpah Pemuda', exact: true })).toBeVisible({ timeout: 20000 })
  const recap = page.locator('.tr-table-scroll').filter({ has: page.getByRole('table').filter({ hasText: 'Nilai Akhir' }) })
  await expect(recap.locator('tbody tr')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true })).toBeVisible()

  // The activity log is newest-first and defaults to today.
  const log = page.getByRole('region', { name: 'Tabel aktivitas terbaru Asesmen' })
  await expect(log.locator('tbody tr')).toHaveCount(1)
  await expect(log.locator('tbody tr').first()).toContainText('Rani Pratiwi')
  await expect(log.locator('tbody tr').first()).toContainText('Remedial')
  await page.getByRole('group', { name: 'Rentang aktivitas' }).getByRole('button', { name: 'Semua', exact: true }).click()
  await expect(log.locator('tbody tr')).toHaveCount(2)

  await page.getByRole('combobox', { name: 'Kelas', exact: true }).selectOption('IX A')
  await expect(recap.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('failed')
  await expect(recap.locator('tbody tr')).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Percobaan', exact: true }).selectOption('used')
  await expect(recap.locator('tbody tr')).toHaveCount(1)

  // "Aktivitas terbaru" sorting puts the most recent student first.
  await page.getByRole('combobox', { name: 'Urutkan', exact: true }).selectOption('latest')
  await page.getByRole('combobox', { name: 'Kelas', exact: true }).selectOption('')
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('all')
  await page.getByRole('combobox', { name: 'Percobaan', exact: true }).selectOption('all')
  await expect(recap.locator('tbody tr').first()).toContainText('Rani Pratiwi')

  await page.getByRole('combobox', { name: 'Urutkan', exact: true }).selectOption('class')
  await page.getByRole('combobox', { name: 'Kelas', exact: true }).selectOption('IX A')
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('failed')
  await expect(recap.locator('tbody tr')).toHaveCount(1)

  // Row click opens the student detail so the teacher can release a session or assign remedial right away.
  await log.getByRole('button', { name: 'Buka rincian Rani Pratiwi' }).first().click()
  const detail = page.getByRole('dialog', { name: 'Rincian Rani Pratiwi', exact: true })
  await expect(detail).toBeVisible()
  await detail.getByRole('button', { name: 'Batalkan', exact: true }).click()
  const excuse = page.getByRole('dialog', { name: 'Batalkan percobaan · Rani Pratiwi', exact: true })
  await expect(excuse).toBeVisible()
  await excuse.getByLabel('Alasan pemulihan (wajib)', { exact: true }).fill('Koneksi terputus di lab sekolah')
  await excuse.getByRole('button', { name: 'Batalkan & kembalikan kuota', exact: true }).click()
  await expect.poll(() => actions).toContain('excuse')

  await recap.getByRole('button', { name: 'Buka Remedial', exact: true }).click()
  const remedial = page.getByRole('dialog', { name: 'Buka remedial · Rani Pratiwi', exact: true })
  await expect(remedial).toBeVisible()
  await remedial.getByLabel('Versi soal remedial', { exact: true }).selectOption('2')
  await remedial.getByRole('button', { name: 'Buka remedial', exact: true }).click()
  await expect.poll(() => actions).toContain('remedial')

  await page.getByRole('button', { name: 'Susulan', exact: true }).click()
  const extension = page.getByRole('dialog', { name: 'Susulan · Rani Pratiwi', exact: true })
  await expect(extension).toBeVisible()
  await extension.getByRole('button', { name: 'Simpan susulan', exact: true }).click()
  await expect.poll(() => actions).toContain('extension')
})

test('Assessment extension dialog edits the total and can remove extra attempts', async ({ page }) => {
  await mockUi(page)
  const bodies: Array<Record<string, unknown>> = []
  const boosted = {
    ...report,
    students: [{ ...report.students[0], extra_attempts: 7, max_attempts: 9, remaining_attempts: 2 }],
  }
  await page.route(API + '/api/v1/utiplay/arcade/reports/' + packId + '**', async (route) => {
    if (route.request().method() === 'POST') {
      bodies.push(route.request().postDataJSON() as Record<string, unknown>)
      return route.fulfill({ json: { data: boosted.students[0] } })
    }
    return route.fulfill({ json: { data: boosted } })
  })
  await page.goto('/?view=studio&section=reports&kind=arcade&pack=' + packId)
  await expect(page.getByRole('heading', { name: 'Asesmen Sumpah Pemuda', exact: true })).toBeVisible({ timeout: 20000 })

  await page.getByRole('button', { name: 'Susulan', exact: true }).click()
  const extension = page.getByRole('dialog', { name: 'Susulan · Rani Pratiwi', exact: true })
  await expect(extension).toBeVisible()
  const total = extension.getByLabel('Total tambahan kesempatan', { exact: true })
  await expect(total).toHaveValue('7')

  // Saving again without changing the total must not add another attempt.
  await extension.getByRole('button', { name: 'Simpan susulan', exact: true }).click()
  await expect.poll(() => bodies.length).toBe(1)
  expect(bodies[0]).not.toHaveProperty('extra_attempts_delta')

  await page.getByRole('button', { name: 'Susulan', exact: true }).click()
  await extension.getByRole('button', { name: 'Hapus semua tambahan kesempatan', exact: true }).click()
  await expect(total).toHaveValue('0')
  await extension.getByRole('button', { name: 'Simpan susulan', exact: true }).click()
  await expect.poll(() => bodies.length).toBe(2)
  expect(bodies[1].extra_attempts_delta).toBe(-7)
})

test('Assessment teacher can release a device without cancelling the attempt', async ({ page }) => {
  await mockUi(page)
  const revision = '11111111-1111-4111-8111-111111111111'
  let released = false
  await page.route(API + '/api/v1/utiplay/arcade/reports/' + packId + '**', route => {
    const request = route.request()
    if (request.method() === 'POST') {
      expect(new URL(request.url()).pathname).toMatch(/\/runs\/active-run\/release-assessment-session$/)
      expect(request.postDataJSON()).toEqual({ revision })
      released = true
      return route.fulfill({ json: { data: { released: true } } })
    }
    return route.fulfill({ json: { data: { ...report, students: [{
      ...report.students[0], status: 'in_progress', ongoing_session: released ? null : { run_id: 'active-run', revision },
    }] } } })
  })
  await page.goto('/?view=studio&section=reports&kind=arcade&pack=' + packId)
  const release = page.getByRole('button', { name: 'Lepaskan sesi', exact: true })
  await release.click({ timeout: 20_000 })
  await page.getByRole('dialog', { name: 'Lepaskan sesi Rani Pratiwi?' }).getByRole('button', { name: 'Lepaskan sesi', exact: true }).click()
  await expect(page.getByText('Sesi Rani Pratiwi dilepas.', { exact: false })).toBeVisible()
  await expect(release).toHaveCount(0)
  expect(released).toBe(true)
})

test('Studio creates a standalone remedial for one selected student and reports the two scores separately', async ({ page }) => {
  await mockUi(page)
  await mockDirectoryRoster(page)
  let draft = {
    ...report.pack, revision: 1, description: '', subject: 'IPA', visibility: 'private', status: 'draft', published_version: null as number | null,
    flow, assessment: { ...report.config, classrooms: [], students: [] },
    questions_count: 1, questions: [{ id: 'q1', type: 'true-false', title: 'Planet Bumi', seconds: 30, prompt: 'Bumi berbentuk bulat.', answer: true }],
  }
  const packUrl = `${API}/api/v1/utiplay/arcade/packs/${draft.id}`
  await page.route(packUrl, async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      expect(body.attempt_limit).toBe(3)
      expect(body.assessment.standalone_remedial).toBe(true)
      expect(body.assessment.students).toMatchObject([{ id: 'stu-1', external_exam_score: 61.5 }])
      draft = { ...draft, ...body, revision: 2 }
    }
    await route.fulfill({ json: { data: draft } })
  })
  await page.route(`${packUrl}/publish`, async (route) => {
    draft = { ...draft, status: 'published', published_version: 1 }
    await route.fulfill({ json: { data: draft } })
  })
  await page.route(`${API}/api/v1/utiplay/arcade/reports/${packId}**`, (route) => route.fulfill({ json: { data: {
    ...report,
    config: { ...report.config, standalone_remedial: true },
    students: [{ ...report.students[0], external_exam_score: 61.5, latest_score: 83, average: null, can_extend: false, can_assign_remedial: false }],
  } } }))

  await page.goto(`/?view=studio&game=arcade&pack=cloud:${draft.id}`)
  await openArcadeFlow(page)
  await page.getByLabel('Jenis paket').selectOption('remedial')
  await page.getByRole('checkbox', { name: /IX A/ }).check()
  const selected = page.getByRole('checkbox', { name: /Alya Putri/ })
  await expect(selected).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: /Zaki Pratama/ })).not.toBeChecked()
  await selected.check()
  await page.getByLabel('Nilai ujian asal Alya Putri').fill('61.5')
  await closeArcadeFlow(page)
  const save = page.getByRole('button', { name: 'Simpan perubahan ke akun' })
  await save.click()
  await expect(save).toBeDisabled()
  await page.getByRole('tab', { name: /3 Tinjau/ }).click()
  await page.getByRole('button', { name: 'Terbitkan tantangan', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Buka Asesmen Saya' })).toBeVisible()

  await page.goto('/?view=studio&section=reports&kind=arcade&pack=' + packId)
  const table = page.getByRole('table').filter({ hasText: 'Nilai Ujian Asal' })
  await expect(table.getByRole('columnheader', { name: 'Nilai Remedial Terakhir' })).toBeVisible({ timeout: 15000 })
  const row = table.getByRole('row').filter({ hasText: 'Rani Pratiwi' })
  await expect(row.getByRole('cell', { name: '61,5', exact: true })).toBeVisible()
  await expect(row.getByRole('cell', { name: '83', exact: true })).toBeVisible()

  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Unduh Excel (.xlsx)' }).click()
  const download = await downloadEvent
  const sheets = await readExcelFile(await download.path())
  expect(sheets[1].sheet).toBe('Rekap Peserta')
  const [headers, firstRow] = sheets[1].data.slice(3)
  expect(headers.slice(3, 5)).toEqual(['Nilai ujian asal', 'Nilai remedial terakhir'])
  expect(firstRow.slice(3, 5)).toEqual([61.5, 83])
})

test('Studio assessment roster shows identity mapping status and warns before publish', async ({ page }) => {
  await mockUi(page)
  await mockDirectoryRoster(page)

  await page.goto('/?view=studio&game=arcade&pack=new')
  await openArcadeFlow(page)
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('assessment')
  await page.getByRole('checkbox', { name: /IX A/ }).check()

  await expect(page.getByText('Terpetakan', { exact: true })).toBeVisible()
  await expect(page.getByText('Belum pernah masuk', { exact: true })).toBeVisible()
  await expect(page.getByText(/belum terverifikasi pemetaan/)).toBeVisible()
  await closeArcadeFlow(page)
})

test('Published assessment review shares the Asesmen Saya link, not the public challenge', async ({ page }) => {
  await mockUi(page)
  const cloudPack = {
    id: 'asesmen-1',
    revision: 1,
    title: 'Asesmen Sumpah Pemuda',
    description: '',
    subject: 'Sejarah',
    visibility: 'private',
    status: 'published',
    published_version: 1,
    questions_count: 1,
    flow,
    assessment: { passing_score: 75, review: 'after_attempt', classrooms: [{ id: 'class-9a', name: 'IX A' }], students: [] },
    attempt_limit: 1,
    opens_at: null,
    closes_at: null,
    is_locked: false,
    questions: [{ id: 'q1', type: 'true-false', title: 'Sumpah Pemuda', seconds: 30, prompt: 'Sumpah Pemuda diperingati 28 Oktober.', answer: true }],
  }
  await page.route(API + '/api/v1/utiplay/arcade/packs/asesmen-1', (route) => route.fulfill({ json: { data: cloudPack } }))

  await page.goto('/?view=studio&game=arcade&pack=cloud:asesmen-1')
  await page.getByRole('tab', { name: /3 Tinjau/ }).click()

  const link = page.getByRole('link', { name: 'Buka Asesmen Saya', exact: true })
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', '/?game=arcade&view=assessments')
  await expect(page.getByLabel('Tautan Asesmen', { exact: true })).toHaveValue(/game=arcade&view=assessments/)
})

test('Assessment Bank Soal review shows the exact set that will be frozen', async ({ page }) => {
  await mockUi(page)
  await mockDirectoryRoster(page)
  let previewCalls = 0
  const drawn = [
    { id: 'bank-q1', type: 'multiple-choice', title: 'IPA · Soal 1', prompt: 'Soal bank pertama?', options: ['A', 'B'], answer: 0, seconds: 30 },
    { id: 'bank-q2', type: 'true-false', title: 'IPA · Soal 2', prompt: 'Soal bank kedua.', answer: true, seconds: 30 },
  ]
  await page.route(API + '/api/v1/utiplay/arcade/bank-sources', (route) => route.fulfill({ json: { data: [{ id: 'ipa', title: 'Bank IPA', subject: 'IPA', version: 1, questions_count: 20 }] } }))
  await page.route(API + '/api/v1/utiplay/arcade/bank-sources/preview', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fallback()
    previewCalls += 1
    return route.fulfill({ json: { data: drawn } })
  })

  await page.goto('/?view=studio&game=arcade&pack=new')
  await openArcadeFlow(page)
  await page.getByLabel('Mode permainan', { exact: true }).selectOption('assessment')
  await page.getByRole('checkbox', { name: /IX A/ }).check()
  await closeArcadeFlow(page)

  await page.getByRole('group', { name: 'Sumber soal', exact: true }).getByRole('button', { name: 'Bank Soal', exact: true }).click()
  await page.getByRole('tab', { name: /^2 Soal/ }).click()
  await page.getByLabel('Pilih Bank Soal', { exact: true }).selectOption('ipa')
  await page.getByRole('button', { name: 'Tambah bank', exact: true }).click()
  await page.getByLabel('Jumlah dari Bank IPA', { exact: true }).fill('2')
  await page.getByRole('tab', { name: /^3 Tinjau/ }).click()

  await expect(page.getByText('Set soal yang akan dibekukan', { exact: true })).toBeVisible()
  await expect(page.locator('.arcade-assessment-draw li')).toHaveCount(2)
  await expect(page.locator('.arcade-assessment-draw')).toContainText('IPA · Soal 1')
  await expect.poll(() => previewCalls).toBe(1)
})
