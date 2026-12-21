import type { TournamentSchedule, TournamentScheduleInput, TournamentScheduleStatus } from '../../services/tournament-api'

const witaDisplay = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Makassar' })
const witaParts = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Makassar' })

/** UTC disimpan server, ditampilkan sebagai WITA (UTC+8). */
export function formatWita(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : witaDisplay.format(date)
}

export function isoToWitaInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return witaParts.format(date).replace(' ', 'T')
}

/** Input `datetime-local` selalu dibaca sebagai jam dinding WITA, bukan zona perangkat. */
export function witaInputToIso(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return null
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) return null
  const withSeconds = trimmed.length === 16 ? `${trimmed}:00` : trimmed
  const date = new Date(`${withSeconds}+08:00`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function validateScheduleWindow(input: TournamentScheduleInput, now = Date.now()): string | null {
  const opens = input.opens_at ? Date.parse(input.opens_at) : null
  const starts = input.starts_at ? Date.parse(input.starts_at) : null
  const closes = input.closes_at ? Date.parse(input.closes_at) : null
  if ([opens, starts, closes].some(value => value !== null && Number.isNaN(value))) return 'Format waktu jadwal tidak dikenali.'
  if (opens !== null && starts !== null && opens >= starts) return 'Jadwal buka harus sebelum jadwal mulai.'
  if (starts !== null && closes !== null && starts >= closes) return 'Jadwal mulai harus sebelum jadwal tutup.'
  if (opens !== null && closes !== null && opens >= closes) return 'Jadwal buka harus sebelum jadwal tutup.'
  if (closes !== null && closes <= now) return 'Jadwal tutup harus setelah waktu sekarang.'
  return null
}

export function validateScheduleFields(
  fields: { opens_at?: string | null; starts_at?: string | null; closes_at?: string | null },
  now = Date.now(),
): string | null {
  return validateScheduleWindow({ opens_at: fields.opens_at ?? null, starts_at: fields.starts_at ?? null, closes_at: fields.closes_at ?? null }, now)
}

export function tournamentScheduleStatusLabel(status: TournamentScheduleStatus | undefined): string {
  if (status === 'scheduled') return 'Belum dibuka'
  if (status === 'closed') return 'Pendaftaran ditutup'
  if (status === 'open') return 'Lobby terbuka'
  return 'Tanpa jadwal'
}

export function describeTournamentSchedule(schedule: TournamentSchedule | null | undefined): string {
  if (!schedule || schedule.status === 'always') return 'Tanpa jadwal · lobby dibuka dan dimulai panitia.'
  const opens = formatWita(schedule.opens_at)
  const starts = formatWita(schedule.starts_at)
  const closes = formatWita(schedule.closes_at)
  if (schedule.status === 'scheduled') {
    return `Lobby belum dibuka. Dibuka ${opens || 'sesuai jadwal'} WITA${starts ? `, mulai ${starts} WITA` : ''}${closes ? `, pendaftaran baru ditutup ${closes} WITA` : ''}.`
  }
  if (schedule.status === 'closed') {
    return `Pendaftaran peserta baru ditutup${closes ? ` ${closes} WITA` : ''}. Peserta yang sudah sah tetap dapat melanjutkan.`
  }
  return `Lobby terbuka${starts ? ` · mulai ${starts} WITA` : ''}${closes ? ` · pendaftaran baru ditutup ${closes} WITA` : ''}.`
}

/** Pesan gate untuk halaman masuk; server tetap memeriksa ulang setiap permintaan. */
export function scheduleJoinBlocker(schedule: TournamentSchedule | null | undefined): string | null {
  if (!schedule) return null
  if (schedule.status === 'scheduled') {
    const opens = formatWita(schedule.opens_at)
    return `Lobby belum dibuka${opens ? ` · dibuka ${opens} WITA` : ''}.`
  }
  if (schedule.status === 'closed') {
    const closes = formatWita(schedule.closes_at)
    return `Pendaftaran peserta baru sudah ditutup${closes ? ` ${closes} WITA` : ''}.`
  }
  return null
}
