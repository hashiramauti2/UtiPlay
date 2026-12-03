import { useRef, useState, type PointerEvent } from 'react'
import { Icon } from '../ui/Icon'
import {
  buildCalendarMonthGrid,
  CALENDAR_WEEKDAYS_ID,
  composeLocalDateTime,
  formatMonthTitle,
  formatScheduleTriggerLabel,
  padTwo,
  parseIsoDate,
  parseLocalDateTimeParts,
  shiftLocalDate,
  todayLocalDate,
} from './schedule-datetime'
import './schedule-datetime-picker.css'

const DIAL_SIZE = 228
const DIAL_CENTER = DIAL_SIZE / 2
const OUTER_RADIUS = 90
const INNER_RADIUS = 56
const OUTER_HOURS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const INNER_HOURS = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]
const MINUTE_TICKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
const QUICK_TIMES = [
  { label: '07:00', hour: 7, minute: 0 },
  { label: '08:00', hour: 8, minute: 0 },
  { label: '10:00', hour: 10, minute: 0 },
  { label: '12:00', hour: 12, minute: 0 },
  { label: '15:00', hour: 15, minute: 0 },
  { label: '23:59', hour: 23, minute: 59 },
] as const

type TriggerProps = {
  id: string
  label: string
  value: string
  active: boolean
  placeholder?: string
  onToggle: () => void
  onClear: () => void
}

