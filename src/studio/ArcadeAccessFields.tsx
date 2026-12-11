import { useState } from 'react'
import { localTimeZoneLabel } from '../games/arcade/access-schedule'
import type { ArcadeFlow } from '../games/arcade/content'
import { ARCADE_VISIBILITY_LABELS, type ArcadeVisibility } from '../services/arcade-api'
import { parseLocalDateTimeParts } from './schedule-datetime'
import { ScheduleDateTimePanel, ScheduleDateTimeTrigger } from './ScheduleDateTimePicker'

const PRESET_LIMITS = new Set([1, 2, 3, 5])

export function ArcadeVisibilityField({ id, mode, value, onChange, disabled }: {
  id: string
  mode: ArcadeFlow['mode']
  value: ArcadeVisibility
  onChange: (visibility: ArcadeVisibility) => void
  disabled?: boolean
}) {
  const supportsStudentAccess = mode === 'learn' || mode === 'sprint'
  const noteId = `${id}-note`
  let note = 'Akses berlaku setelah disimpan ke akun, termasuk untuk versi yang sudah terbit.'
  if (mode === 'assessment') {
    note = 'Paket Asesmen hanya dapat dibuka peserta dari kelas terpilih.'
  } else if (value === 'school_students') {
    note = supportsStudentAccess
      ? 'Cover dan leaderboard bisa dilihat semua orang setelah disimpan. Hanya siswa yang masuk lewat NISN bisa bermain.'
      : 'Pilih akses lain untuk mode ini sebelum menyimpan. Akses khusus siswa tersedia di Belajar dan Sprint.'
  } else if (value === 'private') {
    note = 'Paket hanya dapat dibuka pemiliknya setelah disimpan.'
  }

  return <div className="studio-field">
    <label htmlFor={id}>Akses tantangan</label>
    {mode === 'assessment'
      ? <input id={id} value="Khusus kelas peserta Asesmen" readOnly aria-describedby={noteId} />
      : <select id={id} value={value} disabled={disabled} aria-describedby={noteId} onChange={event => onChange(event.target.value as ArcadeVisibility)}>
        <option value="unlisted">{ARCADE_VISIBILITY_LABELS.unlisted}</option>
        <option value="public">{ARCADE_VISIBILITY_LABELS.public}</option>
        {(supportsStudentAccess || value === 'school_students') && <option value="school_students" disabled={!supportsStudentAccess}>{ARCADE_VISIBILITY_LABELS.school_students}</option>}
        <option value="private">{ARCADE_VISIBILITY_LABELS.private}</option>
      </select>}
    <p id={noteId} className="studio-help">{note}</p>
  </div>
}

type Props = {
  attemptLimit: number | null
  opensAtLocal: string
  closesAtLocal: string
  onAttemptLimit: (value: number | null) => void
  onOpensAtLocal: (value: string) => void
  onClosesAtLocal: (value: string) => void
  idPrefix?: string
  fixedAttemptLimit?: number
}

