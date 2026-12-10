import { useEffect, useMemo, useRef, useState } from 'react'
import { competitionApi, competitionError, QUESTION_TEMPLATE_URL, tournamentReportPath, type BankQuestion, type QuestionBank, type QuestionBankSummary } from '../services/tournament-api'
import { useUi } from '../ui/UiContext'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { QuestionBankWorkspace } from './QuestionBankWorkspace'
import { BANK_LIMIT, bankPayloadQuestion, normalizeBankQuestion as normalized, parseQuestionRows, readQuestionFile, bankQuestionIssues, type ImportDefaults } from './question-bank-import'
import './question-bank.css'
import { bankDraftKey, useBankRecovery } from './bank-draft'
import { StudioArchiveActions } from './StudioArchiveActions'
import { BankBulkEdit } from './BankBulkEdit'

type Props = { owner: string; packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void }
const templateButton = <a className="studio-button" href={QUESTION_TEMPLATE_URL} download>Unduh Template Excel</a>
const freshQuestion = (): BankQuestion => ({ id: crypto.randomUUID(), type: 'multiple-choice', prompt: '', options: ['', '', '', ''], answer: -1, seconds: 20, topic: 'Umum', difficulty: 'easy', image_id: null, image_alt: '', explanation: '' })

export function QuestionBankStudio(props: Props) {
  const [archived, setArchived] = useState(false)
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
        else if (!props.packId) { const value = await competitionApi.banks(archived); if (alive) setBanks(value) }
        if (alive) setError('')
      } catch (problem) { if (alive) setError(competitionError(problem)) }
      finally { if (alive) setLoading(false) }
    }
    void load()
    return () => { alive = false }
  }, [props.packId, props.canAuthor, archived, attempt])
  if (!props.canAuthor) return <section className="studio-panel"><h2>Bank Soal</h2><p>Pembuatan bank soal tersedia untuk akun dengan akses Studio.</p></section>
  if (loading || error) return <section className="studio-panel"><h2>Bank Soal</h2>{templateButton}<p role={error ? 'alert' : 'status'}>{error || 'Memuat bank soal…'}</p>{error && <button className="studio-button" onClick={() => { setLoading(true); setAttempt(v => v + 1) }}>Coba lagi</button>}</section>
  if (props.packId && initial?.archived_at) return <section className="studio-panel"><h2>{initial.title}</h2><p>Pulihkan bank dari Arsip untuk mengeditnya.</p><button type="button" className="studio-button" onClick={props.onExit}>Daftar bank</button></section>
  if (props.packId) return <BankEditor {...props} initial={initial} />
  return <section className="studio-panel qb-panel">
    <div className="studio-panel-heading"><div><h2>Bank Soal Lomba</h2></div><div className="am-actions">{templateButton}<button className="studio-button studio-button-primary" onClick={() => props.onOpen('new')}>Impor Excel / buat bank</button></div></div>
    <div className="studio-archive-tabs" role="group" aria-label="Daftar bank soal">
      <button type="button" className="studio-button" aria-pressed={!archived} onClick={() => { if (archived) { setLoading(true); setArchived(false) } }}>Bank aktif</button>
      <button type="button" className="studio-button" aria-pressed={archived} onClick={() => { if (!archived) { setLoading(true); setArchived(true) } }}>Arsip</button>
    </div>
    <details className="studio-inline-help"><summary>Format impor</summary><p>Gunakan template Excel untuk hingga 500 soal. Konversi soal Word/PDF ke template, lalu periksa kunci sebelum mengimpor.</p></details>
    <ul className="studio-pack-list">{banks.map(bank => <li className="studio-pack-card" key={bank.id}>
      <div><span className="studio-status">{archived ? 'Arsip' : bank.published_version ? `Versi ${bank.published_version} terbit` : 'Draf'}</span><h3>{bank.title}</h3><p>{bank.questions_count} soal · {bank.subject}</p></div>
      <div className="am-actions">
        {!archived && <button className="studio-button" onClick={() => props.onOpen(bank.id)}>Edit bank</button>}
        <a className="studio-button" href={tournamentReportPath(undefined, bank.id)}>Riwayat & laporan</a>
        {!archived && bank.published_version && <a className="studio-button" href={`/?game=live-tournament&host=1&bank=${bank.id}`}>Mainkan live</a>}
        <StudioArchiveActions title={bank.title} archived={archived}
          archiveMessage="akan disembunyikan dari daftar bank aktif. Riwayat sesi yang sudah dibuat tetap tersedia."
          deleteMessage="beserta soal dan versi banknya akan dihapus permanen."
          onArchive={value => competitionApi.setBankArchive(bank.id, value)}
          onDelete={() => competitionApi.deleteBank(bank.id)}
          onChanged={() => setBanks(current => current.filter(item => item.id !== bank.id))} />
      </div>
    </li>)}</ul>
    {!banks.length && <p>{archived ? 'Belum ada bank soal di arsip.' : 'Belum ada bank soal. Unduh template dan mulai dari file Excel.'}</p>}
  </section>
}

