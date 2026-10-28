import { useEffect, useMemo, useRef, useState } from 'react'
import { competitionApi, competitionMedia, competitionError, QUESTION_TEMPLATE_URL, type BankQuestion, type QuestionBank, type QuestionBankSummary } from '../services/tournament-api'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { BANK_LIMIT, bankPayloadQuestion, parseQuestionRows, readQuestionFile, validateBankQuestion, type ImportDefaults } from './question-bank-import'
import './question-bank.css'

type Props = { packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void }
const templateButton = <a className="studio-button" href={QUESTION_TEMPLATE_URL} download>Unduh Template Excel</a>
const freshQuestion = (): BankQuestion => ({ id: crypto.randomUUID(), type: 'multiple-choice', prompt: '', options: ['', '', '', ''], answer: 0, seconds: 30, topic: 'Umum', difficulty: 'easy', image_id: null, image_alt: '', explanation: '' })
function normalized(q: BankQuestion): BankQuestion {
  const options = q.options.map(v => v.trim())
  while (options.length > 2 && !options[options.length - 1]) options.pop()
  return { ...q, prompt: q.prompt.trim(), options, topic: q.topic.trim(), image_alt: q.image_alt?.trim() ?? '', explanation: q.explanation?.trim() ?? '' }
}

export function QuestionBankStudio(props: Props) {
  const [banks, setBanks] = useState<QuestionBankSummary[]>([])
  const [initial, setInitial] = useState<QuestionBank | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!props.canAuthor) return
    let alive = true
    const load = async () => {
      try {
        const caps = await competitionApi.capabilities()
        if (!caps.enabled) throw new Error('Bank Soal belum tersedia di layanan ini. Template tetap dapat diunduh untuk menyiapkan soal.')
        if (props.packId && props.packId !== 'new') { const value = await competitionApi.bank(props.packId); if (alive) setInitial(value) }
        else if (!props.packId) { const value = await competitionApi.banks(); if (alive) setBanks(value) }
        if (alive) setError('')
      } catch (problem) { if (alive) setError(competitionError(problem)) }
      finally { if (alive) setLoading(false) }
    }
    void load()
    return () => { alive = false }
  }, [props.packId, props.canAuthor, attempt])
  if (!props.canAuthor) return <section className="studio-panel"><h2>Bank Soal</h2><p>Pembuatan bank soal tersedia untuk akun dengan akses Studio.</p></section>
  if (loading || error) return <section className="studio-panel"><h2>Bank Soal</h2>{templateButton}<p role={error ? 'alert' : 'status'}>{error || 'Memuat bank soal…'}</p>{error && <button className="studio-button" onClick={() => { setLoading(true); setAttempt(v => v + 1) }}>Coba lagi</button>}</section>
  if (props.packId) return <BankEditor {...props} initial={initial} />
  return <section className="studio-panel qb-panel">
    <div className="studio-panel-heading"><div><h2>Bank Soal Lomba</h2><p>Siapkan sampai 500 soal. Impor Excel, periksa kunci, lalu gunakan di Live Tournament.</p></div><div className="am-actions">{templateButton}<button className="studio-button studio-button-primary" onClick={() => props.onOpen('new')}>Impor Excel / buat bank</button></div></div>
    <p className="studio-notice">Punya soal Word atau PDF? Konversi ke template Excel ini, lalu periksa hasilnya sebelum diimpor. Bank tetap pribadi.</p>
    <ul className="studio-pack-list">{banks.map(bank => <li className="studio-pack-card" key={bank.id}><div><span className="studio-status">{bank.published_version ? `Versi ${bank.published_version} terbit` : 'Draf'}</span><h3>{bank.title}</h3><p>{bank.questions_count} soal · {bank.subject}</p></div><div className="am-actions"><button className="studio-button" onClick={() => props.onOpen(bank.id)}>Edit bank</button>{bank.published_version && <a className="studio-button" href={`/?game=live-tournament&host=1&bank=${bank.id}`}>Buat Tournament</a>}</div></li>)}</ul>
    {!banks.length && <p>Belum ada bank soal. Unduh template dan mulai dari file Excel.</p>}
  </section>
}

