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
    const student = monitor.getByRole('article').filter({ hasText: 'Siswa 18' })
    await expect(student).toBeVisible({ timeout: 15_000 })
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
    await expect(monitor.getByText('29 dari 29 sesi')).toBeVisible()
    expect(Math.abs(await studentTop() - before)).toBeLessThan(3)
  })
}
