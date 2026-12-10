import { useEffect, useRef, useState } from 'react'
import { GameDialog } from '../shared/GameDialog'
import { Icon } from '../../ui/Icon'
import './arcade-sprint-ready.css'

export type ArcadeReadyVariant = 'sprint' | 'learn' | 'staged' | 'classic'

const READY_COPY: Record<ArcadeReadyVariant, { title: string; icon: 'bolt' | 'school' | 'layers' | 'game'; message: string; detail: string }> = {
  sprint: { title: 'Persiapan Sprint', icon: 'bolt', message: 'Siap menaklukkan Sprint?', detail: 'Timer baru berjalan setelah hitung mundur selesai.' },
  learn: { title: 'Persiapan Belajar', icon: 'school', message: 'Siap belajar dan mengasah kemampuanmu?', detail: 'Soal pertama dimulai setelah hitung mundur selesai.' },
  staged: { title: 'Persiapan Per Babak', icon: 'layers', message: 'Siap menaklukkan tiap babak?', detail: 'Soal pertama langsung dimulai setelah kamu menekan siap.' },
  classic: { title: 'Persiapan Bermain', icon: 'game', message: 'Siap memulai putaranmu?', detail: 'Soal pertama langsung dimulai setelah kamu menekan siap.' },
}

export function ArcadeSprintReady({ seconds, questions = 0, variant = 'sprint', onStart, onCancel, accuracyScoring = false, countdown: countdownProp }: { seconds: number; questions?: number; variant?: ArcadeReadyVariant; onStart: () => void; onCancel: () => void; accuracyScoring?: boolean; countdown?: boolean }) {
  const copy = READY_COPY[variant]
  const chip = variant === 'sprint' ? `SPRINT · ${seconds} DETIK` : variant === 'learn' ? `BELAJAR · ${questions} SOAL` : variant === 'staged' ? `PER BABAK · ${questions} SOAL` : `ARCADE · ${questions} SOAL`
  const [count, setCount] = useState<number | null>(null)
  const countdown = countdownProp ?? (variant === 'sprint' || variant === 'learn')
  const start = useRef(onStart)
  const fired = useRef(false)
  useEffect(() => { start.current = onStart }, [onStart])
  const begin = () => {
    if (fired.current) return
    if (countdown) { setCount(3); return }
    fired.current = true
    start.current()
  }
  useEffect(() => {
    const visibility = () => { if (document.hidden) setCount(null) }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  useEffect(() => {
    if (count === null) return
    if (count === 0) {
      if (!fired.current && !document.hidden) { fired.current = true; start.current() }
      return
    }
    const timer = window.setTimeout(() => setCount(count - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [count])
  return <GameDialog title={copy.title} onClose={onCancel} autoFocusClose={false}>
    <div className="am-sprint-ready">
      <span className="am-sprint-chip"><Icon name={copy.icon} />{chip}</span>
      <div className="am-sprint-mascot"><span className="am-sprint-orbit" /><img src="/assets/landing/arcade-loading-mascot.webp" width="1280" height="1280" alt="Robot UtiPlay menyemangatimu" /></div>
      <div className="am-sprint-message" role="status" aria-live="polite" aria-atomic="true">
        {count === null ? <><span className="am-sprint-eyebrow">AMBIL NAPAS. FOKUS. GAS!</span><h3>Are you ready?</h3><p>{copy.message}<br />{countdown ? copy.detail : 'Soal pertama langsung dimulai setelah kamu menekan siap.'}</p></> : <><span className="am-sprint-eyebrow">BERSIAP, KITA MULAI DALAM…</span><strong className="am-sprint-count" key={count}>{count || 'GO!'}</strong><p>Fokus ke soal dan berikan jawaban terbaikmu!</p></>}
      </div>
      {accuracyScoring && count === null && <p className="am-sprint-rule">Skor sama: waktu aktif tercepat. Jika identik, rekor yang tercatat lebih dulu unggul.</p>}
      {count === null ? <div className="am-sprint-actions"><button type="button" className="am-launch-play" data-dialog-autofocus onClick={begin}><Icon name="play" />Yes, aku siap!</button><button type="button" className="am-stage-secondary" onClick={onCancel}>Belum siap</button></div> : <button type="button" className="am-stage-secondary" onClick={onCancel}>Batalkan</button>}
    </div>
  </GameDialog>
}
