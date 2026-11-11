import { arcadeTrainingTarget, ARCADE_TARGET_PERCENT } from './training-target'
import './arcade-training-target.css'

export function ArcadeTargetHint({ total }: { total: number }) {
  const { required } = arcadeTrainingTarget(0, total)
  return <p className="am-target-hint">Target latihan: minimal <strong>{required}/{total} soal tuntas ({ARCADE_TARGET_PERCENT}%)</strong> dalam satu putaran. Ulangi sampai target tercapai.</p>
}

export function ArcadeTrainingTarget({ completed, total, compact = false }: { completed: number; total: number; compact?: boolean }) {
  const { required, percent, reached } = arcadeTrainingTarget(completed, total)
  return <div className={`am-training-target${reached ? ' is-reached' : ''}${compact ? ' is-compact' : ''}`} role="group" aria-label="Target latihan">
    <strong>{reached ? 'Target latihan tercapai!' : 'Terus berlatih'}</strong>
    <span>{completed}/{total} soal tuntas · {percent}% <span className="am-target-threshold">(target {required}/{total} · {ARCADE_TARGET_PERCENT}%)</span></span>
    <progress value={completed} max={Math.max(1, total)} aria-label="Soal tuntas dalam putaran ini" />
    {!compact && <p>{reached ? 'Kamu sudah mencapai target. Boleh lanjut berlatih untuk menuntaskan semua soal!' : `Pelajari pembahasan, lalu coba capai minimal ${required} soal tuntas pada putaran berikutnya.`} Jumlah pengulangan bebas; hasil antarputaran tidak dijumlahkan.</p>}
  </div>
}
