import { describe, expect, it } from 'vitest'
import {
  describeAccessQuota,
  describePackSchedule,
  fromLocalDateTimeInput,
  toLocalDateTimeInput,
} from '../games/arcade/access-schedule'
import type { ArcadePackReport, ArcadePlayerAccess } from '../services/arcade-api'
import { createArcadeWorkbook } from '../studio/arcade-report-excel'
import {
  buildCalendarMonthGrid,
  composeLocalDateTime,
  formatScheduleTriggerLabel,
  parseLocalDateTimeParts,
  shiftLocalDate,
} from '../studio/schedule-datetime'
import type { PlaySession } from '../services/play-api'
import { canAccessStudentAssessments } from '../auth/studio-access'
import readExcelFile from 'read-excel-file/node'

function sampleAccess(overrides: Partial<ArcadePlayerAccess> = {}): ArcadePlayerAccess {
  return {
    attempt_limit: 3,
    extra_attempts: 0,
    max_attempts: 3,
    used_attempts: 1,
    finished_attempts: 1,
    abandoned_attempts: 0,
    expired_attempts: 0,
    remaining_attempts: 2,
    opens_at: null,
    closes_at: null,
    extended_until: null,
    effective_closes_at: null,
    schedule_status: 'always',
    can_start_new: true,
    can_abandon_and_start: false,
    blocked_reason: null,
    ongoing_run: null,
    ready_run_id: null,
    ...overrides,
  }
}

