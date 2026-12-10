import { expect, test } from '@playwright/test'
import type { ActivitySession, ArcadeActivityProgress } from '../src/services/presence-api'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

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