function BankEditor({ initial, onOpen, onExit }: Props & { initial: QuestionBank | null }) {
  const [bank, setBank] = useState(initial)
  const [title, setTitle] = useState(initial?.title ?? 'Bank lomba baru')
  const [subject, setSubject] = useState(initial?.subject ?? 'Umum')
  const [questions, setQuestions] = useState<BankQuestion[]>(initial?.questions ?? [])
  const [selected, setSelected] = useState(initial?.questions[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(50)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reviewedSignature, setReviewedSignature] = useState('')
  const [savedSignature, setSavedSignature] = useState(() => JSON.stringify([initial?.title ?? 'Bank lomba baru', initial?.subject ?? 'Umum', initial?.questions ?? []]))
  const signature = JSON.stringify([title, subject, questions])
  const dirty = signature !== savedSignature
  useUnsavedChanges(dirty)
  const { confirm, requestNavigation } = useUi()
  const requestId = useRef(crypto.randomUUID())
  const undo = useRef<BankQuestion[] | null>(null)
  const [undoAvailable, setUndoAvailable] = useState(false)
  const q = questions.find(item => item.id === selected) ?? questions[0]
  const index = q ? questions.indexOf(q) : -1
  const failures = useMemo(() => questions.flatMap((question, i) => validateBankQuestion(normalized(question)).map(value => `Soal ${i + 1}: ${value}`)), [questions])
  const update = (value: Partial<BankQuestion>) => { setQuestions(current => current.map(item => item.id === q.id ? { ...item, ...value } : item)); setMessage('') }
  const save = async () => {
    setError(''); setMessage('')
    if (!questions.length || questions.length > BANK_LIMIT || title.trim().length < 3 || !subject.trim() || failures.length) { setError(failures[0] ?? 'Isi nama, mata pelajaran, dan 1–500 soal terlebih dahulu.'); return }
    setBusy(true)
    try {
      const saved = await competitionApi.save(bank?.id ?? null, { title, subject, revision: bank?.revision, request_id: requestId.current, questions: questions.map(normalized) })
      setBank(saved); setTitle(saved.title); setSubject(saved.subject); setQuestions(saved.questions); setSavedSignature(JSON.stringify([saved.title, saved.subject, saved.questions])); setMessage('Draf tersimpan ke akun. Periksa seluruh soal sebelum menerbitkan.')
      if (!bank) onOpen(saved.id)
    } catch (problem) { setError(competitionError(problem)) }
    finally { setBusy(false) }
  }
  const publish = async () => {
    if (!bank || dirty || reviewedSignature !== signature) return
    setBusy(true); setError('')
    try { const saved = await competitionApi.publish(bank); setBank(saved); setMessage(`Versi ${saved.published_version} terbit. Siap dipilih untuk Tournament.`) }
    catch (problem) { setError(competitionError(problem)) }
    finally { setBusy(false) }
  }
  const upload = async (file?: File) => {
    if (!file) return
    setBusy(true); setError('')
    try { const asset = await competitionApi.upload(file, crypto.randomUUID()); update({ image_id: asset.id }) }
    catch (problem) { setError(competitionError(problem)) }
    finally { setBusy(false) }
  }
  const filtered = questions.map((question, i) => ({ question, i })).filter(({ question }) => !search || `${question.prompt} ${question.topic}`.toLowerCase().includes(search.toLowerCase()))
  return <section className="qb-panel">
    <div className="qb-toolbar"><button className="studio-button" disabled={busy} onClick={() => { void requestNavigation(onExit) }}>Daftar bank</button>{templateButton}<button className="studio-button studio-button-primary" disabled={busy} onClick={() => { void save() }}>{busy ? 'Memproses…' : 'Simpan draf ke akun'}</button></div>
    {error && <p className="studio-error" role="alert">{error}</p>}{message && <p className="studio-notice" role="status">{message}</p>}
    <div className="qb-meta"><div className="studio-field"><label htmlFor="qb-title">Nama bank soal</label><input id="qb-title" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} disabled={busy} /></div><div className="studio-field"><label htmlFor="qb-subject">Mata pelajaran / materi</label><input id="qb-subject" value={subject} maxLength={64} onChange={e => setSubject(e.target.value)} disabled={busy} /></div></div>
    <BankImport busy={busy} setBusy={setBusy} existingCount={questions.length} onError={setError} onApply={(incoming, replace) => { undo.current = questions; setUndoAvailable(true); setQuestions(current => replace ? incoming : [...current, ...incoming]); setSelected(incoming[0]?.id ?? ''); setMessage(`${incoming.length} soal masuk ke draf editor. Simpan ke akun untuk menyimpannya.`) }} />
    {undoAvailable && <button className="studio-button" disabled={busy} onClick={() => { void (async () => { if (await confirm({ title: 'Batalkan impor terakhir?', message: 'Isi pertanyaan akan kembali ke keadaan sebelum impor terakhir. Perubahan soal sesudahnya ikut diganti.', confirmLabel: 'Kembalikan draf', danger: true })) { setQuestions(undo.current ?? []); setUndoAvailable(false) } })() }}>Batalkan impor terakhir</button>}
    <div className="qb-workspace">
      <aside className="studio-panel qb-sidebar"><h3>Soal ({questions.length}/500)</h3><label htmlFor="qb-search">Cari soal atau topik</label><input id="qb-search" value={search} onChange={e => { setSearch(e.target.value); setLimit(50) }} /><ol>{filtered.slice(0, limit).map(({ question, i }) => <li key={question.id}><button className={q?.id === question.id ? 'is-selected' : ''} onClick={() => setSelected(question.id)}><strong>{i + 1}.</strong> {question.prompt || 'Soal belum diisi'}</button></li>)}</ol>{filtered.length > limit && <button className="studio-button" onClick={() => setLimit(v => v + 50)}>Tampilkan 50 berikutnya</button>}<button className="studio-button" disabled={busy || questions.length >= 500} onClick={() => { const item = freshQuestion(); setQuestions(current => [...current, item]); setSelected(item.id) }}>Tambah soal manual</button></aside>
      <div className="studio-panel qb-editor">{q ? <fieldset disabled={busy}>
        <legend>Soal {index + 1}</legend>
        <div className="studio-field"><label htmlFor="qb-type">Jenis soal</label><select id="qb-type" value={q.type} onChange={e => update(e.target.value === 'true-false' ? { type: 'true-false', options: ['Benar', 'Salah'], answer: 0 } : { type: 'multiple-choice', options: ['', '', '', ''], answer: 0 })}><option value="multiple-choice">Pilihan ganda</option><option value="true-false">Benar atau Salah</option></select></div>
        <div className="studio-field"><label htmlFor="qb-prompt">Pertanyaan</label><textarea id="qb-prompt" rows={4} maxLength={500} value={q.prompt} onChange={e => update({ prompt: e.target.value })} /></div>
        <div className="qb-options">{q.options.map((value, i) => <div className="studio-field" key={i}><label htmlFor={'qb-option-' + i}>Pilihan {'ABCD'[i]}</label><textarea id={'qb-option-' + i} rows={2} maxLength={200} value={value} disabled={q.type === 'true-false'} onChange={e => update({ options: q.options.map((item, j) => j === i ? e.target.value : item) })} /></div>)}</div>
        <div className="qb-meta"><div className="studio-field"><label htmlFor="qb-key">Kunci jawaban</label><select id="qb-key" value={q.answer} onChange={e => update({ answer: Number(e.target.value) })}>{q.options.map((value, i) => <option key={i} value={i}>{'ABCD'[i]}. {value || 'Belum diisi'}</option>)}</select></div><div className="studio-field"><label htmlFor="qb-seconds">Waktu (detik)</label><input id="qb-seconds" type="number" min={10} max={300} value={q.seconds} onChange={e => update({ seconds: Number(e.target.value) })} /></div></div>
        <div className="qb-meta"><div className="studio-field"><label htmlFor="qb-topic">Topik</label><input id="qb-topic" maxLength={64} value={q.topic} onChange={e => update({ topic: e.target.value })} /></div><div className="studio-field"><label htmlFor="qb-difficulty">Kesulitan pilihan guru</label><select id="qb-difficulty" value={q.difficulty} onChange={e => update({ difficulty: e.target.value as BankQuestion['difficulty'] })}><option value="easy">Mudah</option><option value="medium">Sedang</option><option value="hard">Sulit</option></select></div></div>
        <div className="studio-field"><label htmlFor="qb-picture">Gambar ilustrasi (opsional)</label><input id="qb-picture" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void upload(file) }} /><p>PNG/JPG/WebP, maksimal 750 KB. Gambar tampil jelas pada pertanyaan.</p></div>
        {q.image_id && <><img className="qb-picture" src={competitionMedia('/api/v1/utiplay/question-banks/assets/' + q.image_id)} alt={q.image_alt || 'Pratinjau ilustrasi'} /><button className="studio-button" onClick={() => update({ image_id: null, image_alt: '' })}>Lepas gambar</button></>}
        <div className="studio-field"><label htmlFor="qb-alt">Deskripsi gambar</label><input id="qb-alt" maxLength={160} value={q.image_alt ?? ''} onChange={e => update({ image_alt: e.target.value })} /></div>
        <div className="studio-field"><label htmlFor="qb-explanation">Pembahasan (opsional)</label><textarea id="qb-explanation" rows={3} maxLength={1000} value={q.explanation ?? ''} onChange={e => update({ explanation: e.target.value })} /></div>
        <div className="am-actions"><button className="studio-button" disabled={index === 0} onClick={() => setQuestions(current => { const next = [...current]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next })}>Naik</button><button className="studio-button" disabled={index === questions.length - 1} onClick={() => setQuestions(current => { const next = [...current]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; return next })}>Turun</button><button className="studio-button" onClick={() => { void (async () => { if (await confirm({ title: 'Hapus soal?', message: `Soal ${index + 1} akan dikeluarkan dari draf. Versi yang sudah terbit tetap tersedia.`, confirmLabel: 'Hapus soal', danger: true })) setQuestions(current => current.filter(item => item.id !== q.id)) })() }}>Hapus soal</button></div>
      </fieldset> : <p>Impor Excel atau tambahkan soal manual untuk mulai.</p>}</div>
    </div>
    <section className="studio-panel"><h3>Tinjau dan terbitkan</h3><p>{questions.length} soal · {failures.length ? `${failures.length} isian perlu diperiksa` : 'Format soal lengkap'} · {dirty ? 'Perubahan belum disimpan' : 'Draf tersimpan'}</p>{failures.length > 0 && <ul>{failures.slice(0, 5).map((issue, i) => <li key={i}>{issue}</li>)}</ul>}<label className="qb-check"><input type="checkbox" checked={reviewedSignature === signature} onChange={e => setReviewedSignature(e.target.checked ? signature : '')} />Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.</label><div className="am-actions"><button className="studio-button studio-button-primary" disabled={!bank || dirty || busy || failures.length > 0 || reviewedSignature !== signature} onClick={() => { void publish() }}>Terbitkan versi bank</button>{bank?.published_version && <a className="studio-button" href={`/?game=live-tournament&host=1&bank=${bank.id}`}>Buat Live Tournament</a>}</div></section>
  </section>
}

