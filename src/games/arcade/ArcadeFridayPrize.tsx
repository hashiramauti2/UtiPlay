import { useEffect, useState, type FormEvent } from 'react'
import { arcadeApi, type ArcadeFridayPrize } from '../../services/arcade-api'
import { fridayPrizeHours } from './access-schedule'
import './arcade-friday-prize.css'

export function ArcadeFridayPrizeCard({ packId, date, manage = false }: { packId: string; date: string; manage?: boolean }) {
  const [prize, setPrize] = useState<ArcadeFridayPrize | null>(null)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    const load = () => {
      void arcadeApi.fridayPrize(packId).then(result => {
        if (active) { setPrize(result); setError('') }
      }).catch(() => {
        if (active) setError('Hasil hadiah belum bisa dimuat.')
      })
    }
    load()
    const remaining = Date.parse(date + 'T22:00:00+08:00') - Date.now()
    const timer = remaining > 0 && remaining < 2_147_000_000 ? window.setTimeout(load, remaining + 100) : undefined
    return () => { active = false; window.clearTimeout(timer) }
  }, [packId, date, refresh])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await arcadeApi.saveFridayPrizeLink(packId, link.trim())
      setPrize(result)
      setLink('')
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Tautan belum tersimpan.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="am-friday-prize" aria-label="Hadiah Sprint Jumat">
    <h3>Sprint Jumat Berhadiah</h3>
    <p>{fridayPrizeHours(date)}</p>
    {!prize?.closed && <p>Top 3 mendapat DANA Kaget. Selesaikan putaran sebelum pukul 22.00 WITA.</p>}
    {prize?.closed && (prize.winners.length ? <ol aria-label="Pemenang Sprint Jumat">
      {prize.winners.map(winner => <li key={winner.rank}><strong>{winner.name}</strong><span>{winner.score} poin</span></li>)}
    </ol> : <p>Belum ada putaran yang selesai dalam jadwal.</p>)}
    {prize?.my_rank != null && <p className="am-friday-winner">Selamat, kamu juara {prize.my_rank}!</p>}
    {prize?.claim_url && <a className="am-friday-claim" href={prize.claim_url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Klaim DANA Kaget</a>}
    {prize?.my_rank != null && !prize.claim_url && <p>Guru belum membagikan tautan klaim.</p>}
    {manage && !!prize?.winners.length && <form className="am-friday-link-form" onSubmit={event => { void save(event) }}>
      <label>Tautan DANA Kaget
        <input type="url" value={link} onChange={event => setLink(event.target.value)} placeholder="https://link.dana.id/…" required maxLength={2048} autoComplete="off" />
      </label>
      <button type="submit" className="studio-button" disabled={busy}>{prize.link_ready ? 'Ganti tautan' : 'Simpan tautan'}</button>
      <p>Gunakan mode Sama Rata dengan kuota sesuai jumlah pemenang. Hanya pemenang yang dapat membuka tautan dari UtiPlay.</p>
      {prize.link_ready && <p role="status">Tautan klaim sudah tersedia.</p>}
    </form>}
    {error && <p role="alert">{error}</p>}
    {(error || (prize?.my_rank != null && !prize.claim_url)) && <button type="button" className="am-stage-secondary" onClick={() => setRefresh(value => value + 1)}>Muat ulang hasil</button>}
  </section>
}
