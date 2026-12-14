import { expect, test, type Page } from '@playwright/test'
import readExcelFile from 'read-excel-file/node'
import { mockUi } from './fixtures/studio'
import type { ArcadePackReport, ArcadeReportPackSummary, ArcadeRunDetail } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

function samplePackSummaries(): ArcadeReportPackSummary[] {
  return [
    {
      id: 'arcade-pack-1',
      title: 'Evaluasi Excel Kelas IX',
      subject: 'Informatika',
      status: 'published',
      visibility: 'public',
      published_version: 2,
      is_mine: true,
      owner_name: 'Bu Guru',
      mode: 'sprint',
      questions_count: 30,
      students_count: 55,
      runs_count: 140,
      finished_count: 120,
      last_activity_at: '2026-11-30T03:00:00Z',
      updated_at: '2026-11-29T01:00:00Z',
    },
    {
      id: 'arcade-pack-2',
      title: 'Latihan Kosakata',
      subject: 'Bahasa Inggris',
      status: 'published',
      visibility: 'private',
      published_version: 1,
      is_mine: true,
      owner_name: 'Bu Guru',
      mode: 'learn',
      questions_count: 10,
      students_count: 0,
      runs_count: 0,
      finished_count: 0,
      last_activity_at: null,
      updated_at: '2026-11-28T01:00:00Z',
    },
  ]
}

function samplePackReport(): ArcadePackReport {
  return {
    pack: {
      id: 'arcade-pack-1',
      title: 'Evaluasi Excel Kelas IX',
      subject: 'Informatika',
      status: 'published',
      visibility: 'public',
      published_version: 2,
      is_mine: true,
      owner_name: 'Bu Guru',
      ruleset: 'arcade.competitive.v6',
      mode: 'sprint',
      versions: [
        { number: 2, ruleset: 'arcade.competitive.v6', mode: 'sprint', questions_count: 30, runs_count: 4, students_count: 2 },
        { number: 1, ruleset: 'arcade.competitive.v3', mode: 'learn', questions_count: 20, runs_count: 1, students_count: 1 },
      ],
    },
    filters: {
      version: null,
      class_name: null,
      q: '',
      status: 'all',
      sort: 'attempts',
      classes: ['IX A', 'IX B'],
      has_unassigned_class: false,
    },
    summary: {
      students_count: 2,
      students_finished_count: 2,
      total_runs: 5,
      finished_runs: 3,
      ongoing_runs: 1,
      expired_runs: 1,
      avg_runs_per_student: 2.5,
      top_score: 2800,
      avg_best_score: 2150,
    },
    students: [
      {
        user_id: 'stu-1',
        rank: 54,
        name: 'Rani Pratiwi',
        class_name: 'IX A',
        account_source: 'uticlass',
        account_role: 'student',
        total_runs: 4,
        finished_runs: 2,
        ongoing_runs: 1,
        expired_runs: 1,
        best_score: 2800,
        best_active_ms: 185420,
        best_completed_questions: 28,
        best_questions_count: 30,
        first_score: 1400,
        latest_score: 2800,
        avg_score: 2100,
        first_played_at: '2026-11-29T01:00:00Z',
        last_played_at: '2026-11-30T03:00:00Z',
      },
      {
        user_id: 'stu-2',
        rank: 55,
        name: 'Bima Pratama',
        class_name: 'IX B',
        account_source: 'uticlass',
        account_role: 'student',
        total_runs: 1,
        finished_runs: 1,
        ongoing_runs: 0,
        expired_runs: 0,
        best_score: 1500,
        best_active_ms: 240100,
        best_completed_questions: 15,
        best_questions_count: 30,
        first_score: 1500,
        latest_score: 1500,
        avg_score: 1500,
        first_played_at: '2026-11-29T05:00:00Z',
        last_played_at: new Date().toISOString(),
      },
    ],
    runs: [
      {
        id: 'run-4',
        user_id: 'stu-1',
        student_name: 'Rani Pratiwi',
        class_name: 'IX A',
        attempt_number: 4,
        attempts_total: 4,
        version: 2,
        mode: 'sprint',
        status: 'ongoing',
        score: 300,
        active_ms: 25000,
        questions_count: 30,
        settled_questions: 3,
        completed_questions: 3,
        incorrect_questions: 0,
        timed_out_questions: 0,
        created_at: '2026-11-30T03:10:00Z',
        finished_at: null,
      },
      {
        id: 'run-3',
        user_id: 'stu-1',
        student_name: 'Rani Pratiwi',
        class_name: 'IX A',
        attempt_number: 3,
        attempts_total: 4,
        version: 2,
        mode: 'sprint',
        status: 'finished',
        score: 2800,
        active_ms: 185420,
        questions_count: 30,
        settled_questions: 30,
        completed_questions: 28,
        incorrect_questions: 2,
        timed_out_questions: 0,
        created_at: '2026-11-30T02:55:00Z',
        finished_at: '2026-11-30T03:00:00Z',
      },
      {
        id: 'run-2',
        user_id: 'stu-1',
        student_name: 'Rani Pratiwi',
        class_name: 'IX A',
        attempt_number: 2,
        attempts_total: 4,
        version: 2,
        mode: 'sprint',
        status: 'finished',
        score: 1400,
        active_ms: 210000,
        questions_count: 30,
        settled_questions: 30,
        completed_questions: 14,
        incorrect_questions: 16,
        timed_out_questions: 0,
        created_at: '2026-11-29T04:00:00Z',
        finished_at: '2026-11-29T04:10:00Z',
      },
      {
        id: 'run-1',
        user_id: 'stu-1',
        student_name: 'Rani Pratiwi',
        class_name: 'IX A',
        attempt_number: 1,
        attempts_total: 4,
        version: 1,
        mode: 'learn',
        status: 'expired',
        score: 200,
        active_ms: null,
        questions_count: 20,
        settled_questions: 2,
        completed_questions: 2,
        incorrect_questions: 0,
        timed_out_questions: 0,
        created_at: '2026-11-29T01:00:00Z',
        finished_at: null,
      },
      {
        id: 'run-5',
        user_id: 'stu-2',
        student_name: 'Bima Pratama',
        class_name: 'IX B',
        attempt_number: 1,
        attempts_total: 1,
        version: 2,
        mode: 'sprint',
        status: 'finished',
        score: 1500,
        active_ms: 240100,
        questions_count: 30,
        settled_questions: 30,
        completed_questions: 15,
        incorrect_questions: 15,
        timed_out_questions: 0,
        created_at: '2026-11-30T04:00:00Z',
        finished_at: '2026-11-30T04:06:00Z',
      },
    ],
    runs_total: 5,
    runs_truncated: false,
  }
}

