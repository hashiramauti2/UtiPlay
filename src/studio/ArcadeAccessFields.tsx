import { localTimeZoneLabel } from '../games/arcade/access-schedule'

const PRESET_LIMITS = new Set([1, 2, 3, 5])

type Props = {
  attemptLimit: number | null
  opensAtLocal: string
  closesAtLocal: string
  onAttemptLimit: (value: number | null) => void
  onOpensAtLocal: (value: string) => void
  onClosesAtLocal: (value: string) => void
  idPrefix?: string
}

export function ArcadeAccessFields({
  attemptLimit,
  opensAtLocal,
  closesAtLocal,
  onAttemptLimit,
  onOpensAtLocal,
  onClosesAtLocal,
  idPrefix = 'arcade-access',
}: Props) {
  const selectValue = attemptLimit == null ? 'unlimited' : PRESET_LIMITS.has(attemptLimit) ? String(attemptLimit) : 'custom'
  const invalidWindow =
    opensAtLocal.trim() !== '' &&
    closesAtLocal.trim() !== '' &&
    new Date(closesAtLocal).getTime() <= new Date(opensAtLocal).getTime()

  return (
    <>
      <div className="studio-field-row">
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
      </div>
      <p className="studio-help">
        Berlaku per paket (lintas versi terbit). Klik batal sebelum soal ke-1 tidak memakai kuota; sesi yang dihentikan
        paksa atau kedaluwarsa sesudah soal dibuka tetap terhitung.
      </p>

      <div className="studio-field-row">
        <div className="studio-field">
          <label htmlFor={`${idPrefix}-opens-at`}>Jam mulai buka (opsional)</label>
          <input
            id={`${idPrefix}-opens-at`}
            type="datetime-local"
            value={opensAtLocal}
            onChange={(event) => onOpensAtLocal(event.target.value)}
          />
        </div>
        <div className="studio-field">
          <label htmlFor={`${idPrefix}-closes-at`}>Jam berakhir tutup (opsional)</label>
          <input
            id={`${idPrefix}-closes-at`}
            type="datetime-local"
            value={closesAtLocal}
            onChange={(event) => onClosesAtLocal(event.target.value)}
          />
        </div>
      </div>

      {(opensAtLocal || closesAtLocal) && (
        <div>
          <button
            type="button"
            className="studio-button"
            onClick={() => {
              onOpensAtLocal('')
              onClosesAtLocal('')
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
        Mengikuti zona waktu perangkatmu ({localTimeZoneLabel()}) dan dicek dengan waktu server. Setelah jam berakhir
        lewat, sesi baru ditutup, sedangkan siswa yang sudah berada di dalam sesi tetap bisa menuntaskannya.
      </p>
    </>
  )
}
