import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  fridayPrizeHours,
  fromLocalDateTimeInput,
  toLocalDateTimeInput,
} from '../games/arcade/access-schedule'
import type { ArcadeFlow } from '../games/arcade/content'
import {
  arcadeApi,
  arcadeReportPath,
  type ArcadeCloudPack,
  type ArcadeVisibility,
} from '../services/arcade-api'
import { Icon } from '../ui/Icon'
import { ArcadeAccessFields, ArcadeVisibilityField } from './ArcadeAccessFields'
import './tournament-reports.css'
import './arcade-reports.css'

export type AccessEditablePack = {
  id: string
  title: string
  visibility: ArcadeVisibility
  flow?: ArcadeFlow | null
  mode?: ArcadeFlow['mode']
  draft_mode?: ArcadeFlow['mode']
  revision?: number
  attempt_limit?: number | null
  opens_at?: string | null
  closes_at?: string | null
  friday_prize_date?: string | null
  assessment?: { standalone_remedial?: boolean } | null
  is_locked?: boolean
}

type Props = {
  pack: AccessEditablePack | null
  onClose: () => void
  onSaved: (updated: ArcadeCloudPack) => void
  onDuplicated?: (copy: ArcadeCloudPack) => void
}

export function ArcadePackAccessDialog({ pack, onClose, onSaved, onDuplicated }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (pack && !dialog.open) dialog.showModal()
    else if (!pack && dialog.open) dialog.close()
  }, [pack])

  return (
    <dialog
      ref={dialogRef}
      className="tr-participant-dialog arcade-scrollbar"
      aria-labelledby="arcade-quick-access-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {pack && (
        <AccessDialogForm
          key={`${pack.id}-${pack.revision ?? 0}`}
          pack={pack}
          onClose={onClose}
          onSaved={onSaved}
          onDuplicated={onDuplicated}
        />
      )}
    </dialog>
  )
}

function AccessDialogForm({
  pack,
  onClose,
  onSaved,
  onDuplicated,
}: {
  pack: AccessEditablePack
  onClose: () => void
  onSaved: (updated: ArcadeCloudPack) => void
  onDuplicated?: (copy: ArcadeCloudPack) => void
}) {
  const [visibility, setVisibility] = useState<ArcadeVisibility>(pack.visibility)
  const [attemptLimit, setAttemptLimit] = useState<number | null>(pack.attempt_limit ?? null)
  const [opensAtLocal, setOpensAtLocal] = useState(() => toLocalDateTimeInput(pack.opens_at))
  const [closesAtLocal, setClosesAtLocal] = useState(() => toLocalDateTimeInput(pack.closes_at))
  const [isLocked, setIsLocked] = useState<boolean>(!!pack.is_locked)
  const [unlockNotice, setUnlockNotice] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mode = pack.draft_mode ?? pack.flow?.mode ?? pack.mode ?? 'learn'
  const prizeDate = pack.friday_prize_date

  const hasLimits =
    isLocked ||
    attemptLimit !== null ||
    opensAtLocal.trim() !== '' ||
    closesAtLocal.trim() !== '' ||
    visibility !== 'public'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const opensIso = fromLocalDateTimeInput(opensAtLocal)
    const closesIso = fromLocalDateTimeInput(closesAtLocal)
    if (opensIso && closesIso && new Date(closesIso).getTime() <= new Date(opensIso).getTime()) {
      setError('Jam berakhir harus lebih lambat daripada jam mulai.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await arcadeApi.updateAccess(pack.id, {
        ...(pack.revision ? { revision: pack.revision } : {}),
        ...(!prizeDate && { visibility, attempt_limit: attemptLimit, opens_at: opensIso, closes_at: closesIso }),
        is_locked: isLocked,
      })
      onSaved(updated)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Pengaturan akses belum dapat disimpan.')
    } finally {
      setBusy(false)
    }
  }

  const unlockForPublic = () => {
    setVisibility('public')
    setAttemptLimit(null)
    setOpensAtLocal('')
    setClosesAtLocal('')
    setIsLocked(false)
    setUnlockNotice(true)
    setError('')
  }

  const handleDuplicate = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const copy = await arcadeApi.duplicate(pack.id, { visibility: 'public' })
      onDuplicated?.(copy)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Paket belum dapat diduplikasi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header>
        <div>
          <span className="section-kicker">Akses, jadwal &amp; kuota</span>
          <h2 id="arcade-quick-access-title">{pack.title}</h2>
          <p>{prizeDate ? `${fridayPrizeHours(prizeDate)} · Khusus NISN · 1 percobaan` : 'Ubah jadwal, batas percobaan, atau buka untuk umum secara langsung tanpa mengubah versi & leaderboard.'}</p>
        </div>
        <button type="button" className="studio-button" aria-label="Tutup pengaturan akses" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>

      <form className="ar-access-form" onSubmit={(event) => { void submit(event) }}>
        {hasLimits && mode !== 'assessment' && !prizeDate && (
          <div className="ar-access-presets">
            <button type="button" className="studio-button" disabled={busy} onClick={unlockForPublic}>
              <Icon name="users" />
              Buka bebas untuk umum
            </button>
            {onDuplicated && (
              <button
                type="button"
                className="studio-button"
                disabled={busy}
                onClick={() => {
                  void handleDuplicate()
                }}
              >
                <Icon name="layers" />
                Duplikasi jadi paket umum baru
              </button>
            )}
          </div>
        )}

        {!hasLimits && onDuplicated && (
          <div className="ar-access-presets">
            <button
              type="button"
              className="studio-button"
              disabled={busy}
              onClick={() => {
                void handleDuplicate()
              }}
            >
              <Icon name="layers" />
              Duplikasi paket
            </button>
          </div>
        )}

        {unlockNotice && (
          <p className="studio-notice" role="status">
            Paket disiapkan terbuka di lobby publik tanpa batas &amp; jadwal. Sebaiknya{' '}
            <a href={arcadeReportPath(pack.id)}>unduh Excel penilaian dulu</a> agar rekap lama tidak tercampur dengan
            percobaan umum baru, lalu klik <strong>Simpan pengaturan</strong>.
          </p>
        )}

        {!prizeDate && <ArcadeVisibilityField id="quick-access-visibility" mode={mode} value={visibility} onChange={setVisibility} disabled={busy} />}

        <label className="ar-checkbox">
          <input
            type="checkbox"
            checked={isLocked}
            disabled={busy}
            onChange={(event) => setIsLocked(event.target.checked)}
          />
          <span>Kunci akses tantangan sementara (tahan percobaan baru siswa tanpa mengubah visibilitas)</span>
        </label>

        {!prizeDate && <ArcadeAccessFields
          idPrefix="quick-access"
          attemptLimit={attemptLimit}
          fixedAttemptLimit={pack.assessment?.standalone_remedial ? 3 : undefined}
          opensAtLocal={opensAtLocal}
          closesAtLocal={closesAtLocal}
          onAttemptLimit={setAttemptLimit}
          onOpensAtLocal={setOpensAtLocal}
          onClosesAtLocal={setClosesAtLocal}
        />}

        {error && (
          <p className="studio-error" role="alert">
            {error}
          </p>
        )}

        <div className="ar-access-actions">
          <button type="button" className="studio-button" disabled={busy} onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="studio-button studio-button-primary" disabled={busy}>
            {busy ? 'Menyimpan…' : 'Simpan pengaturan'}
          </button>
        </div>
      </form>
    </>
  )
}