function sampleRunDetail(): ArcadeRunDetail {
  return {
    run: {
      id: 'run-3',
      pack_id: 'arcade-pack-1',
      pack_title: 'Evaluasi Excel Kelas IX',
      version: 2,
      mode: 'sprint',
      status: 'finished',
      score: 2800,
      active_ms: 185420,
      created_at: '2026-11-30T02:55:00Z',
      finished_at: '2026-11-30T03:00:00Z',
    },
    student: {
      user_id: 'stu-1',
      name: 'Rani Pratiwi',
      class_name: 'IX A',
      account_source: 'uticlass',
      account_role: 'student',
    },
    items: [
      {
        index: 1,
        id: 'q1',
        type: 'multiple-choice',
        title: 'Fungsi penjumlahan',
        prompt: 'Fungsi Excel untuk menjumlahkan rentang sel adalah?',
        status: 'complete',
        score: 100,
        found: 1,
        total: 1,
        active_ms: 4200,
        remaining_ms: null,
        power_ups_used: 0,
        submitted: 'SUM',
        correct_answer: 'SUM',
        explanation: 'SUM digunakan untuk menjumlahkan angka.',
      },
      {
        index: 2,
        id: 'q2',
        type: 'true-false',
        title: 'Tanda formula',
        prompt: 'Semua formula Excel diawali dengan tanda #.',
        status: 'incorrect',
        score: 0,
        found: 0,
        total: 1,
        active_ms: 5100,
        remaining_ms: null,
        power_ups_used: 0,
        submitted: 'Benar',
        correct_answer: 'Salah',
        explanation: 'Formula Excel diawali tanda =.',
      },
    ],
  }
}

async function setupRoutes(page: Page) {
  await mockUi(page)
  const queries: string[] = []
  await page.route(API + '/api/v1/utiplay/tournaments/reports?**', (route) =>
    route.fulfill({ json: { data: { events: [], next_before: null } } }),
  )
  await page.route(API + '/api/v1/utiplay/arcade/reports', (route) =>
    route.fulfill({ json: { data: samplePackSummaries(), meta: { page: 1, last_page: 1, total: 2, per_page: 24 } } }),
  )
  await page.route(API + '/api/v1/utiplay/arcade/reports?*', (route) => {
    const params = new URL(route.request().url()).searchParams
    const onlyWithRuns = params.get('only_with_runs') === '1'
    const items = samplePackSummaries().filter((item) => (!onlyWithRuns || item.runs_count > 0))
    return route.fulfill({ json: { data: items, meta: { page: 1, last_page: 1, total: items.length, per_page: 24 } } })
  })
  await page.route(API + '/api/v1/utiplay/arcade/reports/arcade-pack-1**', (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/runs/run-3')) {
      return route.fulfill({ json: { data: sampleRunDetail() } })
    }
    queries.push(url.searchParams.toString())
    const base = samplePackReport()
    const className = url.searchParams.get('class_name')
    if (className === 'IX A') {
      base.students = base.students.filter((student) => student.class_name === 'IX A')
      base.runs = base.runs.filter((run) => run.class_name === 'IX A')
      base.summary.students_count = 1
      base.summary.total_runs = 4
    }
    return route.fulfill({ json: { data: base } })
  })
  return { queries }
}

