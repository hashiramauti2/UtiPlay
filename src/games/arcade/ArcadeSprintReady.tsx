import { useEffect, useRef, useState } from 'react'
import { GameDialog } from '../shared/GameDialog'
import { Icon } from '../../ui/Icon'
import './arcade-sprint-ready.css'

export function ArcadeSprintReady({ seconds, questions = 0, variant = 'sprint', onStart, onCancel, accuracyScoring = false }: { seconds: number; questions?: number; variant?: 'sprint' | 'learn'; onStart: () => void; onCancel: () => void; accuracyScoring?: boolean }) {
  const learn = variant === 'learn'
  const [count, setCount] = useState<number | null>(null)
  const start = useRef(onStart)
  const fired = useRef(false)
  useEffect(() => { start.current = onStart }, [onStart])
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
  return <GameDialog title={learn ? 'Persiapan Belajar' : 'Persiapan Sprint'} onClose={onCancel} autoFocusClose={false}>
    <div className="am-sprint-ready">
      <span className="am-sprint-chip"><Icon name={learn ? 'school' : 'bolt'} />{learn ? `BELAJAR · ${questions} SOAL` : `SPRINT · ${seconds} DETIK`}</span>
      <div className="am-sprint-mascot"><span className="am-sprint-orbit" /><img src="/assets/landing/arcade-loading-mascot.webp" width="1280" height="1280" alt="Robot UtiPlay menyemangatimu" /></div>
      <div className="am-sprint-message" role="status" aria-live="polite" aria-atomic="true">
        {count === null ? <><span className="am-sprint-eyebrow">AMBIL NAPAS. FOKUS. GAS!</span><h3>Are you ready?</h3><p>{learn ? <>Siap belajar dan mengasah kemampuanmu?<br />Soal pertama dimulai setelah hitung mundur selesai.</> : <>Siap menaklukkan Sprint?<br />Timer baru berjalan setelah hitung mundur selesai.</>}</p></> : <><span className="am-sprint-eyebrow">BERSIAP, KITA MULAI DALAM…</span><strong className="am-sprint-count" key={count}>{count || 'GO!'}</strong><p>Fokus ke soal dan berikan jawaban terbaikmu!</p></>}
      </div>
      {accuracyScoring && count === null && <p className="am-sprint-rule">Skor sama: waktu aktif tercepat. Jika identik, rekor yang tercatat lebih dulu unggul.</p>}
      {count === null ? <div className="am-sprint-actions"><button type="button" className="am-launch-play" data-dialog-autofocus onClick={() => setCount(3)}><Icon name="play" />Yes, aku siap!</button><button type="button" className="am-stage-secondary" onClick={onCancel}>Belum siap</button></div> : <button type="button" className="am-stage-secondary" onClick={onCancel}>Batalkan</button>}
    </div>
  </GameDialog>
}