function BankImport({ busy, setBusy, existingCount, onApply, onError }: { busy: boolean; setBusy: (value: boolean) => void; existingCount: number; onApply: (questions: BankQuestion[], replace: boolean) => void; onError: (value: string) => void }) {
  const [sheets, setSheets] = useState<{ sheet: string; data: unknown[][] }[]>([])
  const [sheetName, setSheetName] = useState('')
  const [filename, setFilename] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [seconds, setSeconds] = useState(30)
  const [topic, setTopic] = useState('Umum')
  const [replace, setReplace] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState('')
  const uploadIds = useRef(new Map<string, { requestId: string; assetId?: string }>())
  const { confirm } = useUi()
  const result = useMemo(() => parseQuestionRows(sheets.find(item => item.sheet === sheetName)?.data ?? [], { difficulty: difficulty as ImportDefaults['difficulty'], seconds, topic }), [sheets, sheetName, difficulty, seconds, topic])
  const fileMap = new Map<string, File>(); const mediaErrors: string[] = []
  for (const file of files) {
    const name = file.name.toLowerCase()
    if (fileMap.has(name)) mediaErrors.push(`Nama gambar ambigu: ${file.name}.`)
    if (file.size > 750_000 || !/\.(png|jpe?g|webp)$/i.test(file.name)) mediaErrors.push(`Gambar ${file.name} harus PNG/JPG/WebP maksimal 750 KB.`)
    fileMap.set(name, file)
  }
  const needed = [...new Set(result.questions.map(q => q.image_name?.toLowerCase()).filter((v): v is string => !!v))]
  for (const name of needed) if (!fileMap.has(name)) mediaErrors.push(`File gambar belum dipilih: ${name}.`)
  if (needed.reduce((total, name) => total + (fileMap.get(name)?.size ?? 0), 0) > 25_000_000) mediaErrors.push('Total gambar bank maksimal 25 MB.')
  const total = (replace ? 0 : existingCount) + result.questions.length
  const read = async (file?: File) => {
    if (!file) return
    setBusy(true); onError(''); setFilename(file.name); setSheets([]); setProgress('Membaca file…')
    try { const loaded = await readQuestionFile(file); setSheets(loaded); setSheetName(loaded.find(v => v.sheet.toLowerCase() === 'soal')?.sheet ?? loaded[0]?.sheet ?? '') }
    catch (problem) { onError(competitionError(problem)) }
    finally { setBusy(false); setProgress('') }
  }
  const apply = async () => {
    if (result.issues.length || mediaErrors.length || !result.questions.length || total > 500) return
    if (replace && existingCount && !await confirm({ title: 'Ganti isi draf dari Excel?', message: `${existingCount} soal draf akan diganti dengan ${result.questions.length} soal dari ${filename}. Versi terbit tidak berubah.`, confirmLabel: 'Ganti isi draf', danger: true })) return
    setBusy(true); onError('')
    try {
      const assets = new Map<string, string>()
      for (const [i, name] of needed.entries()) {
        const file = fileMap.get(name)!
        const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
        const key = name + ':' + Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
        let entry = uploadIds.current.get(key)
        if (!entry) { entry = { requestId: crypto.randomUUID() }; uploadIds.current.set(key, entry) }
        setProgress(`Mengunggah gambar ${i + 1}/${needed.length}…`)
        if (!entry.assetId) entry.assetId = (await competitionApi.upload(file, entry.requestId)).id
        assets.set(name, entry.assetId)
      }
      onApply(result.questions.map(q => ({ ...bankPayloadQuestion(q), image_id: q.image_name ? assets.get(q.image_name.toLowerCase())! : null })), replace)
      setSheets([]); setFilename(''); setFiles([])
    } catch (problem) { onError(competitionError(problem)) }
    finally { setBusy(false); setProgress('') }
  }
  return <details className="studio-panel qb-import" open={existingCount === 0 || !!sheets.length}><summary>Impor soal dari Excel</summary><div className="qb-import-body"><p>Unduh template, isi atau konversi Word/PDF dengan AI, lalu unggah. Soal contoh tidak ikut masuk dari template.</p>{templateButton}<div className="studio-field"><label htmlFor="qb-import-file">File soal Excel / CSV</label><input id="qb-import-file" type="file" accept=".xlsx,.csv" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void read(file) }} /></div>{progress && <p role="status">{progress}</p>}{sheets.length > 0 && <>
    <div className="qb-meta"><div className="studio-field"><label htmlFor="qb-sheet">Sheet yang diimpor</label><select id="qb-sheet" value={sheetName} disabled={busy} onChange={e => setSheetName(e.target.value)}>{sheets.map(sheet => <option key={sheet.sheet}>{sheet.sheet}</option>)}</select></div><div className="studio-field"><label htmlFor="qb-default-level">Kesulitan bawaan pilihan guru</label><select id="qb-default-level" value={difficulty} disabled={busy} onChange={e => setDifficulty(e.target.value)}><option value="">Pilih jika kolom kesulitan kosong</option><option value="easy">Mudah</option><option value="medium">Sedang</option><option value="hard">Sulit</option></select></div><div className="studio-field"><label htmlFor="qb-default-topic">Topik bawaan</label><input id="qb-default-topic" value={topic} maxLength={64} disabled={busy} onChange={e => setTopic(e.target.value)} /></div><div className="studio-field"><label htmlFor="qb-default-seconds">Waktu bawaan (detik)</label><input id="qb-default-seconds" type="number" min={10} max={300} value={seconds} disabled={busy} onChange={e => setSeconds(Number(e.target.value))} /></div></div>
    <div className="studio-field"><label htmlFor="qb-import-images">File gambar sekaligus (opsional)</label><input id="qb-import-images" type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e => setFiles(Array.from(e.target.files ?? []))} /><p>{needed.length} nama gambar dirujuk · {files.length} file dipilih. Cocokkan nama dengan kolom gambar.</p></div>
    <label className="qb-check"><input type="checkbox" checked={replace} disabled={busy} onChange={e => setReplace(e.target.checked)} />Ganti seluruh isi draf dengan hasil impor</label>
    <p role="status">{result.questions.length} soal ditemukan · {result.issues.length + mediaErrors.length} masalah · total setelah impor {total}/500</p>
    {(result.issues.length > 0 || mediaErrors.length > 0 || total > 500) && <div className="studio-error" role="alert"><p>Perbaiki file lalu unggah kembali. Draf yang sudah ada tetap aman.</p><ul>{result.issues.slice(0, 20).map((issue, i) => <li key={i}>Baris {issue.row}: {issue.message}</li>)}{mediaErrors.slice(0, 10).map(issue => <li key={issue}>{issue}</li>)}{total > 500 && <li>Total melebihi 500 soal. Pilih ganti isi atau kurangi jumlah soal.</li>}</ul></div>}
    <div className="qb-import-preview"><table><caption>Pratinjau {Math.min(10, result.questions.length)} soal pertama dari {filename}</caption><thead><tr><th>Baris</th><th>Pertanyaan</th><th>Kunci</th><th>Gambar</th></tr></thead><tbody>{result.questions.slice(0, 10).map(item => <tr key={item.id}><td>{item.source_row}</td><td>{item.prompt}<ol type="A">{item.options.map((option, i) => <li key={i}>{option || '(kosong)'}</li>)}</ol></td><td>{item.answer >= 0 ? 'ABCD'[item.answer] : 'Periksa'}</td><td>{item.image_name || '—'}</td></tr>)}</tbody></table></div>
    <button className="studio-button studio-button-primary" disabled={busy || !result.questions.length || !!result.issues.length || !!mediaErrors.length || total > 500} onClick={() => { void apply() }}>Masukkan {result.questions.length} soal ke draf editor</button>
    </>}</div></details>
}