export function ArcadeAccessFields({
  attemptLimit,
  opensAtLocal,
  closesAtLocal,
  onAttemptLimit,
  onOpensAtLocal,
  onClosesAtLocal,
  idPrefix = 'arcade-access',
  fixedAttemptLimit,
}: Props) {
  const [activeField, setActiveField] = useState<'opens' | 'closes' | null>(null)
  const selectValue = attemptLimit == null ? 'unlimited' : PRESET_LIMITS.has(attemptLimit) ? String(attemptLimit) : 'custom'
  const invalidWindow =
    opensAtLocal.trim() !== '' &&
    closesAtLocal.trim() !== '' &&
    new Date(closesAtLocal).getTime() <= new Date(opensAtLocal).getTime()
  const timeZoneLabel = localTimeZoneLabel()
  const opensDate = parseLocalDateTimeParts(opensAtLocal)?.date
  const closesDate = parseLocalDateTimeParts(closesAtLocal)?.date

  return (
    <>
      {fixedAttemptLimit !== undefined ? <p className="studio-help">Maksimal {fixedAttemptLimit} percobaan per siswa.</p> : <div className="studio-field-row">
        <div className="studio-field">
          <label htmlFor={`${idPrefix}-limit-mode`}>Batas percobaan per akun</label>
          <select
            id={`${idPrefix}-limit-mode`}
            value={selectValue}
            onChange={(event) => {
              const value = event.target.value
              if (value === 'unlimited') onAttemptLimit(null)
              else if (value === 'custom') onAttemptLimit(attemptLimit && attemptLimit >= 1 ? attemptLimit : 4)
              else onAttemptLimit(Number(value))
            }}
          >
            <option value="unlimited">Tidak dibatasi</option>
            <option value="1">1 kali</option>
            <option value="2">2 kali</option>
            <option value="3">3 kali</option>
            <option value="5">5 kali</option>
            <option value="custom">Atur angka lain (1–20)</option>
          </select>
        </div>
        {attemptLimit != null && (
          <div className="studio-field">
            <label htmlFor={`${idPrefix}-limit-value`}>Jumlah maksimal (1–20)</label>
            <input
              id={`${idPrefix}-limit-value`}
              type="number"
              min={1}
              max={20}
              required
              value={Number.isNaN(attemptLimit) ? '' : attemptLimit}
              onChange={(event) => {
                const raw = event.target.valueAsNumber
                if (Number.isNaN(raw)) return
                onAttemptLimit(Math.max(1, Math.min(20, Math.trunc(raw))))
              }}
            />
          </div>
        )}
      </div>}
      <p className="studio-help">
        Berlaku per paket (lintas versi terbit). Klik batal sebelum soal ke-1 tidak memakai kuota; sesi yang dihentikan
        paksa atau kedaluwarsa sesudah soal dibuka tetap terhitung.
      </p>

      <div className="studio-field-row">
        <div className="studio-field">
          <label htmlFor={`${idPrefix}-opens-at`}>Jam mulai buka (opsional)</label>
          <ScheduleDateTimeTrigger
            id={`${idPrefix}-opens-at`}
            label="Jam mulai buka"
            value={opensAtLocal}
            active={activeField === 'opens'}
            onToggle={() => setActiveField((current) => (current === 'opens' ? null : 'opens'))}
            onClear={() => onOpensAtLocal('')}
          />
        </div>
        <div className="studio-field">
          <label htmlFor={`${idPrefix}-closes-at`}>Jam berakhir tutup (opsional)</label>
          <ScheduleDateTimeTrigger
            id={`${idPrefix}-closes-at`}
            label="Jam berakhir tutup"
            value={closesAtLocal}
            active={activeField === 'closes'}
            onToggle={() => setActiveField((current) => (current === 'closes' ? null : 'closes'))}
            onClear={() => onClosesAtLocal('')}
          />
        </div>
      </div>

      {activeField === 'opens' && (
        <ScheduleDateTimePanel
          key="opens"
          title="Jam mulai buka"
          value={opensAtLocal}
          defaultHour={7}
          defaultMinute={0}
          referenceDate={closesDate}
          boundaryDate={closesDate}
          boundaryLabel="Tanggal tutup"
          timeZoneLabel={timeZoneLabel}
          onChange={onOpensAtLocal}
          onClose={() => setActiveField(null)}
          switchAction={{
            label: 'Atur jam berakhir tutup',
            onClick: () => setActiveField('closes'),
          }}
        />
      )}

      {activeField === 'closes' && (
        <ScheduleDateTimePanel
          key="closes"
          title="Jam berakhir tutup"
          value={closesAtLocal}
          defaultHour={23}
          defaultMinute={59}
          referenceDate={opensDate}
          boundaryDate={opensDate}
          boundaryLabel="Tanggal mulai buka"
          timeZoneLabel={timeZoneLabel}
          onChange={onClosesAtLocal}
          onClose={() => setActiveField(null)}
          switchAction={{
            label: 'Atur jam mulai buka',
            onClick: () => setActiveField('opens'),
          }}
        />
      )}

      {(opensAtLocal || closesAtLocal) && (
        <div>
          <button
            type="button"
            className="studio-button"
            onClick={() => {
              onOpensAtLocal('')
              onClosesAtLocal('')
              setActiveField(null)
            }}
          >
            Kosongkan jadwal
          </button>
        </div>
      )}

      {invalidWindow && (
        <p className="studio-error" role="alert">
          Jam berakhir harus lebih lambat daripada jam mulai.
        </p>
      )}

      <p className="studio-help">
        Mengikuti zona waktu perangkatmu ({timeZoneLabel}) dan dicek dengan waktu server. Setelah jam berakhir
        lewat, sesi baru ditutup, sedangkan siswa yang sudah berada di dalam sesi tetap bisa menuntaskannya.
      </p>
    </>
  )
}
