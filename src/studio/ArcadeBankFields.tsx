import { useEffect, useState } from 'react'
import { arcadeApi, type ArcadeBankQuota, type ArcadeBankSource } from '../services/arcade-api'
import { PlayApiError } from '../services/play-api'
import { arcadeBankTotal } from './arcade-draft'

export function ArcadeBankFields({ quotas, onChange }: { quotas: ArcadeBankQuota[]; onChange: (quotas: ArcadeBankQuota[]) => void }) {
  const [banks, setBanks] = useState<ArcadeBankSource[] | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [selection, setSelection] = useState('')
  useEffect(() => {
    let active = true
    void arcadeApi.bankSources().then(result => { if (active) setBanks(result) }).catch(problem => {
      if (active) setError(problem instanceof PlayApiError ? problem.message : 'Daftar Bank Soal belum dapat dimuat.')
    })
    return () => { active = false }
  }, [retry])

  if (error) return <div className="studio-field">
    <p role="alert">{error}</p>
    <button type="button" className="studio-button" onClick={() => { setError(''); setRetry(value => value + 1) }}>Muat ulang Bank Soal</button>
  </div>
  if (!banks) return <p role="status" className="studio-help">Memuat Bank Soal…</p>

  const remaining = banks.filter(bank => !quotas.some(quota => quota.bank_id === bank.id))
  const total = arcadeBankTotal(quotas)
  return <div className="arcade-bank-fields">
    <p className="studio-help">Atur jatah tiap bank. Arcade mengundi sesuai jatah dan mencampur soal dalam satu putaran. Siswa mengakses soal yang terundi lewat izin paket Arcade.</p>
    {banks.length === 0 && <p role="status">Terbitkan Bank Soal milikmu agar bisa dipilih di sini.</p>}
    {quotas.length > 0 && <ul className="arcade-bank-quotas" aria-label="Jatah per Bank Soal">
      {quotas.map(quota => {
        const bank = banks.find(item => item.id === quota.bank_id)
        const name = bank?.title ?? 'Bank tidak tersedia'
        return <li className="arcade-bank-quota" key={quota.bank_id}>
          <div><strong>{name}</strong><small>{bank ? bank.subject + ' · ' + bank.questions_count + ' soal terbit' : 'Hapus bank ini untuk melanjutkan.'}</small></div>
          <div className="studio-field">
            <label htmlFor={'arcade-bank-count-' + quota.bank_id}>Jumlah dari {name}</label>
            <input id={'arcade-bank-count-' + quota.bank_id} type="number" min={1} max={Math.min(50, bank?.questions_count ?? 50)} step={1} value={quota.count || ''} onChange={event => {
              const count = event.target.valueAsNumber
              onChange(quotas.map(item => item.bank_id === quota.bank_id ? { ...item, count: Number.isFinite(count) ? count : 0 } : item))
            }} />
            {bank && quota.count > bank.questions_count && <small role="alert">Tersedia {bank.questions_count} soal.</small>}
          </div>
          <button type="button" className="studio-button" aria-label={'Hapus ' + name} onClick={() => onChange(quotas.filter(item => item.bank_id !== quota.bank_id))}>Hapus</button>
        </li>
      })}
    </ul>}
    {remaining.length > 0 && <div className="arcade-bank-add">
      <div className="studio-field">
        <label htmlFor="arcade-bank-select">Pilih Bank Soal</label>
        <select id="arcade-bank-select" value={selection} onChange={event => setSelection(event.target.value)}>
          <option value="">Pilih bank yang sudah terbit</option>
          {remaining.map(bank => <option key={bank.id} value={bank.id}>{bank.title} · {bank.questions_count} soal</option>)}
        </select>
      </div>
      <button type="button" className="studio-button" disabled={!selection || total >= 50} onClick={() => {
        onChange([...quotas, { bank_id: selection, count: 1 }])
        setSelection('')
      }}>Tambah bank</button>
    </div>}
    <p role="status" className={total > 50 ? 'studio-error' : 'studio-help'}>{total} / 50 soal per putaran</p>
  </div>
}
