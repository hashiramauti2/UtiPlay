import { useEffect, useState } from 'react'
import type { BankQuestion } from '../services/tournament-api'

export function BankBulkEdit({ questions, busy, onApply }: { questions: BankQuestion[]; busy: boolean; onApply: (ids: Set<string>, patch: Partial<BankQuestion>) => void }) {
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [seconds, setSeconds] = useState(''), [topic, setTopic] = useState(''), [difficulty, setDifficulty] = useState('')
  const [error, setError] = useState(''), [message, setMessage] = useState('')
  const [limit, setLimit] = useState(50)
  const ids = questions.map(q => q.id).join(',')
  useEffect(() => { const existing = new Set(ids.split(',')); setChosen(current => new Set([...current].filter(id => existing.has(id)))) }, [ids])
  const filtered = questions.map((q, i) => ({ q, i })).filter(({ q }) => `${q.prompt} ${q.topic}`.toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id')))
  const apply = () => {
    setError(''); setMessage('')
    if (!chosen.size) { setError('Pilih setidaknya satu soal.'); return }
    if (seconds && (!Number.isInteger(Number(seconds)) || Number(seconds) < 10 || Number(seconds) > 300)) { setError('Waktu harus 10–300 detik.'); return }
    if (topic && !topic.trim()) { setError('Topik tidak boleh hanya spasi.'); return }
    const patch: Partial<BankQuestion> = { ...(seconds ? { seconds: Number(seconds) } : {}), ...(topic.trim() ? { topic: topic.trim() } : {}), ...(difficulty ? { difficulty: difficulty as BankQuestion['difficulty'] } : {}) }
    if (!Object.keys(patch).length) { setError('Isi minimal satu pengaturan yang akan diubah.'); return }
    onApply(chosen, patch); setMessage(`${chosen.size} soal diperbarui di draf. Simpan ke akun untuk menyimpannya.`)
  }
  return <details className="studio-panel qb-bulk"><summary><span>Atur banyak soal</span><small>Waktu, topik, dan kesulitan</small></summary><fieldset disabled={busy}>
    <legend className="qb-sr-only">Pengaturan massal soal</legend><p>Kolom yang dibiarkan kosong mempertahankan pengaturan lama. Isi dan kunci jawaban tetap.</p>
    <label>Cari untuk memilih soal<input aria-label="Cari soal untuk pengaturan massal" value={search} onChange={e => { setSearch(e.target.value); setLimit(50) }} /></label>
    <div className="qb-bulk-actions"><button className="studio-button" onClick={() => setChosen(new Set(questions.map(q => q.id)))}>Pilih semua {questions.length} soal</button><button className="studio-button" onClick={() => setChosen(current => new Set([...current, ...filtered.map(({ q }) => q.id)]))}>Pilih hasil pencarian</button><button className="studio-button" onClick={() => setChosen(new Set())}>Kosongkan pilihan</button><strong>{chosen.size} dipilih</strong></div>
    <div className="qb-bulk-list">{filtered.slice(0, limit).map(({ q, i }) => <label key={q.id}><input type="checkbox" checked={chosen.has(q.id)} aria-label={`Pilih soal ${i + 1} untuk pengaturan massal`} onChange={e => setChosen(current => { const next = new Set(current); if (e.target.checked) next.add(q.id); else next.delete(q.id); return next })} /><span><b>Soal {i + 1}</b> {q.prompt || 'Belum diisi'}<small>{q.seconds} detik · {q.topic}</small></span></label>)}{!filtered.length && <p>Tidak ada soal yang cocok.</p>}{filtered.length > limit && <button className="studio-button" onClick={() => setLimit(value => value + 50)}>Lihat 50 soal berikutnya</button>}</div>
    <div className="qb-bulk-fields"><label>Waktu baru (detik)<input aria-label="Waktu baru untuk soal terpilih" type="number" min={10} max={300} placeholder="Tetap seperti semula" value={seconds} onChange={e => setSeconds(e.target.value)} /></label><label>Topik baru<input aria-label="Topik baru untuk soal terpilih" maxLength={64} placeholder="Tetap seperti semula" value={topic} onChange={e => setTopic(e.target.value)} /></label><label>Kesulitan baru<select aria-label="Kesulitan baru untuk soal terpilih" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="">Tetap seperti semula</option><option value="easy">Mudah</option><option value="medium">Sedang</option><option value="hard">Sulit</option></select></label></div>
    {error && <p role="alert" className="studio-error">{error}</p>}{message && <p role="status">{message}</p>}<button className="studio-button studio-button-primary" onClick={apply}>Terapkan ke {chosen.size} soal</button>
  </fieldset></details>
}
