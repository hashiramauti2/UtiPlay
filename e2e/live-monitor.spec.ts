import { expect, test } from '@playwright/test'
import type { LiveMonitorRoom, LiveRoomMonitor } from '../src/services/live-api'
import type { ActivitySession, ArcadeActivityProgress } from '../src/services/presence-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

test('Live Arena shows a centered empty panel and keeps room details compact on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 })
  await mockUi(page)

  const participant = {
    id: 's1', name: 'Siswa Uji', class_name: 'IX A', score: 320, ready: true,
    connection: 'disconnected' as const, connected: false, last_seen_ms: null, idle_ms: 65_000,
  }
  const room: LiveMonitorRoom = {
    id: 'arena-uji', pin: '583210', title: 'Kuis Informatika Kelas IX', mode: 'live-quiz',
    status: 'active', is_live: true, round: 3, sequence: 5, capacity: 30, host: null, created_at: null, finished_at: null,
    summary: { total: 2, online: 1, idle: 0, disconnected: 1, unknown: 0 },
    problem_count: 1, problems: [participant], participants: [participant], events: [],
  }
  await page.route(API + '/api/v1/utiplay/rooms/monitor**', async route => {
    const requested = new URL(route.request().url()).searchParams.get('filter')
    const filter = requested === 'recent' || requested === 'all' ? requested : 'active'
    const recent = filter === 'recent'
    const data: LiveRoomMonitor = {
      server_now: Date.now(),
      filter,
      thresholds: { online_ms: 15_000, disconnected_ms: 60_000 },
      summary: { rooms: recent ? 1 : 0, total: recent ? 2 : 0, online: recent ? 1 : 0, idle: 0, disconnected: recent ? 1 : 0, unknown: 0 },
      health: { ok: true, query_ms: 3 },
      rooms: recent ? [room] : [],
    }
    await route.fulfill({ json: { data } })
  })
  await page.goto('/?view=monitor&tab=arena')

  const summary = page.getByRole('region', { name: 'Ringkasan kelas' })
  const emptyPanel = page.getByRole('region', { name: 'Belum ada room yang dipantau' })
  const openArena = emptyPanel.getByRole('link', { name: 'Buka Live Arena' })
  await expect(emptyPanel).toBeVisible()
  expect((await summary.boundingBox())?.height).toBeLessThan(64)
  await expect(openArena).toHaveAttribute('href', '/?game=live-arena')
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 720 })
    expect((await emptyPanel.boundingBox())?.height).toBeGreaterThan(250)
    const button = (await openArena.boundingBox())!
    expect(Math.abs(button.x + button.width / 2 - width / 2)).toBeLessThan(2)
    await expect(openArena).toBeInViewport()
  }
  await page.setViewportSize({ width: 390, height: 720 })

  await page.getByRole('button', { name: '24 jam', exact: true }).click()
  const emptyHistory = page.getByRole('region', { name: 'Belum ada room pada rentang ini' })
  await expect(emptyHistory.getByText('Pilih rentang lain untuk melihat riwayat room.')).toBeVisible()

  await page.getByRole('button', { name: '1 jam', exact: true }).click()
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: room.title }) })
  await expect(card.getByText('1 peserta perlu dicek')).toBeVisible()
  await expect(emptyHistory).toBeHidden()
  await expect(card.getByText('Siswa Uji')).toBeInViewport()
  await expect(card.getByRole('link', { name: 'Buka room' })).toHaveAttribute('href', '/?game=live-arena&room=arena-uji')
  const monitor = page.locator('.live-monitor')
  expect(await monitor.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(390)
})

