import { ArcadeAudioProvider } from '../games/arcade/ArcadeAudio'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { ArcadeGame } from '../games/arcade/ArcadeGame'
import { deleteArcadeDraft, loadArcadeDrafts, saveArcadeDraft } from '../games/arcade/drafts'
import { QUESTION_LABELS, SAMPLE_ARCADE_PACK, SAMPLE_MIXED_PACK, type ArcadePack, type QuestionType } from '../games/arcade/engine'
import { draftOf, newArcadeQuestion, packOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
import { ArcadeQuestionFields } from './ArcadeQuestionFields'
import { DEFAULT_ARCADE_FLOW } from '../games/arcade/content'
import { ArcadeFlowFields, ArcadeStageFields } from './ArcadeFlowFields'
import { ArcadeCloudList } from './ArcadeCloudList'
import { ArcadeCoverEditor } from './ArcadeCoverEditor'
import { defaultArcadeCover } from '../games/arcade/covers'
import { arcadeApi, type ArcadeCloudPack, type ArcadeVisibility } from '../services/arcade-api'
import { PlayApiError } from '../services/play-api'

type Props = { owner: string; packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void }
function readPacks(owner: string) {
  try { return { packs: loadArcadeDrafts(owner), error: '' } }
  catch (error) { return { packs: [] as ArcadePack[], error: error instanceof Error ? error.message : 'Draf belum dapat dibaca.' } }
}
export function ArcadeStudio(props: Props) {
  const [{ packs, error }, setList] = useState(() => readPacks(props.owner))
  const { confirm } = useUi()
  if (!props.canAuthor) return <section className="studio-panel"><h2>Mainkan Arcade</h2><p>Pembuatan paket tersedia untuk akun dengan akses Studio.</p><a className="studio-button" href="/?game=arcade&view=play">Coba latihan Arcade</a></section>
  if (props.packId?.startsWith('cloud:')) return <CloudEditor key={props.packId} {...props} />
  if (props.packId) return <ArcadeEditor key={props.packId} {...props} />
  return <section className="studio-panel">
    <div className="studio-panel-heading"><div><h2>Paket Arcade</h2><p>Campurkan Cari Kata, Memory, kuis, susun kata, dan sort tabel dalam satu putaran.</p></div><div className="am-actions"><button type="button" className="studio-button studio-button-primary" disabled={!!error} onClick={() => props.onOpen('new')}><Icon name="plus" />Buat paket Arcade</button><button type="button" className="studio-button" disabled={!!error} onClick={() => props.onOpen('new-mixed')}>Mulai dari paket campuran</button></div></div>
    <ArcadeCloudList onOpen={props.onOpen} />
    <h3>Draf di browser ini</h3><p className="studio-notice">Draf latihan disimpan pada akun ini di browser ini. Buka draf lalu pilih Simpan ke akun agar bisa diterbitkan dan dibagikan.</p>
    {error && <p className="studio-error" role="alert">{error} <button type="button" className="studio-button" onClick={() => setList(readPacks(props.owner))}>Coba lagi</button></p>}
    {!error && !packs.length && <p className="studio-state">Belum ada paket Arcade. Pilih jenis permainan pada setiap soal, atau mulai dari contoh campuran sepuluh permainan.</p>}
    <ul className="studio-pack-list">{packs.map((pack) => <li className="studio-pack-card" key={pack.id}><div className="studio-pack-main"><span className="studio-status studio-status-draft">Draf lokal</span><h3>{pack.title}</h3><p>{pack.description}</p><p className="studio-pack-meta">{pack.questions.length} soal · {new Set(pack.questions.map((q) => q.type)).size} jenis game · revisi {pack.revision}</p></div><div className="studio-pack-actions"><button type="button" className="studio-button" onClick={() => props.onOpen(pack.id)}>Edit paket</button><a className="studio-button" href={`/?game=arcade&view=play&draft=${encodeURIComponent(pack.id)}`}><Icon name="play" />Mainkan latihan</a><button type="button" className="studio-button" onClick={() => { void (async () => { if (!await confirm({ title: 'Hapus draf Arcade?', message: `Draf “${pack.title}” akan dihapus dari browser ini.`, confirmLabel: 'Hapus draf', cancelLabel: 'Batal', danger: true })) return; try { deleteArcadeDraft(props.owner, pack.id); setList(readPacks(props.owner)) } catch { setList({ packs, error: 'Draf belum dapat dihapus. Periksa penyimpanan browser.' }) } })() }}>Hapus</button></div></li>)}</ul>
  </section>
}

function CloudEditor(props: Props) {
  const [pack, setPack] = useState<ArcadeCloudPack | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void arcadeApi.pack(props.packId!.slice(6)).then((value) => { if (active) { setPack(value); setError('') } }).catch(() => { if (active) setError('Paket akun tidak dapat dibuka. Periksa koneksi dan hak aksesmu.') })
    return () => { active = false }
  }, [props.packId, attempt])
  return pack ? <ArcadeEditor {...props} initialPack={pack} /> : <section className="studio-panel"><h2>Memuat paket akun</h2>{error && <p role="alert">{error}</p>}<button type="button" className="studio-button" onClick={() => setAttempt((v) => v + 1)}>Coba lagi</button><button type="button" className="studio-button" onClick={props.onExit}>Daftar paket</button></section>
}

