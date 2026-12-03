export type CalendarDayCell = {
  isoDate: string
  day: number
  inCurrentMonth: boolean
  isToday: boolean
}

export type LocalDateTimeParts = {
  date: string
  hour: number
  minute: number
}

const WEEKDAY_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]
const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export const CALENDAR_WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const

export function padTwo(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${padTwo(date.getMonth() + 1)}-${padTwo(date.getDate())}`
}

export function todayLocalDate(now: Date = new Date()): string {
  return formatLocalIsoDate(now)
}

export function shiftLocalDate(isoDate: string, days: number): string {
  const parsed = parseIsoDate(isoDate)
  if (!parsed) return todayLocalDate()
  const shifted = new Date(parsed.year, parsed.month, parsed.day + days)
  return formatLocalIsoDate(shifted)
}

export function parseIsoDate(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const probe = new Date(year, month, day)
  if (probe.getFullYear() !== year || probe.getMonth() !== month || probe.getDate() !== day) {
    return null
  }
  return { year, month, day }
}

export function parseLocalDateTimeParts(value: string): LocalDateTimeParts | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value.trim())
  if (!match) return null
  const datePart = parseIsoDate(match[1])
  const hour = Number(match[2])
  const minute = Number(match[3])
  if (!datePart || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return { date: match[1], hour, minute }
}

export function composeLocalDateTime(date: string, hour: number, minute: number): string {
  const safeHour = Math.max(0, Math.min(23, Math.trunc(hour)))
  const safeMinute = Math.max(0, Math.min(59, Math.trunc(minute)))
  return `${date}T${padTwo(safeHour)}:${padTwo(safeMinute)}`
}

export function formatMonthTitle(year: number, month: number): string {
  const safeMonth = ((month % 12) + 12) % 12
  return `${MONTH_NAMES_ID[safeMonth]} ${year}`
}

export function buildCalendarMonthGrid(
  year: number,
  month: number,
  now: Date = new Date(),
): CalendarDayCell[] {
  const firstDay = new Date(year, month, 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const todayIso = formatLocalIsoDate(now)
  const cells: CalendarDayCell[] = []

  for (let index = 0; index < 42; index++) {
    const cellDate = new Date(year, month, 1 - mondayOffset + index)
    cells.push({
      isoDate: formatLocalIsoDate(cellDate),
      day: cellDate.getDate(),
      inCurrentMonth: cellDate.getFullYear() === year && cellDate.getMonth() === month,
      isToday: formatLocalIsoDate(cellDate) === todayIso,
    })
  }

  return cells
}

export function formatScheduleTriggerLabel(value: string): string {
  const parts = parseLocalDateTimeParts(value)
  if (!parts) return ''
  const parsed = parseIsoDate(parts.date)
  if (!parsed) return ''
  const date = new Date(parsed.year, parsed.month, parsed.day)
  const weekday = WEEKDAY_SHORT_ID[date.getDay()]
  const month = MONTH_SHORT_ID[parsed.month]
  return `${weekday}, ${parsed.day} ${month} ${parsed.year} · ${padTwo(parts.hour)}:${padTwo(parts.minute)}`
}
