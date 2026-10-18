import { useEffect, useState } from 'react'
import { arcadeApi, type ArcadeCloudSummary } from '../services/arcade-api'
import { useUi } from '../ui/UiContext'

export function ArcadeCloudList({ onOpen }: { onOpen: (id: string) => void }) {
  const [packs, setPacks] = useState<ArcadeCloudSummary[]>([])
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<string | null>(null)
  const { confirm } = useUi()
  useEffect(() => {
    let active = true
    void arcadeApi.packs().then((value) => { if (active) { setPacks(value); setError(''); setLoaded(true) } }).catch(() => { if (active) { setError('Paket akun belum dapat dimuat. Draf browser tetap dapat dibuka di bawah.'); setLoaded(true) } })
    return () => { active = false }
  }, [attempt])
  const archive = async (pack: ArcadeCloudSummary) => {
    if (!await confirm({ title: 'Arsipkan tantangan?', message: 'Tantangan tidak lagi menerima putaran baru. Riwayat dan putaran yang sudah dimulai tetap tersedia.', confirmLabel: 'Arsipkan', cancelLabel: 'Batal' })) return
    setBusy(pack.id)
    try { await arcadeApi.archive(pack.id); setAttempt((v) => v + 1) } catch { setError('Paket belum dapat diarsipkan. Coba lagi.') }
    finally { setBusy(null) }
  }
  return <section aria-label="Paket Arcade di akun"><div className="studio-panel-heading"><div><h3>Paket di akun</h3><p>Tersimpan di server. Buka untuk mengedit, menerbitkan, atau membagikan tantangan.</p></div><button type="button" className="studio-button" onClick={() => setAttempt((v) => v + 1)}>Muat ulang paket akun</button></div>
    {!loaded && <p role="status">Memuat paket akun…</p>}{error && <p className="studio-error" role="alert">{error}</p>}
    {loaded && !error && !packs.length && <p>Belum ada paket di akun. Buka draf atau contoh, lalu pilih “Simpan ke akun”.</p>}
    <ul className="studio-pack-list">{packs.map((pack) => <li className="studio-pack-card" key={pack.id}><div className="studio-pack-main"><span className={'studio-status studio-status-' + pack.status}>{pack.status === 'published' ? 'Terbit · v' + pack.published_version : pack.status === 'archived' ? 'Arsip' : 'Draf akun'}</span><h3>{pack.title}</h3><p>{pack.questions_count} soal · {pack.subject}</p></div><div className="studio-pack-actions"><button type="button" className="studio-button" onClick={() => onOpen('cloud:' + pack.id)}>Edit paket akun</button>{pack.status === 'published' && <><a className="studio-button" href={'/?game=arcade&view=play&pack=' + encodeURIComponent(pack.id)}>Buka tantangan & peringkat</a><button type="button" className="studio-button" disabled={busy === pack.id} onClick={() => { void archive(pack) }}>Arsipkan</button></>}</div></li>)}</ul>
  </section>
}