function ArcadeEditor({ owner, packId, onOpen, onExit, initialPack }: Props & { initialPack?: ArcadeCloudPack }) {
  const isNew = packId === 'new' || packId === 'new-mixed'
  const [initial] = useState(() => {
    try {
      const template = packId === 'new-mixed' ? SAMPLE_MIXED_PACK : SAMPLE_ARCADE_PACK
      const pack = initialPack ?? (isNew ? { ...template, flow: DEFAULT_ARCADE_FLOW, id: crypto.randomUUID(), title: 'Paket Arcade baru', questions: template.questions.map((q) => ({ ...q, id: crypto.randomUUID() })) } : loadArcadeDrafts(owner).find((pack) => pack.id === packId))
      return pack ? { draft: draftOf({ ...pack, cover: pack.cover ?? (isNew ? { preset: 'controller' } : defaultArcadeCover(pack.id)) }), error: '' } : { draft: null, error: 'Draf tidak ditemukan pada akun dan browser ini.' }
    } catch (error) { return { draft: null, error: error instanceof Error ? error.message : 'Draf belum dapat dibuka.' } }
  })
  const [draft, setDraft] = useState<ArcadeDraft | null>(initial.draft)
  const [selectedId, setSelectedId] = useState(initial.draft?.questions[0]?.id ?? '')
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.draft))
  const [error, setError] = useState(initial.error)
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<ArcadePack | null>(null)
  const previewScroll = useRef(0)
  const [newType, setNewType] = useState<QuestionType>('word-search')
  const [remote, setRemote] = useState(initialPack ?? null)
  const [subject, setSubject] = useState(initialPack?.subject ?? 'Umum')
  const [visibility, setVisibility] = useState<ArcadeVisibility>(initialPack?.visibility ?? 'unlisted')
  const [metaBaseline, setMetaBaseline] = useState(JSON.stringify([subject, visibility]))
  const [busy, setBusy] = useState(false)
  const [coverBusy, setCoverBusy] = useState(false)
  const [audioBusy, setAudioBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const dirty = !!draft && (isNew || audioBusy || coverBusy || JSON.stringify(draft) !== baseline || JSON.stringify([subject, visibility]) !== metaBaseline)
  const { requestNavigation, confirm } = useUi()
  useUnsavedChanges(dirty)
  const selectQuestion = (id: string) => {
    setSelectedId(id)
    requestAnimationFrame(() => document.getElementById('arcade-question-editor')?.focus())
  }
  const showProblem = (problem: unknown, fallback: string) => {
    const details = problem instanceof PlayApiError ? problem.details : undefined
    const message = details ? Object.values(details).flat()[0] ?? fallback : problem instanceof Error ? problem.message : fallback
    const index = /Periksa soal (\d+)/.exec(message)
    const apiIndex = details && Object.keys(details).map(key => /^questions\.(\d+)/.exec(key)).find(Boolean)
    const questionIndex = index ? Number(index[1]) - 1 : apiIndex ? Number(apiIndex[1]) : -1
    if (draft?.questions[questionIndex]) selectQuestion(draft.questions[questionIndex].id)
    setError(message)
  }
  const saveAccount = async () => {
    if (!draft || busy || audioBusy || coverBusy) return
    setBusy(true); setError('')
    try {
      const saved = await arcadeApi.save(remote?.id ?? null, packOf(draft), subject, visibility, remote?.revision)
      if (!mounted.current) return
      const next = draftOf(saved)
      setRemote(saved); setDraft(next); setBaseline(JSON.stringify(next)); setMetaBaseline(JSON.stringify([subject, visibility]))
      setNotice('Paket tersimpan di akun. Terbitkan ketika siap dimainkan siswa.')
      if (!initialPack) onOpen('cloud:' + saved.id)
    } catch (problem) { if (mounted.current) showProblem(problem, 'Paket belum dapat disimpan ke akun. Perubahan tetap ada di formulir.') }
    finally { if (mounted.current) setBusy(false) }
  }
  const publish = async () => {
    if (!remote || dirty || busy) return
    setBusy(true); setError('')
    try {
      const saved = await arcadeApi.publish(remote.id, remote.revision)
      if (!mounted.current) return
      setRemote(saved); setNotice('Tantangan terbit sebagai versi ' + saved.published_version + '. Tautan sudah bisa dibagikan.')
    } catch (problem) { if (mounted.current) setError(problem instanceof Error ? problem.message : 'Paket belum dapat diterbitkan.') }
    finally { if (mounted.current) setBusy(false) }
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    if (busy || audioBusy || coverBusy) return
    if (initialPack) { void saveAccount(); return }
    if (!draft) return
    try {
      const saved = saveArcadeDraft(owner, packOf(draft))
      const next = draftOf(saved)
      setDraft(next); setBaseline(JSON.stringify(next)); setNotice('Draf latihan tersimpan di browser ini.'); setError('')
      if (isNew) onOpen(saved.id)
    } catch (problem) { showProblem(problem, 'Browser belum dapat menyimpan draf. Perubahanmu tetap ada di formulir.') }
  }
  const update = (id: string, values: Partial<ArcadeQuestionDraft>) => {
    setDraft((current) => current ? { ...current, questions: current.questions.map((q) => q.id === id ? { ...q, ...values } : q) } : current)
    setNotice('')
  }
  const move = (index: number, delta: number) => {
    if (!draft || index + delta < 0 || index + delta >= draft.questions.length) return
    const questions = [...draft.questions]
    ;[questions[index], questions[index + delta]] = [questions[index + delta], questions[index]]
    setDraft({ ...draft, questions })
  }
  const remove = async (id: string) => {
    if (!draft || draft.questions.length <= 1 || !await confirm({ title: 'Hapus soal Arcade?', message: 'Soal ini akan dikeluarkan dari draf paket.', confirmLabel: 'Hapus soal', danger: true })) return
    const index = draft.questions.findIndex(q => q.id === id)
    const questions = draft.questions.filter(q => q.id !== id)
    setDraft({ ...draft, questions }); setNotice('')
    selectQuestion(questions[Math.min(index, questions.length - 1)].id)
  }
  if (preview) return <ArcadeGame previewPack={preview} onExit={() => {
    setPreview(null)
    requestAnimationFrame(() => {
      const content = document.querySelector<HTMLElement>('.studio-body')
      if (content) content.scrollTop = previewScroll.current
      document.getElementById('arcade-preview-button')?.focus({ preventScroll: true })
    })
  }} />
  return <ArcadeAudioProvider silent><section className="studio-panel">
    <div className="studio-panel-heading"><h2>{isNew ? 'Paket Arcade baru' : 'Edit paket Arcade'}</h2><button type="button" className="studio-button" disabled={busy} onClick={() => { void requestNavigation(onExit) }}><Icon name="arrowLeft" />Daftar paket</button></div>
    <p className="studio-notice">{initialPack ? 'Simpan perubahan paket, lalu terbitkan versi baru. Pratinjau selalu berupa latihan.' : 'Simpan draf untuk melanjutkan di browser ini, atau simpan ke akun untuk menerbitkan. Pratinjau selalu berupa latihan.'}</p>
    {remote?.published_version && remote.status === 'published' && <div className="studio-notice"><p>Versi terbit: {remote.published_version}. Perubahan isi draf diterapkan setelah diterbitkan kembali.</p><a className="studio-button" href={'/?game=arcade&view=play&pack=' + encodeURIComponent(remote.id)}>Buka tantangan & leaderboard</a><div className="studio-field"><label htmlFor="arcade-share">Tautan tantangan</label><input id="arcade-share" readOnly value={window.location.origin + '/?game=arcade&view=play&pack=' + encodeURIComponent(remote.id)} onFocus={(event) => event.target.select()} /></div></div>}
    {audioBusy && <p className="studio-notice" role="status">Menyiapkan media soal…</p>}{error && <p className="studio-error" role="alert">{error}</p>}{notice && <p className="studio-notice" role="status">{notice}</p>}
    {draft && <form onSubmit={save} onChange={() => { setNotice(''); setError('') }} className="studio-editor-form" aria-busy={busy}>
      <fieldset disabled={busy || audioBusy || coverBusy} className="am-editor-fields">
      <div className="studio-field"><label htmlFor="arcade-pack-name">Nama paket</label><input id="arcade-pack-name" maxLength={120} minLength={3} required value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></div>
      {initialPack && <><div className="studio-field"><label htmlFor="arcade-subject">Mata pelajaran</label><input id="arcade-subject" required maxLength={64} value={subject} onChange={(event) => setSubject(event.target.value)} /></div><div className="studio-field"><label htmlFor="arcade-visibility">Akses tantangan</label><select id="arcade-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value as ArcadeVisibility)}><option value="unlisted">Melalui tautan</option><option value="public">Tampil di lobby publik</option><option value="private">Pribadi</option></select><p className="studio-help">Akses yang disimpan berlaku untuk tautan dan semua versi terbit.</p></div></>}
      <div className="studio-field"><label htmlFor="arcade-pack-description">Deskripsi</label><textarea id="arcade-pack-description" maxLength={500} rows={2} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></div>
      <ArcadeCoverEditor value={draft.cover} title={draft.title} count={draft.questions.length} disabled={busy} onBusy={setCoverBusy} onChange={(cover) => { setDraft((current) => current ? { ...current, cover } : current); setNotice('') }} />
      <ArcadeFlowFields draft={draft} onChange={setDraft} />
      <nav className="studio-question-picker" aria-label="Daftar soal Arcade"><h3>{draft.questions.length} dari maksimal 50 soal</h3><p className="studio-help">Pilih nomor soal untuk mengedit. Isian tetap ada ketika berpindah nomor; simpan paket setelah selesai.</p><ol>{draft.questions.map((q, i) => <li key={q.id}><button type="button" aria-label={`Buka soal ${i + 1} · ${QUESTION_LABELS[q.type]}`} aria-current={q.id === selectedId ? 'step' : undefined} onClick={() => selectQuestion(q.id)}><strong>{i + 1}</strong><span>{q.title}<small>{QUESTION_LABELS[q.type]}</small></span></button></li>)}</ol></nav>
      {draft.questions.map((q, index) => q.id !== selectedId ? null : <fieldset key={q.id} id="arcade-question-editor" tabIndex={-1} className="am-editor-question"><legend>Soal {index + 1} · {QUESTION_LABELS[q.type]}</legend>
        {draft.flow?.mode === 'staged' && <ArcadeStageFields q={q} index={index} seconds={draft.flow.seconds} update={values => update(q.id, values)} />}
        <ArcadeQuestionFields onAudioBusy={setAudioBusy} q={q} index={index} timed={!draft.flow || draft.flow.mode === 'learn'} update={(values) => update(q.id, values)} />
        <div className="studio-field"><label htmlFor={'explanation-' + q.id}>Pembahasan soal {index + 1} (opsional)</label><textarea id={'explanation-' + q.id} rows={2} maxLength={1000} value={q.explanation ?? ''} onChange={e => update(q.id, { explanation: e.target.value })} /><p className="studio-help">Belajar: tampil setelah soal. Sprint dan Per Babak: dibuka setelah putaran selesai.</p></div>
        <div className="am-actions"><button type="button" className="studio-button" disabled={index === 0} aria-label={`Naikkan soal ${index + 1}`} onClick={() => move(index, -1)}>Naik</button><button type="button" className="studio-button" disabled={index === draft.questions.length - 1} aria-label={`Turunkan soal ${index + 1}`} onClick={() => move(index, 1)}>Turun</button><button type="button" className="studio-button" disabled={draft.questions.length >= 50} aria-label={`Gandakan soal ${index + 1}`} onClick={() => { const id = crypto.randomUUID(); setDraft({ ...draft, questions: [...draft.questions.slice(0, index + 1), { ...q, id }, ...draft.questions.slice(index + 1)] }); selectQuestion(id) }}>Gandakan</button><button type="button" className="studio-button" disabled={draft.questions.length === 1} aria-label={`Hapus soal ${index + 1}`} onClick={() => { void remove(q.id) }}>Hapus</button></div>
      </fieldset>)}
      <div className="studio-field"><label htmlFor="arcade-new-type">Jenis soal baru</label><select id="arcade-new-type" value={newType} onChange={(event) => setNewType(event.target.value as QuestionType)}>{(Object.entries(QUESTION_LABELS) as [QuestionType, string][]).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></div>
      <button type="button" className="studio-button" disabled={draft.questions.length >= 50} onClick={() => { const q = { ...newArcadeQuestion(newType), title: `Tantangan ${draft.questions.length + 1}` }; setDraft({ ...draft, questions: [...draft.questions, q] }); selectQuestion(q.id) }}><Icon name="plus" />Tambah soal {QUESTION_LABELS[newType]}</button>
      <div className="studio-editor-actions studio-sticky-actions"><p className="studio-save-state" role="status">{busy ? 'Menyimpan paket…' : dirty ? 'Ada perubahan belum disimpan.' : initialPack ? 'Semua perubahan tersimpan di akun.' : 'Draf tersimpan di browser ini.'}</p><button type="submit" className="studio-button studio-button-primary" disabled={!dirty || busy || audioBusy || coverBusy}>{busy ? 'Menyimpan…' : initialPack ? 'Simpan perubahan ke akun' : 'Simpan draf latihan'}</button>{!initialPack && <button type="button" className="studio-button" disabled={busy || audioBusy || coverBusy} onClick={() => { void saveAccount() }}>Simpan ke akun</button>}{initialPack && <button type="button" className="studio-button" disabled={dirty || busy} onClick={() => { void publish() }}>{dirty ? 'Simpan sebelum menerbitkan' : remote?.status === 'archived' ? 'Terbitkan kembali' : 'Terbitkan tantangan'}</button>}<button id="arcade-preview-button" type="button" aria-label="Pratinjau putaran" disabled={busy || audioBusy || coverBusy} className="studio-button" onClick={() => { if (!draft) return; try { const pack = packOf(draft); previewScroll.current = document.querySelector<HTMLElement>('.studio-body')?.scrollTop ?? 0; setPreview(pack); setError('') } catch (problem) { showProblem(problem, 'Periksa isi paket.') } }}><Icon name="play" />Pratinjau</button></div>
      </fieldset>
    </form>}
  </section></ArcadeAudioProvider>
}
