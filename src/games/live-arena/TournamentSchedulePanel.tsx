import { useEffect, useId, useState } from 'react'
import type { TournamentSchedule, TournamentScheduleInput } from '../../services/tournament-api'
import {
  describeTournamentSchedule,
  formatWita,
  isoToWitaInput,
  tournamentScheduleStatusLabel,
  validateScheduleFields,
  witaInputToIso,
} from './tournament-schedule'

type Props = {
  schedule?: TournamentSchedule | null
  canEdit?: boolean
  busy: boolean
  onSave: (input: TournamentScheduleInput) => Promise<boolean | undefined | unknown>
}

/** Status jadwal selalu terbaca; form ubah hanya muncul sebelum permainan dimulai. */
export function TournamentSchedulePanel({ schedule, canEdit = false, busy, onSave }: Props) {
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [opensAt, setOpensAt] = useState(() => isoToWitaInput(schedule?.opens_at))
  const [startsAt, setStartsAt] = useState(() => isoToWitaInput(schedule?.starts_at))
  const [closesAt, setClosesAt] = useState(() => isoToWitaInput(schedule?.closes_at))
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (editing) return
    setOpensAt(isoToWitaInput(schedule?.opens_at))
    setStartsAt(isoToWitaInput(schedule?.starts_at))
    setClosesAt(isoToWitaInput(schedule?.closes_at))
    setProblem('')
  }, [editing, schedule?.opens_at, schedule?.starts_at, schedule?.closes_at])

  const save = async () => {
    if (busy) return
    const opens = opensAt.trim() ? witaInputToIso(opensAt) : null
    const starts = startsAt.trim() ? witaInputToIso(startsAt) : null
    const closes = closesAt.trim() ? witaInputToIso(closesAt) : null
    if ((opensAt.trim() && !opens) || (startsAt.trim() && !starts) || (closesAt.trim() && !closes)) {
      setProblem('Format waktu jadwal tidak dikenali.')
      return
    }
    const validation = validateScheduleFields({ opens_at: opens, starts_at: starts, closes_at: closes })
    if (validation) {
      setProblem(validation)
      return
    }
    setProblem('')
    const saved = await onSave({ opens_at: opens, starts_at: starts, closes_at: closes })
    if (saved) setEditing(false)
  }

  return (
    <div className="tor-schedule">
      <div className="tor-schedule-head">
        <span className={'tor-schedule-badge is-' + (schedule?.status ?? 'always')}>{tournamentScheduleStatusLabel(schedule?.status)}</span>
        <p role="status">{describeTournamentSchedule(schedule)}</p>
      </div>
      {schedule && (schedule.opens_at || schedule.starts_at || schedule.closes_at) && (
        <dl className="tor-schedule-times">
          {schedule.opens_at && <div><dt>Buka</dt><dd>{formatWita(schedule.opens_at)} WITA</dd></div>}
          {schedule.starts_at && <div><dt>Mulai</dt><dd>{formatWita(schedule.starts_at)} WITA</dd></div>}
          {schedule.closes_at && <div><dt>Tutup pendaftaran baru</dt><dd>{formatWita(schedule.closes_at)} WITA</dd></div>}
        </dl>
      )}
      {canEdit && (
        <div className="tor-schedule-edit">
          <button type="button" className="ui-button" aria-expanded={editing} disabled={busy} onClick={() => { setEditing(value => !value); setProblem('') }}>
            {editing ? 'Batal ubah jadwal' : schedule?.opens_at || schedule?.starts_at || schedule?.closes_at ? 'Ubah jadwal' : 'Atur jadwal'}
          </button>
          {editing && (
            <div className="tor-schedule-form">
              <p><small>Waktu ditampilkan dan diisi dalam WITA (UTC+8); server menyimpan UTC. Kosongkan kolom untuk menghapus batas. Jadwal hanya dapat diubah sebelum permainan dimulai.</small></p>
              <div className="tor-grid">
                <div>
                  <label htmlFor={id + '-opens'}>Lobby dibuka (WITA)</label>
                  <input id={id + '-opens'} type="datetime-local" value={opensAt} onChange={event => setOpensAt(event.target.value)} disabled={busy} />
                </div>
                <div>
                  <label htmlFor={id + '-starts'}>Mulai lomba (WITA)</label>
                  <input id={id + '-starts'} type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} disabled={busy} />
                </div>
                <div>
                  <label htmlFor={id + '-closes'}>Pendaftaran baru ditutup (WITA)</label>
                  <input id={id + '-closes'} type="datetime-local" value={closesAt} onChange={event => setClosesAt(event.target.value)} disabled={busy} />
                </div>
              </div>
              {problem && <p className="tor-schedule-problem" role="alert">{problem}</p>}
              <div className="am-actions">
                <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => { void save() }}>{busy ? 'Menyimpan…' : 'Simpan jadwal'}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