for (const width of [1280, 390]) {
  test(`Solo Arcade keeps the same student in view when heartbeats reorder sessions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.clock.install()
    await mockUi(page)
    const progress: ArcadeActivityProgress = {
      phase: 'playing', pack_title: 'Remedial Informatika', flow: 'assessment',
      question_number: 7, question_total: 30, question_title: 'Jaringan komputer', question_type: 'multiple-choice', settled: 6,
    }
    let sessions: ActivitySession[] = Array.from({ length: 30 }, (_, index) => ({
      id: `session-${index + 1}`, name: `Siswa ${String(index + 1).padStart(2, '0')}`, class_name: 'IX A',
      game: 'arcade', context: 'Sesi permainan', mode: 'run', status: 'online', idle_ms: 2000, latency_ms: 120,
      online: true, visibility: 'visible', connection_type: 'wifi', effective_type: null, rtt_ms: null,
      downlink_kbps: null, started_at: null, last_seen_at: null, ended_at: null, error_count: 0,
      progress,
    }))
    await page.route(API + '/api/v1/utiplay/activity/monitor**', route => route.fulfill({ json: { data: {
      sessions,
      summary: {
        sessions: sessions.length, online: sessions.filter(person => person.status === 'online').length,
        idle: 0, disconnected: sessions.filter(person => person.status === 'disconnected').length, ended: 0,
      },
      diagnosis: {}, events: [], health: { query_ms: 3 },
    } } }))
    await page.goto('/?view=monitor&tab=activity')

    const monitor = page.locator('.live-monitor')
    const table = monitor.getByRole('table', { name: 'Aktivitas siswa' })
    await expect(table.getByRole('rowheader')).toHaveCount(10, { timeout: 15_000 })
    await expect(monitor.getByText('1–10 dari 30 akun')).toBeVisible()
    await expect(table.getByRole('rowheader', { name: /Siswa 09/ })).toBeInViewport()
    await page.getByRole('button', { name: 'Halaman berikutnya' }).click()
    await expect(monitor.getByText('11–20 dari 30 akun')).toBeVisible()
    const student = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Siswa 18/ }) })
    await expect(student).toBeVisible()
    const search = page.getByRole('searchbox', { name: 'Cari nama, kelas, atau paket' })
    await search.fill('Siswa 01')
    await expect(table.getByRole('rowheader')).toHaveCount(1)
    await expect(table.getByRole('rowheader', { name: /Siswa 01/ })).toBeVisible()
    await search.clear()
    await expect(page.getByRole('button', { name: 'Halaman 1', exact: true })).toHaveAttribute('aria-current', 'page')
    await page.getByRole('combobox', { name: 'Jumlah akun per halaman' }).selectOption('50')
    await expect(table.getByRole('rowheader')).toHaveCount(30)
    const progressBar = student.getByRole('progressbar', { name: 'Progres soal Siswa 18' })
    await expect(progressBar).toHaveAttribute('value', '6')
    await student.evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }))
    const scrollTop = () => monitor.evaluate(node => node.scrollTop)
    const initialScroll = await scrollTop()
    expect(initialScroll).toBeGreaterThan(500)
    const studentTop = () => student.evaluate(node => node.getBoundingClientRect().top)
    const before = await studentTop()

    const changed = {
      ...sessions[17], status: 'disconnected' as const, idle_ms: 63_000,
      progress: { ...progress, question_number: 8, settled: 7 },
    }
    sessions = [changed, ...sessions.filter(person => person.id !== changed.id).reverse()]
    await page.clock.runFor(4_100)
    await expect(student.getByText('Terputus', { exact: true })).toBeVisible()
    await expect(progressBar).toHaveAttribute('value', '7')
    await expect(progressBar).toHaveAttribute('aria-valuetext', '7/30 soal diproses')
    expect(Math.abs(await studentTop() - before)).toBeLessThan(3)
    expect(Math.abs(await scrollTop() - initialScroll)).toBeLessThan(3)

    sessions = sessions.filter(person => person.id !== 'session-3')
    await page.clock.runFor(4_100)
    await expect(monitor.getByText('29 dari 29 akun')).toBeVisible()
    expect(Math.abs(await studentTop() - before)).toBeLessThan(3)
  })
}

test('Solo Arcade groups browser sessions by account and keeps their connection details', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await mockUi(page)
  const base: Omit<ActivitySession, 'id'> = {
    user_public_id: 'student-1', name: 'Siswa Uji', class_name: 'IX A', game: 'arcade', context: 'Lobby', mode: 'lobby',
    status: 'online', idle_ms: 1000, latency_ms: 120, online: true, visibility: 'visible',
    connection_type: 'wifi', effective_type: null, rtt_ms: null, downlink_kbps: null,
    started_at: null, last_seen_at: null, ended_at: null, error_count: 0,
  }
  await page.route(API + '/api/v1/utiplay/activity/monitor**', route => route.fulfill({ json: { data: {
    sessions: [
      { ...base, id: 'lobby' },
      { ...base, id: 'playing', mode: 'run', context: 'Sesi permainan', idle_ms: 4000, progress: {
        phase: 'playing', pack_title: 'Remedial Informatika', question_number: 8, question_total: 30, settled: 7,
        question_title: 'Jaringan komputer', question_type: 'multiple-choice',
        score: 640, correct: 6, incorrect: 1, timed_out: 0,
      } },
      { ...base, id: 'stale', mode: 'history', context: 'Riwayat', status: 'disconnected', idle_ms: 70000 },
      { ...base, id: 'namesake', user_public_id: 'student-2', status: 'disconnected', idle_ms: 75000 },
    ],
    summary: { sessions: 4, online: 2, idle: 0, disconnected: 2, ended: 0 },
    diagnosis: {}, events: [], health: { query_ms: 3 },
  } } }))
  await page.goto('/?view=monitor&tab=activity')

  const rows = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Siswa Uji/ }) })
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('2 dari 2 akun')).toBeVisible()
  const player = rows.filter({ has: page.getByRole('progressbar') })
  await expect(player.getByRole('progressbar')).toHaveAttribute('value', '7')
  const nameCell = player.getByRole('rowheader')
  const nameWidth = () => nameCell.evaluate(cell => cell.getBoundingClientRect().width)
  const widthBeforeDetails = await nameWidth()
  await player.getByRole('button', { name: 'Detail Siswa Uji' }).click()
  await expect(page.getByText('Nilai 640')).toBeVisible()
  await expect(page.getByText('Benar 6')).toBeVisible()
  await expect(page.getByText('Salah 1')).toBeVisible()
  await expect(page.getByText('Arcade · Riwayat')).toBeHidden()
  await page.getByText('2 sesi lain').click()
  await expect(page.getByText('Arcade · Riwayat')).toBeVisible()
  expect(await nameWidth()).toBe(widthBeforeDetails)

  await page.getByRole('button', { name: 'Tampilkan terputus', exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(player).toHaveCount(0)
  await expect(rows.getByText('Terputus', { exact: true })).toBeVisible()
})

test('Solo Arcade lists the latest finished attempts with direct report links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 })
  await mockUi(page)
  await page.route(API + '/api/v1/utiplay/activity/monitor**', route => route.fulfill({ json: { data: {
    sessions: [],
    summary: { sessions: 0, online: 0, idle: 0, disconnected: 0, ended: 0 },
    diagnosis: {}, events: [], health: { query_ms: 2 },
    recent_runs: [
      {
        id: 'run-1', name: 'Alya Putri', class_name: 'IX A', pack_id: 'asesmen-ipa', pack_title: 'Asesmen IPA',
        mode: 'assessment', kind: 'remedial', score: 95, correct_count: 19, questions_total: 20, active_ms: 700_000,
        finished_at: new Date(Date.now() - 3 * 60_000).toISOString(),
      },
      {
        id: 'run-2', name: 'Bima Pratama', class_name: 'IX B', pack_id: 'tantangan-umum', pack_title: 'Tantangan Umum',
        mode: 'sprint', kind: 'main', score: 700, correct_count: 2, questions_total: 2, active_ms: 40_000,
        finished_at: new Date(Date.now() - 15 * 60_000).toISOString(),
      },
    ],
  } } }))
  await page.goto('/?view=monitor&tab=activity')

  const panel = page.getByRole('region', { name: 'Selesai terbaru' })
  await expect(panel).toBeVisible()
  const first = panel.getByRole('listitem').first()
  await expect(first).toContainText('Alya Putri')
  await expect(first).toContainText('IX A')
  await expect(first).toContainText('Remedial')
  await expect(first).toContainText('19/20 benar')
  await expect(first).toContainText('95')
  await expect(panel.getByRole('link', { name: 'Asesmen IPA' }))
    .toHaveAttribute('href', '/?view=studio&section=reports&kind=arcade&pack=asesmen-ipa')
  await expect(panel.getByRole('link', { name: 'Buka laporan Arcade' }))
    .toHaveAttribute('href', '/?view=studio&section=reports&kind=arcade')
  expect(await page.locator('.live-monitor').evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(390)
})

test('Solo Arcade opens a package-scoped monitor link and can clear its focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 720 })
  await mockUi(page)
  const sessions: ActivitySession[] = [
    {
      id: 'pack-a-session', name: 'Siswa Paket A', class_name: 'IX A', game: 'arcade', context: 'Sesi permainan', mode: 'run',
      status: 'online', idle_ms: 1000, latency_ms: 80, online: true, visibility: 'visible', connection_type: 'wifi', effective_type: null,
      rtt_ms: null, downlink_kbps: null, started_at: null, last_seen_at: null, ended_at: null, error_count: 0,
      progress: { phase: 'playing', pack_id: 'pack-a', pack_title: 'Asesmen Paket A', flow: 'assessment', question_number: 3, question_total: 10, question_title: 'Soal A', question_type: 'multiple-choice', settled: 2 },
    },
    {
      id: 'pack-b-session', name: 'Siswa Paket B', class_name: 'IX B', game: 'arcade', context: 'Sesi permainan', mode: 'run',
      status: 'online', idle_ms: 1000, latency_ms: 80, online: true, visibility: 'visible', connection_type: 'wifi', effective_type: null,
      rtt_ms: null, downlink_kbps: null, started_at: null, last_seen_at: null, ended_at: null, error_count: 0,
      progress: { phase: 'playing', pack_id: 'pack-b', pack_title: 'Asesmen Paket B', flow: 'assessment', question_number: 5, question_total: 10, question_title: 'Soal B', question_type: 'multiple-choice', settled: 4 },
    },
  ]
  const requestedPacks: Array<string | null> = []
  await page.route(API + '/api/v1/utiplay/activity/monitor**', async route => {
    const url = new URL(route.request().url())
    const pack = url.searchParams.get('pack')
    requestedPacks.push(pack)
    const selected = pack ? sessions.filter(person => person.progress?.pack_id === pack) : sessions
    await route.fulfill({ json: { data: {
      filter: url.searchParams.get('filter') ?? 'active', scope: { pack_id: pack, session_key: null },
      server_now: Date.now(), thresholds: { online_ms: 20_000, disconnected_ms: 60_000 },
      sessions: selected, summary: { sessions: selected.length, online: selected.length, idle: 0, disconnected: 0, ended: 0 },
      diagnosis: {}, games: [], events: [], health: { query_ms: 2 },
    } } })
  })

  await page.goto('/?view=monitor&tab=activity&pack=pack-a')
  await expect(page.getByRole('status').filter({ hasText: 'Fokus Asesmen Paket A' })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /Siswa Paket A/ })).toBeVisible()
  await expect(page.getByRole('rowheader', { name: /Siswa Paket B/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'Hapus fokus' }).click()
  await expect(page.getByRole('rowheader', { name: /Siswa Paket B/ })).toBeVisible()
  expect(requestedPacks).toContain('pack-a')
  expect(requestedPacks.at(-1)).toBeNull()
})
