import type { ArcadeCatalogPack, ArcadePlayerAccess, ArcadeScheduleStatus } from '../../services/arcade-api'

const scheduleFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function fridayPrizeHours(date: string): string {
  const midnight = new Date(date + 'T00:00:00+08:00')
  if (Number.isNaN(midnight.getTime())) return 'Tanggal Jumat perlu diperiksa.'
  const day = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Makassar' })
    .format(midnight)
  return `${day} · 13.00–22.00 WITA`
}

export function nextFridayPrizeDate(): string {
  const todayWita = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Makassar' }).format(new Date())
  const friday = new Date(todayWita + 'T00:00:00Z')
  friday.setUTCDate(friday.getUTCDate() + (5 - friday.getUTCDay() + 7) % 7)
  if (Date.now() >= Date.parse(friday.toISOString().slice(0, 10) + 'T22:00:00+08:00')) friday.setUTCDate(friday.getUTCDate() + 7)
  return friday.toISOString().slice(0, 10)
}

export function localTimeZoneLabel(): string {
  try {
    const parts = new Intl.DateTimeFormat('id-ID', { timeZoneName: 'short' }).formatToParts(new Date())
    return parts.find((part) => part.type === 'timeZoneName')?.value ?? 'waktu lokal'
  } catch {
    return 'waktu lokal'
  }
}

export function formatScheduleDate(iso: string | null | undefined, compact = false): string {
  if (!iso) return ''
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  return compact ? shortDateFormatter.format(parsed) : scheduleFormatter.format(parsed)
}

export function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function fromLocalDateTimeInput(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function describePackSchedule(input: {
  opens_at?: string | null
  closes_at?: string | null
  schedule_status?: ArcadeScheduleStatus
  extended_until?: string | null
}): string {
  const status = input.schedule_status ?? 'always'
  if (status === 'always') return 'Selalu terbuka'
  if (status === 'scheduled') {
    const open = formatScheduleDate(input.opens_at, true)
    return open ? `Dibuka ${open}` : 'Terjadwal'
  }
  if (status === 'closed') {
    const close = formatScheduleDate(input.extended_until ?? input.closes_at, true)
    return close ? `Ditutup ${close}` : 'Waktu pengerjaan ditutup'
  }
  const effectiveClose = input.extended_until ?? input.closes_at
  const close = formatScheduleDate(effectiveClose, true)
  if (input.extended_until) return close ? `Susulan s/d ${close}` : 'Akses susulan aktif'
  return close ? `Buka s/d ${close}` : 'Sedang dibuka'
}

export function describeAccessQuota(access: Pick<ArcadePlayerAccess, 'max_attempts' | 'extra_attempts' | 'remaining_attempts'>): string {
  if (access.max_attempts == null) return 'Tanpa batas percobaan'
  const extra = access.extra_attempts > 0 ? ` (+${access.extra_attempts} ekstra guru)` : ''
  const remaining = access.remaining_attempts ?? 0
  return `Sisa ${remaining} dari ${access.max_attempts}× kesempatan${extra}`
}

export function packIsLocked(pack: ArcadeCatalogPack): boolean {
  const access = pack.my_access
  return !!(access?.is_locked ?? pack.is_locked) ||
    access?.student_blocked_reason === 'pack_locked' || access?.blocked_reason === 'pack_locked'
}

export function openingDate(pack: ArcadeCatalogPack): string | null {
  return (pack.my_access?.schedule_status ?? pack.schedule_status) === 'scheduled'
    ? pack.my_access?.opens_at ?? pack.opens_at ?? null
    : null
}

export function blockedPackLabel(pack: ArcadeCatalogPack): string {
  const access = pack.my_access
  if (access?.is_owner_preview) return ''
  if (packIsLocked(pack)) return 'Terkunci'
  const scheduleStatus = access?.schedule_status ?? pack.schedule_status
  if (scheduleStatus === 'scheduled') return 'Belum dibuka'
  if (scheduleStatus === 'closed') return 'Waktu pengerjaan ditutup'
  return access?.blocked_reason === 'attempt_limit_reached'
    ? `Kesempatan habis (${access.used_attempts}/${access.max_attempts}×)`
    : ''
}