describe('Arcade access schedule helpers and Excel metadata', () => {
  it('roundtrips local datetime input and formats schedule and quota labels', () => {
    const iso = fromLocalDateTimeInput('2026-12-01T08:30')
    expect(iso).toBeTruthy()
    expect(toLocalDateTimeInput(iso)).toBe('2026-12-01T08:30')
    expect(fromLocalDateTimeInput('')).toBeNull()
    expect(toLocalDateTimeInput(null)).toBe('')

    expect(describePackSchedule({ schedule_status: 'always' })).toBe('Selalu terbuka')
    expect(describePackSchedule({ schedule_status: 'scheduled', opens_at: iso })).toMatch(/^Dibuka /)
    expect(describePackSchedule({ schedule_status: 'closed', closes_at: iso })).toMatch(/^Ditutup /)
    expect(describePackSchedule({ schedule_status: 'open', closes_at: iso, extended_until: iso })).toMatch(/^Susulan s\/d /)

    expect(describeAccessQuota(sampleAccess({ max_attempts: null }))).toBe('Tanpa batas percobaan')
    expect(describeAccessQuota(sampleAccess({ extra_attempts: 1, max_attempts: 4, remaining_attempts: 3 }))).toBe(
      'Sisa 3 dari 4× kesempatan (+1 ekstra guru)',
    )
  })

  it('exports abandoned status, excuse flag, and quota summary in Excel', async () => {
    const report: ArcadePackReport = {
      pack: {
        id: 'pack-access',
        title: 'Uji Kuota',
        subject: 'IPA',
        status: 'published',
        visibility: 'unlisted',
        published_version: 1,
        is_mine: true,
        can_manage_access: true,
        owner_name: 'Bu Guru',
        ruleset: 'arcade.competitive.v6',
        mode: 'learn',
        attempt_limit: 3,
        schedule_status: 'open',
        versions: [{ number: 1, ruleset: 'arcade.competitive.v6', mode: 'learn', questions_count: 10, runs_count: 2, students_count: 1 }],
      },
      filters: { version: null, class_name: null, q: '', status: 'all', sort: 'attempts', classes: ['IX A'], has_unassigned_class: false },
      summary: {
        students_count: 1,
        students_finished_count: 1,
        total_runs: 2,
        finished_runs: 1,
        ongoing_runs: 0,
        abandoned_runs: 1,
        expired_runs: 0,
        excused_runs: 1,
        avg_runs_per_student: 2,
        top_score: 900,
        avg_best_score: 900,
      },
      students: [
        {
          user_id: 'stu-1',
          rank: 1,
          name: 'Dina',
          class_name: 'IX A',
          account_source: 'uticlass',
          account_role: 'student',
          total_runs: 2,
          finished_runs: 1,
          ongoing_runs: 0,
          abandoned_runs: 1,
          expired_runs: 0,
          excused_runs: 1,
          used_attempts: 1,
          extra_attempts: 0,
          max_attempts: 3,
          remaining_attempts: 2,
          best_score: 900,
          best_active_ms: 12000,
          best_completed_questions: 9,
          best_questions_count: 10,
          first_score: 900,
          latest_score: 900,
          avg_score: 900,
          first_played_at: '2026-11-30T01:00:00Z',
          last_played_at: '2026-11-30T02:00:00Z',
        },
      ],
      runs: [
        {
          id: 'run-2',
          user_id: 'stu-1',
          student_name: 'Dina',
          class_name: 'IX A',
          attempt_number: 2,
          attempts_total: 2,
          version: 1,
          mode: 'learn',
          status: 'abandoned',
          quota_excused: true,
          score: 100,
          active_ms: 5000,
          questions_count: 10,
          settled_questions: 1,
          completed_questions: 1,
          incorrect_questions: 0,
          timed_out_questions: 0,
          created_at: '2026-11-30T02:00:00Z',
          finished_at: null,
          abandoned_at: '2026-11-30T02:02:00Z',
        },
      ],
      runs_total: 1,
      runs_truncated: false,
    }

    const bytes = createArcadeWorkbook(report, new Date('2026-11-30T03:00:00Z'))
    const sheets = await readExcelFile(Buffer.from(bytes))
    expect(sheets[0].data.find((row) => row[0] === 'Putaran dihentikan')?.[1]).toBe(1)
    expect(sheets[0].data.find((row) => row[0] === 'Sesi bebas kuota')?.[1]).toBe(1)
    expect(sheets[0].data.find((row) => row[0] === 'Batas percobaan paket')?.[1]).toBe('3× per akun')
    expect(sheets[1].data[4].slice(15)).toEqual([1, 1, 3])
    expect(sheets[2].data[4][8]).toBe('Dihentikan')
    expect(sheets[2].data[4][15]).toBe('Ya')
  })

  it('builds Monday-first calendar grids and formats local schedule date-times', () => {
    expect(parseLocalDateTimeParts('2026-12-05T07:00')).toEqual({
      date: '2026-12-05',
      hour: 7,
      minute: 0,
    })
    expect(parseLocalDateTimeParts('2026-02-30T07:00')).toBeNull()
    expect(parseLocalDateTimeParts('2026-12-05T25:00')).toBeNull()
    expect(parseLocalDateTimeParts('')).toBeNull()

    expect(composeLocalDateTime('2026-12-05', 7, 5)).toBe('2026-12-05T07:05')
    expect(shiftLocalDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(formatScheduleTriggerLabel('2026-12-05T07:00')).toBe('Sab, 5 Des 2026 · 07:00')
    expect(formatScheduleTriggerLabel('')).toBe('')

    const grid = buildCalendarMonthGrid(2026, 11, new Date(2026, 11, 3))
    expect(grid).toHaveLength(42)
    expect(grid[0]).toEqual({ isoDate: '2026-11-30', day: 30, inCurrentMonth: false, isToday: false })
    expect(grid[1]).toEqual({ isoDate: '2026-12-01', day: 1, inCurrentMonth: true, isToday: false })
    expect(grid[3]).toEqual({ isoDate: '2026-12-03', day: 3, inCurrentMonth: true, isToday: true })
    expect(grid[31]).toEqual({ isoDate: '2026-12-31', day: 31, inCurrentMonth: true, isToday: false })
  })

  it('recognizes UtiClass student sessions eligible for assessment shortcuts without studio roles', () => {
    const base: PlaySession = {
      id: 'stu-1',
      name: 'Rani',
      email: null,
      status: 'active',
      auth_provider: 'uticlass',
      capabilities: { studio: false },
      identities: [{ provider: 'uticlass', issuer: 'https://class.example.test', subject: 'stu-1', email: null }],
      memberships: [{ organization: { id: 'org-1', name: 'SMP 1', slug: 'smp-1', type: 'school' }, role: 'student', status: 'active' }],
    }
    expect(canAccessStudentAssessments(null)).toBe(false)
    expect(canAccessStudentAssessments(base)).toBe(true)
    expect(canAccessStudentAssessments({ ...base, auth_provider: 'google' })).toBe(false)
    expect(canAccessStudentAssessments({ ...base, auth_provider: 'utiverse', school_session: true })).toBe(true)
    expect(canAccessStudentAssessments({ ...base, auth_provider: 'utiverse', school_session: false })).toBe(false)
    expect(canAccessStudentAssessments({ ...base, status: 'inactive' })).toBe(false)
    expect(canAccessStudentAssessments({ ...base, capabilities: { studio: true } })).toBe(false)
    expect(canAccessStudentAssessments({ ...base, auth_provider: undefined })).toBe(true)
  })
})
