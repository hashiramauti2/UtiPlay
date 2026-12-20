import { motionMeterValue, type MotionDecision, type MotionZoneKey } from './motion-zones'

const BANDS: Array<{ key: 'a' | 'center' | 'b'; label: string }> = [
  { key: 'a', label: 'A' },
  { key: 'center', label: 'Tengah' },
  { key: 'b', label: 'B' },
]

type MotionZonePanelProps = {
  decision: MotionDecision
  enabled: boolean
  autoLock: boolean
  canLock: boolean
  showLock: boolean
  variant?: 'play' | 'calibration'
  onEnabledChange: (enabled: boolean) => void
  onAutoLockChange: (enabled: boolean) => void
  onLockZone: (zone: MotionZoneKey) => void
}

export function MotionZonePanel({
  decision,
  enabled,
  autoLock,
  canLock,
  showLock,
  variant = 'play',
  onEnabledChange,
  onAutoLockChange,
  onLockZone,
}: MotionZonePanelProps) {
  const statusLabel = !enabled
    ? 'nonaktif'
    : decision.status === 'calibrating'
      ? `kalibrasi ${Math.round(decision.calibrationProgress * 100)}%`
      : decision.status === 'active'
        ? 'aktif'
        : 'menunggu'

  const signalLabel = !enabled
    ? 'nonaktif'
    : decision.status === 'calibrating'
      ? 'kalibrasi'
      : decision.zone
        ? `zona ${decision.zone}`
        : 'menunggu gerakan'

  return (
    <section
      className={`pick-side-motion is-${decision.status} ${enabled ? 'is-on' : 'is-off'} pick-side-motion-${variant}`}
      aria-label="Deteksi gerak per zona"
    >
      <div className="pick-side-motion-head">
        <span className="pick-side-motion-badge" data-status={enabled ? decision.status : 'off'}>
          Deteksi gerak: {statusLabel}
        </span>

        <label className="pick-side-motion-toggle">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => onEnabledChange(event.target.checked)}
          />
          <span>Deteksi otomatis</span>
        </label>

        <label className={`pick-side-motion-toggle ${enabled ? '' : 'is-disabled'}`}>
          <input
            type="checkbox"
            checked={autoLock}
            disabled={!enabled}
            onChange={(event) => onAutoLockChange(event.target.checked)}
          />
          <span>Kunci otomatis</span>
        </label>

        {enabled && (
          <span className="pick-side-motion-signal" role="status" aria-live="polite">
            Sinyal: {signalLabel}
          </span>
        )}

        {enabled && showLock && decision.zone && (
          <button
            type="button"
            className="pick-side-motion-lock"
            disabled={!canLock}
            onClick={() => onLockZone(decision.zone as MotionZoneKey)}
          >
            Kunci {decision.zone} · yakin {Math.round(decision.confidence * 100)}%
          </button>
        )}
      </div>

      {enabled && (
        <div className="pick-side-motion-meters" role="group" aria-label="Tingkat gerak per zona">
          {BANDS.map(({ key, label }) => {
            const value = Math.round(motionMeterValue(decision.deltas[key], decision.baseline) * 100)
            const isActive = decision.active[key]
            return (
              <div key={key} className={`pick-side-motion-meter is-${key} ${isActive ? 'is-active' : ''}`}>
                <span className="pick-side-motion-meter-label">{label}</span>
                <span
                  className="pick-side-motion-meter-track"
                  role="meter"
                  aria-label={`Gerak zona ${label}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={value}
                  aria-valuetext={`${value}% ${isActive ? 'gerak terdeteksi' : 'tenang'}`}
                >
                  <span className="pick-side-motion-meter-fill" style={{ width: `${value}%` }} />
                </span>
                <span className="pick-side-motion-meter-value">{value}%</span>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