for (const width of [1440, 390]) {
  test(`teacher switches between Live Tournament and Arcade reports and opens pack from list at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await setupRoutes(page)
    await page.goto('/?view=studio&section=reports')
    await expect(page.getByRole('heading', { name: 'Belum ada permainan yang cocok', exact: true })).toBeVisible({ timeout: 20000 })

    await page.getByRole('button', { name: 'Arcade (Riwayat Siswa)', exact: true }).click()
    await expect(page).toHaveURL(/kind=arcade/)
    await expect(page.getByRole('heading', { name: 'Riwayat siswa di Arcade', exact: true })).toBeVisible()
    await expect(page.locator('.tr-session')).toHaveCount(2)
    await expect(page.locator('.tr-session').first()).toContainText('55siswa')
    await expect(page.locator('.tr-session').first()).toContainText('140kali main')
    if (width === 390) {
      const sessionCols = await page.locator('.tr-sessions').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      expect(sessionCols).toBe(2)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: test.info().outputPath(`arcade-list-${width}.png`) })
    }

    await page.getByLabel('Hanya yang sudah dimainkan', { exact: true }).check()
    await expect(page.locator('.tr-session')).toHaveCount(1)

    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Belum ada permainan yang cocok', exact: true })).toBeVisible()
  })
}

for (const width of [1440, 390]) {
  test(`Arcade report shows all student attempts, modal breakdown, run log, and Excel download at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const { queries } = await setupRoutes(page)
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto('/?view=studio&section=reports&kind=arcade&pack=arcade-pack-1')
    await expect(page.getByRole('heading', { name: 'Evaluasi Excel Kelas IX', exact: true })).toBeVisible({ timeout: 20000 })
    await expect(page.locator('.ar-metrics')).toContainText('2,5×')
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(2)
    await expect(page.locator('.tr-table tbody tr').first()).toContainText('#54')
    await expect(page.locator('.tr-table tbody tr').first()).toContainText('Rani Pratiwi')
    await expect(page.locator('.tr-table tbody tr').first()).toContainText('4×')
    await expect(page.locator('.tr-table tbody tr').first()).toContainText('1.400 → 2.800')

    // Aktivitas narrows the roster by last played, just like the assessment recap.
    await page.getByRole('combobox', { name: 'Aktivitas', exact: true }).selectOption('today')
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(1)
    await expect(page.locator('.tr-table tbody tr').first()).toContainText('Bima Pratama')
    await expect(page.getByRole('button', { name: 'Rekap Siswa (1/2)', exact: true })).toBeVisible()
    await page.getByRole('combobox', { name: 'Aktivitas', exact: true }).selectOption('all')
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(2)

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (width === 390) {
      const filterCols = await page.locator('.ar-filters').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      const metricCols = await page.locator('.ar-metrics').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
      expect(filterCols).toBe(2)
      expect(metricCols).toBe(2)
      await page.screenshot({ path: test.info().outputPath(`arcade-detail-${width}.png`) })
    }

    await page.getByRole('button', { name: 'Lihat riwayat Rani Pratiwi', exact: true }).click()
    const studentDialog = page.getByRole('dialog', { name: 'Rani Pratiwi', exact: true })
    await expect(studentDialog).toBeVisible()
    await expect(studentDialog.locator('.ar-attempt-card')).toHaveCount(4)
    await studentDialog.locator('.ar-attempt-card').nth(2).getByRole('button', { name: 'Lihat rincian soal', exact: true }).click()
    await expect(studentDialog).toContainText('Fungsi penjumlahan')
    await expect(studentDialog).toContainText('Jawaban siswa: SUM')
    await page.keyboard.press('Escape')
    await expect(studentDialog).not.toBeVisible()

    await page.getByRole('button', { name: 'Semua Riwayat Main (5)', exact: true }).click()
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(5)
    await page.getByLabel('Filter status').selectOption('finished')
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(3)

    await page.getByLabel('Kelas', { exact: true }).selectOption('IX A')
    await expect.poll(() => queries.some((query) => query.includes('class_name=IX+A'))).toBe(true)
    await expect(page.locator('.tr-table tbody tr')).toHaveCount(2)

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Unduh Excel (.xlsx)', exact: true }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('riwayat-arcade-Evaluasi Excel Kelas IX.xlsx')
    const sheets = await readExcelFile((await download.path())!)
    expect(sheets.map((sheet) => sheet.sheet)).toEqual(['Ringkasan', 'Rekap Siswa', 'Semua Riwayat Main'])
    expect(sheets[1].data.slice(4)).toHaveLength(1)
    expect(sheets[2].data.slice(4)).toHaveLength(4)

    expect(errors).toEqual([])
  })
}
