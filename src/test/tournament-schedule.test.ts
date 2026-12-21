import { describe, expect, it } from 'vitest'
import type { TournamentSchedule } from '../services/tournament-api'
import {
  describeTournamentSchedule,
  formatWita,
  isoToWitaInput,
  scheduleJoinBlocker,
  tournamentScheduleStatusLabel,
  validateScheduleFields,
  witaInputToIso,
} from '../games/live-arena/tournament-schedule'

function schedule(overrides: Partial<TournamentSchedule> = {}): TournamentSchedule {
  return {
    opens_at: null,
    starts_at: null,
    closes_at: null,
    status: 'always',
    server_now: Date.parse('2026-12-21T00:00:00Z'),
    ...overrides,
  }
}

describe('tournament schedule', () => {
  it('mengonversi input WITA ke UTC dan kembali ke jam dinding WITA', () => {
    expect(witaInputToIso('2026-12-21T10:00')).toBe('2026-12-21T02:00:00.000Z')
    expect(witaInputToIso('2026-12-21T10:00:30')).toBe('2026-12-21T02:00:30.000Z')
    expect(witaInputToIso('')).toBeNull()
    expect(witaInputToIso('bukan-waktu')).toBeNull()
    expect(isoToWitaInput('2026-12-21T02:00:00.000Z')).toBe('2026-12-21T10:00')
    expect(isoToWitaInput(null)).toBe('')
    expect(formatWita('2026-12-21T02:00:00.000Z')).toContain('10.00')
  })

  it('memvalidasi urutan jadwal buka < mulai < tutup dan tutup masa depan', () => {
    const now = Date.parse('2026-12-21T00:00:00Z')
    expect(validateScheduleFields({ opens_at: null, starts_at: null, closes_at: null }, now)).toBeNull()
    expect(validateScheduleFields({
      opens_at: '2026-12-21T01:00:00Z',
      starts_at: '2026-12-21T02:00:00Z',
      closes_at: '2026-12-21T03:00:00Z',
    }, now)).toBeNull()
    expect(validateScheduleFields({
      opens_at: '2026-12-21T02:00:00Z',
      starts_at: '2026-12-21T01:00:00Z',
    }, now)).toContain('sebelum jadwal mulai')
    expect(validateScheduleFields({
      starts_at: '2026-12-21T03:00:00Z',
      closes_at: '2026-12-21T02:00:00Z',
    }, now)).toContain('sebelum jadwal tutup')
    expect(validateScheduleFields({
      opens_at: '2026-12-21T03:00:00Z',
      closes_at: '2026-12-21T02:00:00Z',
    }, now)).toContain('sebelum jadwal tutup')
    expect(validateScheduleFields({ closes_at: '2026-12-20T23:59:00Z' }, now)).toContain('setelah waktu sekarang')
  })

  it('menampilkan status dan jadwal dengan label WITA tanpa membingungkan UTC', () => {
    expect(tournamentScheduleStatusLabel('scheduled')).toBe('Belum dibuka')
    expect(tournamentScheduleStatusLabel('open')).toBe('Lobby terbuka')
    expect(tournamentScheduleStatusLabel('closed')).toBe('Pendaftaran ditutup')
    expect(tournamentScheduleStatusLabel('always')).toBe('Tanpa jadwal')

    expect(describeTournamentSchedule(schedule())).toContain('Tanpa jadwal')
    const scheduled = describeTournamentSchedule(schedule({
      status: 'scheduled',
      opens_at: '2026-12-21T02:00:00Z',
      starts_at: '2026-12-21T03:00:00Z',
      closes_at: '2026-12-21T05:00:00Z',
    }))
    expect(scheduled).toContain('Lobby belum dibuka')
    expect(scheduled).toContain('10.00 WITA')
    expect(scheduled).toContain('11.00 WITA')
    expect(scheduled).toContain('13.00 WITA')
    const open = describeTournamentSchedule(schedule({
      status: 'open',
      starts_at: '2026-12-21T03:00:00Z',
      closes_at: '2026-12-21T05:00:00Z',
    }))
    expect(open).toContain('Lobby terbuka')
    expect(open).toContain('ditutup')
    expect(describeTournamentSchedule(schedule({
      status: 'closed',
      closes_at: '2026-12-21T05:00:00Z',
    }))).toContain('Peserta yang sudah sah tetap dapat melanjutkan')
  })

  it('memberi pesan gate masuk untuk status terjadwal dan ditutup saja', () => {
    expect(scheduleJoinBlocker(null)).toBeNull()
    expect(scheduleJoinBlocker(schedule({ status: 'open' }))).toBeNull()
    expect(scheduleJoinBlocker(schedule({ status: 'always' }))).toBeNull()
    expect(scheduleJoinBlocker(schedule({
      status: 'scheduled',
      opens_at: '2026-12-21T02:00:00Z',
    }))).toBe('Lobby belum dibuka · dibuka 21 Des 2026, 10.00 WITA.')
    expect(scheduleJoinBlocker(schedule({
      status: 'closed',
      closes_at: '2026-12-21T05:00:00Z',
    }))).toBe('Pendaftaran peserta baru sudah ditutup 21 Des 2026, 13.00 WITA.')
  })
})