export function ScheduleDateTimeTrigger({
  id,
  label,
  value,
  active,
  placeholder = 'Pilih tanggal & jam…',
  onToggle,
  onClear,
}: TriggerProps) {
  const formatted = formatScheduleTriggerLabel(value)

  return (
    <div className={`sdt-trigger-wrap ${active ? 'is-open' : ''}`}>
      <button
        id={id}
        type="button"
        className={`sdt-trigger ${formatted ? 'has-value' : ''}`}
        aria-label={`${label}: ${formatted || placeholder}`}
        aria-expanded={active}
        aria-haspopup="dialog"
        onClick={onToggle}
      >
        <Icon name="calendar" className="sdt-trigger-icon" />
        <span className="sdt-trigger-text">{formatted || placeholder}</span>
        <Icon name="chevronDown" className={`sdt-trigger-chevron ${active ? 'is-flipped' : ''}`} />
      </button>
      {formatted && (
        <button
          type="button"
          className="sdt-clear"
          aria-label={`Kosongkan ${label}`}
          title={`Kosongkan ${label}`}
          onClick={onClear}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  )
}

type PanelProps = {
  title: string
  value: string
  defaultHour: number
  defaultMinute: number
  referenceDate?: string
  boundaryDate?: string
  boundaryLabel?: string
  timeZoneLabel: string
  onChange: (nextValue: string) => void
  onClose: () => void
  switchAction?: { label: string; onClick: () => void }
}

function initialCalendarMonth(value: string, referenceDate?: string): { year: number; month: number } {
  const current = parseLocalDateTimeParts(value)
  const dateIso = current?.date ?? referenceDate ?? todayLocalDate()
  const parsed = parseIsoDate(dateIso)
  if (parsed) return { year: parsed.year, month: parsed.month }
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() }
}

function dialCoordinates(stepIndex: number, totalSteps: number, radius: number) {
  const angle = (stepIndex / totalSteps) * Math.PI * 2
  return {
    x: DIAL_CENTER + radius * Math.sin(angle),
    y: DIAL_CENTER - radius * Math.cos(angle),
  }
}

export function ScheduleDateTimePanel({
  title,
  value,
  defaultHour,
  defaultMinute,
  referenceDate,
  boundaryDate,
  boundaryLabel,
  timeZoneLabel,
  onChange,
  onClose,
  switchAction,
}: PanelProps) {
  const parsedValue = parseLocalDateTimeParts(value)
  const [viewMonth, setViewMonth] = useState(() => initialCalendarMonth(value, referenceDate))
  const [clockMode, setClockMode] = useState<'hour' | 'minute'>('hour')
  const dialRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  const selectedDate = parsedValue?.date ?? ''
  const activeHour = parsedValue?.hour ?? defaultHour
  const activeMinute = parsedValue?.minute ?? defaultMinute
  const fallbackDate = selectedDate || referenceDate || todayLocalDate()

  const cells = buildCalendarMonthGrid(viewMonth.year, viewMonth.month)
  const formattedPreview = formatScheduleTriggerLabel(value)

  const moveMonth = (delta: number) => {
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const pickDate = (isoDate: string) => {
    const parsed = parseIsoDate(isoDate)
    if (parsed) {
      setViewMonth({ year: parsed.year, month: parsed.month })
    }
    onChange(composeLocalDateTime(isoDate, activeHour, activeMinute))
  }

  const pickTime = (hour: number, minute: number) => {
    const safeHour = ((hour % 24) + 24) % 24
    const safeMinute = ((minute % 60) + 60) % 60
    onChange(composeLocalDateTime(fallbackDate, safeHour, safeMinute))
  }

  const stepMinute = (delta: number) => {
    const nextMinute = (activeMinute + delta + 60) % 60
    pickTime(activeHour, nextMinute)
  }

  const applyPointerToDial = (clientX: number, clientY: number) => {
    const dial = dialRef.current
    if (!dial) return
    const rect = dial.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const dx = clientX - cx
    const dy = clientY - cy
    let angle = Math.atan2(dx, -dy)
    if (angle < 0) angle += Math.PI * 2

    if (clockMode === 'minute') {
      const minute = Math.round((angle / (Math.PI * 2)) * 60) % 60
      pickTime(activeHour, minute)
      return
    }

    const distance = Math.hypot(dx, dy)
    const sector = Math.round((angle / (Math.PI * 2)) * 12) % 12
    const isInner = distance < rect.width * 0.31
    const hour = isInner ? sector + 12 : sector
    pickTime(hour, activeMinute)
  }

  const handleDialPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    draggingRef.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    applyPointerToDial(event.clientX, event.clientY)
  }

  const handleDialPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    applyPointerToDial(event.clientX, event.clientY)
  }

  const handleDialPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (clockMode === 'hour') {
      setClockMode('minute')
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handTarget =
    clockMode === 'hour'
      ? dialCoordinates(activeHour % 12, 12, activeHour >= 12 ? INNER_RADIUS : OUTER_RADIUS)
      : dialCoordinates(activeMinute, 60, OUTER_RADIUS)

  return (
    <div
      className="sdt-panel"
      role="dialog"
      aria-label={`Pemilih tanggal dan jam untuk ${title}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="sdt-panel-head">
        <div>
          <span className="sdt-panel-kicker">Atur {title}</span>
          <strong className="sdt-panel-preview">
            {formattedPreview ? `${formattedPreview} (${timeZoneLabel})` : 'Belum dipilih — klik tanggal atau jam'}
          </strong>
        </div>
        <div className="sdt-panel-actions">
          <button type="button" className="studio-button sdt-mini-btn" onClick={() => pickDate(todayLocalDate())}>
            Hari ini
          </button>
          <button
            type="button"
            className="studio-button sdt-mini-btn"
            onClick={() => pickDate(shiftLocalDate(todayLocalDate(), 1))}
          >
            Besok
          </button>
          {value && (
            <button type="button" className="studio-button sdt-mini-btn" onClick={() => onChange('')}>
              Kosongkan
            </button>
          )}
          <button type="button" className="studio-button studio-button-primary sdt-mini-btn" onClick={onClose}>
            <Icon name="check" />
            Selesai
          </button>
        </div>
      </div>

      <div className="sdt-body">
        <div className="sdt-calendar">
          <div className="sdt-cal-nav">
            <button
              type="button"
              className="sdt-icon-btn"
              aria-label="Bulan sebelumnya"
              onClick={() => moveMonth(-1)}
            >
              <Icon name="chevronLeft" />
            </button>
            <span className="sdt-cal-title">{formatMonthTitle(viewMonth.year, viewMonth.month)}</span>
            <button
              type="button"
              className="sdt-icon-btn"
              aria-label="Bulan berikutnya"
              onClick={() => moveMonth(1)}
            >
              <Icon name="chevronRight" />
            </button>
          </div>

          <div className="sdt-weekdays" aria-hidden="true">
            {CALENDAR_WEEKDAYS_ID.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="sdt-day-grid" role="grid" aria-label={formatMonthTitle(viewMonth.year, viewMonth.month)}>
            {cells.map((cell) => {
              const isSelected = cell.isoDate === selectedDate
              const isBoundary = !!boundaryDate && cell.isoDate === boundaryDate && !isSelected
              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  className={[
                    'sdt-day',
                    !cell.inCurrentMonth ? 'is-outside' : '',
                    cell.isToday ? 'is-today' : '',
                    isSelected ? 'is-selected' : '',
                    isBoundary ? 'is-boundary' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-label={`${cell.day} ${formatMonthTitle(
                    Number(cell.isoDate.slice(0, 4)),
                    Number(cell.isoDate.slice(5, 7)) - 1,
                  )}${isBoundary && boundaryLabel ? ` (${boundaryLabel})` : ''}`}
                  aria-pressed={isSelected}
                  title={isBoundary && boundaryLabel ? boundaryLabel : undefined}
                  onClick={() => pickDate(cell.isoDate)}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>
        </div>

        <div className="sdt-clock">
          <div className="sdt-clock-head">
            <div className="sdt-digital-group" role="group" aria-label="Pilih mode jam atau menit">
              <Icon name="clock" className="sdt-clock-icon" />
              <button
                type="button"
                className={`sdt-digital-part ${clockMode === 'hour' ? 'is-active' : ''}`}
                aria-label={`Ubah jam (${padTwo(activeHour)})`}
                aria-pressed={clockMode === 'hour'}
                onClick={() => setClockMode('hour')}
              >
                {padTwo(activeHour)}
              </button>
              <span className="sdt-digital-sep" aria-hidden="true">:</span>
              <button
                type="button"
                className={`sdt-digital-part ${clockMode === 'minute' ? 'is-active' : ''}`}
                aria-label={`Ubah menit (${padTwo(activeMinute)})`}
                aria-pressed={clockMode === 'minute'}
                onClick={() => setClockMode('minute')}
              >
                {padTwo(activeMinute)}
              </button>
            </div>
            <div className="sdt-step-group">
              <button
                type="button"
                className="sdt-step-btn"
                aria-label="Kurangi 1 menit"
                title="Kurangi 1 menit"
                onClick={() => stepMinute(-1)}
              >
                −1m
              </button>
              <button
                type="button"
                className="sdt-step-btn"
                aria-label="Tambah 1 menit"
                title="Tambah 1 menit"
                onClick={() => stepMinute(1)}
              >
                +1m
              </button>
            </div>
          </div>

          <div
            ref={dialRef}
            className="sdt-dial"
            style={{ width: DIAL_SIZE, height: DIAL_SIZE }}
            onPointerDown={handleDialPointerDown}
            onPointerMove={handleDialPointerMove}
            onPointerUp={handleDialPointerUp}
          >
            <svg className="sdt-dial-svg" viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`} aria-hidden="true">
              <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={DIAL_CENTER - 2} className="sdt-dial-bg" />
              {clockMode === 'hour' && (
                <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={INNER_RADIUS} className="sdt-dial-inner-ring" />
              )}
              <line
                x1={DIAL_CENTER}
                y1={DIAL_CENTER}
                x2={handTarget.x}
                y2={handTarget.y}
                className="sdt-dial-hand"
              />
              <circle cx={DIAL_CENTER} cy={DIAL_CENTER} r={4.5} className="sdt-dial-center" />
              <circle cx={handTarget.x} cy={handTarget.y} r={16} className="sdt-dial-tip" />
            </svg>

            {clockMode === 'hour' && (
              <>
                {OUTER_HOURS.map((hour, index) => {
                  const pos = dialCoordinates(index, 12, OUTER_RADIUS)
                  return (
                    <button
                      key={hour}
                      type="button"
                      className={`sdt-dial-num ${activeHour === hour ? 'is-selected' : ''}`}
                      style={{ left: pos.x, top: pos.y }}
                      aria-label={`Jam ${padTwo(hour)}`}
                      aria-pressed={activeHour === hour}
                      onClick={() => {
                        pickTime(hour, activeMinute)
                        setClockMode('minute')
                      }}
                    >
                      {padTwo(hour)}
                    </button>
                  )
                })}
                {INNER_HOURS.map((hour, index) => {
                  const pos = dialCoordinates(index, 12, INNER_RADIUS)
                  return (
                    <button
                      key={hour}
                      type="button"
                      className={`sdt-dial-num is-inner ${activeHour === hour ? 'is-selected' : ''}`}
                      style={{ left: pos.x, top: pos.y }}
                      aria-label={`Jam ${padTwo(hour)}`}
                      aria-pressed={activeHour === hour}
                      onClick={() => {
                        pickTime(hour, activeMinute)
                        setClockMode('minute')
                      }}
                    >
                      {padTwo(hour)}
                    </button>
                  )
                })}
              </>
            )}

            {clockMode === 'minute' &&
              MINUTE_TICKS.map((minute, index) => {
                const pos = dialCoordinates(index, 12, OUTER_RADIUS)
                return (
                  <button
                    key={minute}
                    type="button"
                    className={`sdt-dial-num ${activeMinute === minute ? 'is-selected' : ''}`}
                    style={{ left: pos.x, top: pos.y }}
                    aria-label={`Menit ${padTwo(minute)}`}
                    aria-pressed={activeMinute === minute}
                    onClick={() => pickTime(activeHour, minute)}
                  >
                    {padTwo(minute)}
                  </button>
                )
              })}
          </div>

          <div className="sdt-quick-times" aria-label="Pilihan jam cepat">
            {QUICK_TIMES.map((preset) => {
              const selected = activeHour === preset.hour && activeMinute === preset.minute && !!selectedDate
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`sdt-quick-chip ${selected ? 'is-selected' : ''}`}
                  onClick={() => pickTime(preset.hour, preset.minute)}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {switchAction && (
        <div className="sdt-panel-foot">
          <button type="button" className="studio-button sdt-mini-btn" onClick={switchAction.onClick}>
            {switchAction.label}
            <Icon name="arrowRight" />
          </button>
        </div>
      )}
    </div>
  )
}