function BankEditor({ initial, owner, onOpen, onExit }: Props & { initial: QuestionBank | null }) {
  const [bank, setBank] = useState(initial)
  const [title, setTitle] = useState(initial?.title ?? 'Bank lomba baru')
  const [subject, setSubject] = useState(initial?.subject ?? 'Umum')
  const [requiresLogin, setRequiresLogin] = useState(initial?.requires_login ?? false)
  const [visibility, setVisibility] = useState<'private' | 'public'>(initial?.visibility ?? 'private')
  const [questions, setQuestions] = useState<BankQuestion[]>(initial?.questions ?? [])
  const [selected, setSelected] = useState(initial?.questions[0]?.id ?? '')
  const [processing, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [reviewedSignature, setReviewedSignature] = useState('')
  const [savedSignature, setSavedSignature] = useState(() => JSON.stringify([initial?.title ?? 'Bank lomba baru', initial?.subject ?? 'Umum', initial?.questions ?? [], initial?.requires_login ?? false, initial?.visibility ?? 'private']))
  const signature = JSON.stringify([title, subject, questions, requiresLogin, visibility])
  const dirty = signature !== savedSignature
  const recovery = useBankRecovery(bankDraftKey(owner, initial?.id ?? 'new'), { title, subject, questions, requiresLogin, visibility, selected }, bank?.revision ?? 0, dirty)
  const busy = processing || !!recovery.pending
  const [focusRequest, setFocusRequest] = useState<{ questionId: string; field: string; request: number } | null>(null)
  const [issueLimit, setIssueLimit] = useState(20)
  useUnsavedChanges(dirty)
  const { confirm, requestNavigation } = useUi()
  const requestId = useRef(crypto.randomUUID())
  const undo = useRef<BankQuestion[] | null>(null)
  const [undoAvailable, setUndoAvailable] = useState(false)
  const [undoKind, setUndoKind] = useState('impor')
  const q = questions.find(item => item.id === selected) ?? questions[0]
  const index = q ? questions.indexOf(q) : -1
  const issues = useMemo(() => questions.flatMap((question, index) => bankQuestionIssues(normalized(question)).map(issue => ({ ...issue, questionId: question.id, index }))), [questions])
  const failures = issues.map(issue => `Soal ${issue.index + 1}: ${issue.message}`)
  const jumpToIssue = (issue: typeof issues[number]) => { setSelected(issue.questionId); setFocusRequest({ questionId: issue.questionId, field: issue.field, request: Date.now() }) }
  const restoreDraft = async () => {
    const pending = recovery.pending
    if (!pending) return
    if ((dirty || pending.baseRevision !== (bank?.revision ?? 0)) && !await confirm({ title: 'Pulihkan salinan perangkat?', message: 'Isi editor akan diganti dengan salinan ini. Versi di akun tidak berubah sampai kamu menyimpan. Periksa ulang jika bank sudah diedit di perangkat lain.', confirmLabel: 'Pulihkan salinan' })) return
    const data = pending.data
    setTitle(data.title); setSubject(data.subject); setQuestions(data.questions); setRequiresLogin(data.requiresLogin); setVisibility(data.visibility ?? 'private'); setSelected(data.selected); setReviewedSignature(''); recovery.resolve(); setMessage('Draf perangkat dipulihkan. Periksa dan simpan ke akun saat sudah lengkap.')
  }
  const update = (value: Partial<BankQuestion>) => { if (!q) return; setQuestions(current => current.map(item => item.id === q.id ? { ...item, ...value } : item)); setMessage('') }
  const add = () => { if (questions.length >= BANK_LIMIT) return; const item = freshQuestion(); setQuestions(current => [...current, item]); setSelected(item.id) }
  const duplicate = () => {
    if (!q || questions.length >= BANK_LIMIT) return
    const copy = { ...q, id: crypto.randomUUID(), options: [...q.options] }
    setQuestions(current => [...current.slice(0, index + 1), copy, ...current.slice(index + 1)]); setSelected(copy.id)
  }
  const move = (direction: -1 | 1) => {
    if (index < 0 || index + direction < 0 || index + direction >= questions.length) return
    setQuestions(current => { const next = [...current]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; return next })
  }
  const remove = async () => {
    if (!q || !await confirm({ title: 'Hapus soal?', message: `Soal ${index + 1} akan dikeluarkan dari draf. Versi yang sudah terbit tetap tersedia.`, confirmLabel: 'Hapus soal', danger: true })) return
    setSelected(questions[index + 1]?.id ?? questions[index - 1]?.id ?? '')
    setQuestions(current => current.filter(item => item.id !== q.id))
  }
  const save = async () => {
    setError(''); setMessage('')
    if (!questions.length || questions.length > BANK_LIMIT || title.trim().length < 3 || !subject.trim() || failures.length) {
      setError('Periksa isian yang ditandai sebelum menyimpan ke akun. Salinan perangkat tetap menyimpan draf yang belum lengkap.')
      if (title.trim().length < 3) document.getElementById('qb-title')?.focus()
      else if (!subject.trim()) { document.querySelector<HTMLDetailsElement>('.qb-bank-settings')!.open = true; document.getElementById('qb-subject')?.focus() }
      else if (issues.length) jumpToIssue(issues[0])
      return
    }
    setBusy(true)
    try {
      const saved = await competitionApi.save(bank?.id ?? null, { title, subject, revision: bank?.revision, request_id: requestId.current, questions: questions.map(normalized), requires_login: requiresLogin, visibility })
      setBank(saved); setTitle(saved.title); setSubject(saved.subject); setRequiresLogin(saved.requires_login ?? false); setVisibility(saved.visibility ?? 'private'); setQuestions(saved.questions); setSavedSignature(JSON.stringify([saved.title, saved.subject, saved.questions, saved.requires_login ?? false, saved.visibility ?? 'private'])); setMessage('Draf tersimpan ke akun. Periksa seluruh soal sebelum menerbitkan.')
      recovery.clear()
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
  return <section className="qb-panel">
    <header className="qb-commandbar"><button className="studio-button qb-back" aria-label="Daftar bank" disabled={busy} onClick={() => { void requestNavigation(onExit) }}><Icon name="arrowLeft" /></button><Brand linked={false} className="qb-brand" /><div className="qb-bank-title"><h1 className="qb-sr-only">Bank Soal</h1><label htmlFor="qb-title">Nama bank soal</label><input id="qb-title" value={title} maxLength={120} onChange={e => setTitle(e.target.value)} disabled={busy} /><span className={'qb-save-state' + (dirty ? ' is-dirty' : '')} role="status"><Icon name={dirty || !bank ? 'clock' : 'check'} />{processing ? 'Memproses…' : dirty ? 'Perubahan belum disimpan' : bank ? 'Draf tersimpan ke akun' : 'Draf baru · belum disimpan'}</span></div><div className="qb-command-actions"><button className="studio-button qb-review-link" onClick={() => document.getElementById('qb-review')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><Icon name="shield" /><span>Tinjau & terbitkan</span></button><button className="studio-button studio-button-primary qb-save-button" aria-label="Simpan draf ke akun" disabled={busy} onClick={() => { void save() }}><Icon name={processing ? 'refresh' : 'check'} /><span>{processing ? 'Memproses…' : 'Simpan'}</span></button></div></header>
    {recovery.pending && <section className="studio-panel qb-recovery" aria-label="Pulihkan draf perangkat"><h2>Ada draf yang belum disimpan ke akun</h2><p>{new Date(recovery.pending.savedAt).toLocaleString('id-ID')} · {recovery.pending.data.questions.length} soal. Salinan hanya tersedia pada akun dan perangkat ini selama 14 hari.</p>{recovery.pending.baseRevision !== (bank?.revision ?? 0) && <p role="alert">Versi bank di akun berbeda. Pemulihan tidak digabung otomatis; periksa kembali sebelum menyimpan.</p>}<div className="am-actions"><button className="studio-button studio-button-primary" onClick={() => { void restoreDraft() }}>Pulihkan draf perangkat</button><button className="studio-button" onClick={() => { recovery.clear(); recovery.resolve() }}>Gunakan isi editor saat ini</button></div></section>}
    {dirty && <p className="qb-recovery-status" role="status">{recovery.status || 'Menyiapkan salinan pemulihan…'}</p>}
    {error && <p className="studio-error" role="alert">{error}</p>}{message && <p className="studio-notice" role="status">{message}</p>}
    <div className="qb-source-tools"><details className="studio-panel qb-bank-settings"><summary><Icon name="settings" />Pengaturan bank <span>{subject} · {questions.length} soal · {visibility === 'public' ? 'Publik' : 'Pribadi'}</span></summary><div className="studio-field"><label htmlFor="qb-subject">Mata pelajaran / materi</label><input id="qb-subject" value={subject} maxLength={64} onChange={e => setSubject(e.target.value)} disabled={busy} /></div><div className="studio-field"><label htmlFor="qb-visibility">Visibilitas bank di Mystery Board</label><select id="qb-visibility" value={visibility} onChange={e => setVisibility(e.target.value === 'public' ? 'public' : 'private')} disabled={busy}><option value="private">Pribadi (hanya guru pemilik)</option><option value="public">Publik (dapat dimainkan member Utiverse)</option></select></div><label className="qb-check"><input type="checkbox" checked={requiresLogin} onChange={e => setRequiresLogin(e.target.checked)} disabled={busy} />Wajib login Google / UtiClass untuk bermain</label><p>Jika dimatikan, siswa bisa masuk live dengan PIN, nama, dan kelas. Pengaturan berlaku setelah disimpan dan diterbitkan; sesi yang sudah dibuat mengikuti versi sebelumnya.</p></details>
    <BankImport busy={busy} setBusy={setBusy} existingCount={questions.length} onError={setError} onApply={(incoming, replace) => { undo.current = questions; setUndoKind('impor'); setUndoAvailable(true); setQuestions(current => replace ? incoming : [...current, ...incoming]); setSelected(incoming[0]?.id ?? ''); setMessage(`${incoming.length} soal masuk ke draf editor. Simpan ke akun untuk menyimpannya.`) }} />
    <BankBulkEdit questions={questions} busy={busy} onApply={(ids, patch) => { undo.current = questions; setUndoKind('pengaturan massal'); setUndoAvailable(true); setQuestions(current => current.map(question => ids.has(question.id) ? { ...question, ...patch } : question)); setMessage(`${ids.size} soal diperbarui. Perubahan belum disimpan ke akun.`) }} />
    </div>
    {undoAvailable && <button className="studio-button" disabled={busy} onClick={() => { void (async () => { if (await confirm({ title: `Batalkan ${undoKind} terakhir?`, message: `Isi pertanyaan akan kembali ke keadaan sebelum ${undoKind} terakhir. Perubahan soal sesudahnya ikut diganti. Versi terbit tetap aman.`, confirmLabel: 'Kembalikan draf', danger: true })) { setQuestions(undo.current ?? []); setUndoAvailable(false); setMessage(`Perubahan ${undoKind} dibatalkan di editor. Simpan ke akun untuk menyimpannya.`) } })() }}>Batalkan {undoKind} terakhir</button>}
    <QuestionBankWorkspace questions={questions} selected={selected} busy={busy} focusRequest={focusRequest} onSelect={setSelected} onUpdate={update} onAdd={add} onDuplicate={duplicate} onMove={move} onDelete={() => { void remove() }} onUpload={upload}>
    <section className="studio-panel qb-review" id="qb-review"><h3>Tinjau dan terbitkan</h3><p>{questions.length} soal · {failures.length ? `${failures.length} isian perlu diperiksa` : 'Format soal lengkap'} · {dirty ? 'Perubahan belum disimpan' : 'Draf tersimpan'}</p>{issues.length > 0 && <div className="qb-issue-list"><p>Klik untuk memperbaiki langsung pada isian yang bermasalah.</p><ul>{issues.slice(0, issueLimit).map((issue, i) => <li key={i}><button className="qb-issue-link" disabled={busy} onClick={() => jumpToIssue(issue)}>Soal {issue.index + 1}: {issue.message}</button></li>)}</ul>{issues.length > issueLimit && <button className="studio-button" onClick={() => setIssueLimit(value => value + 20)}>Tampilkan 20 kesalahan berikutnya</button>}</div>}<label className="qb-check"><input type="checkbox" disabled={busy} checked={reviewedSignature === signature} onChange={e => setReviewedSignature(e.target.checked ? signature : '')} />Saya sudah memeriksa pertanyaan, pilihan, kunci, dan gambar.</label><div className="am-actions"><button className="studio-button studio-button-primary" disabled={!bank || dirty || busy || failures.length > 0 || reviewedSignature !== signature} onClick={() => { void publish() }}>Terbitkan versi bank</button>{bank?.published_version && <a className="studio-button" href={`/?game=live-tournament&host=1&bank=${bank.id}`}>Mainkan live</a>}{bank?.published_version && <a className="studio-button" href={`/?game=mystery-board&bank=${bank.id}`}>Mainkan Mystery Board</a>}{bank?.published_version && <a className="studio-button" href={`/?view=studio&game=mystery-board&bank=${encodeURIComponent(bank.id)}`}>Siapkan preset Mystery Board</a>}</div></section>
    </QuestionBankWorkspace>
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
