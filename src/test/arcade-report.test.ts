import { describe, expect, it } from 'vitest'
import readExcelFile from 'read-excel-file/node'
import { strFromU8, unzipSync } from 'fflate'
import { arcadeReportPath, type ArcadePackReport } from '../services/arcade-api'
import { createArcadeWorkbook } from '../studio/arcade-report-excel'

function sampleArcadeReport(): ArcadePackReport {
  return {
    pack: {
      id: 'pack-info-ix',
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
        { number: 2, ruleset: 'arcade.competitive.v6', mode: 'sprint', questions_count: 30, runs_count: 5, students_count: 2 },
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
      total_runs: 6,
      finished_runs: 4,
      ongoing_runs: 1,
      expired_runs: 1,
      avg_runs_per_student: 3,
      top_score: 2800,
      avg_best_score: 2150,
    },
    students: [
      {
        user_id: 'stu-1',
        rank: 1,
        name: 'Alya Putri',
        class_name: 'IX A',
        account_source: 'uticlass',
        account_role: 'student',
        total_runs: 4,
        finished_runs: 3,
        ongoing_runs: 0,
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
        rank: 54,
        name: 'Bima Pratama',
        class_name: 'IX B',
        account_source: 'uticlass',
        account_role: 'student',
        total_runs: 2,
        finished_runs: 1,
        ongoing_runs: 1,
        expired_runs: 0,
        best_score: 1500,
        best_active_ms: 240100,
        best_completed_questions: 15,
        best_questions_count: 30,
        first_score: 1500,
        latest_score: 1500,
        avg_score: 1500,
        first_played_at: '2026-11-29T05:00:00Z',
        last_played_at: '2026-11-30T04:00:00Z',
      },
    ],
    runs: [
      {
        id: 'run-2',
        user_id: 'stu-1',
        student_name: 'Alya Putri',
        class_name: 'IX A',
        attempt_number: 4,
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
        id: 'run-1',
        user_id: 'stu-2',
        student_name: 'Bima Pratama',
        class_name: 'IX B',
        attempt_number: 2,
        attempts_total: 2,
        version: 2,
        mode: 'sprint',
        status: 'ongoing',
        score: 200,
        active_ms: 35000,
        questions_count: 30,
        settled_questions: 2,
        completed_questions: 2,
        incorrect_questions: 0,
        timed_out_questions: 0,
        created_at: '2026-11-30T04:00:00Z',
        finished_at: null,
      },
    ],
    runs_total: 2,
    runs_truncated: false,
  }
}

describe('Arcade teacher report and Excel export', () => {
  it('builds Studio Arcade report paths cleanly', () => {
    expect(arcadeReportPath()).toBe('/?view=studio&section=reports&kind=arcade')
    expect(arcadeReportPath('pack 1')).toBe('/?view=studio&section=reports&kind=arcade&pack=pack+1')
  })

  it('exports a three-sheet workbook with numeric counts, scores, ranks beyond 50, and WITA dates', async () => {
    const report = sampleArcadeReport()
    const bytes = createArcadeWorkbook(report, new Date('2026-11-30T04:00:00Z'))
    const sheets = await readExcelFile(Buffer.from(bytes), { dateFormat: 'dd mmm yyyy hh:mm "WITA"' })

    expect(sheets.map((sheet) => sheet.sheet)).toEqual(['Ringkasan', 'Rekap Siswa', 'Semua Riwayat Main'])

    const summary = sheets[0].data
    const students = sheets[1].data.slice(4)
    const runs = sheets[2].data.slice(4)

    expect(summary.find((row) => row[0] === 'Total percobaan (main)')?.[1]).toBe(6)
    expect(summary.find((row) => row[0] === 'Rata-rata percobaan per siswa')?.[1]).toBe(3)
    expect(students).toHaveLength(2)
    expect(students[0].slice(0, 13)).toEqual([1, 'Alya Putri', 'IX A', 'UtiClass', 4, 3, 0, 1, 2800, '3:05,420', 1400, 2800, 2100])
    expect(students[1][0]).toBe(54)
    expect(runs).toHaveLength(2)
    expect(runs[0].slice(2, 11)).toEqual(['Alya Putri', 'IX A', 4, 4, 2, 'Sprint', 'Selesai', 2800, '3:05,420'])
    expect(runs[1][8]).toBe('Belum selesai')
  })

  it('prevents formula injection and strips invalid XML characters while handling empty reports', async () => {
    const report = sampleArcadeReport()
    report.students[0].name = '=SUM(A1:A2)'
    report.runs[0].student_name = '=HYPERLINK("https://evil.test")'
    report.pack.title = 'Judul & Uji <Script>' + String.fromCharCode(1)

    const bytes = createArcadeWorkbook(report)
    const sheets = await readExcelFile(Buffer.from(bytes))
    expect(sheets[1].data[4][1]).toBe('=SUM(A1:A2)')
    expect(sheets[2].data[4][2]).toBe('=HYPERLINK("https://evil.test")')
    for (const [name, content] of Object.entries(unzipSync(bytes))) {
      if (name.startsWith('xl/worksheets/')) expect(strFromU8(content)).not.toMatch(/<f[ >]/)
    }

    report.students = []
    report.runs = []
    expect(() => createArcadeWorkbook(report)).not.toThrow()
  })
})
