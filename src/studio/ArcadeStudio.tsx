import { ArcadeAudioProvider } from '../games/arcade/ArcadeAudio'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { ArcadeGame } from '../games/arcade/ArcadeGame'
import { deleteArcadeDraft, loadArcadeDrafts, saveArcadeDraft } from '../games/arcade/drafts'
import { SAMPLE_ARCADE_PACK, SAMPLE_MIXED_PACK, type ArcadePack } from '../games/arcade/engine'
import { draftOf, packOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
import { DEFAULT_ARCADE_FLOW } from '../games/arcade/content'
import { ArcadeCloudList } from './ArcadeCloudList'
import { ArcadeEditorWorkspace, type ArcadeEditorStep } from './ArcadeEditorWorkspace'
import { defaultArcadeCover } from '../games/arcade/covers'
import { arcadeApi, type ArcadeCloudPack, type ArcadeVisibility } from '../services/arcade-api'
import { PlayApiError } from '../services/play-api'

type Props = { owner: string; packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void; navigation?: ReactNode }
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

function ArcadeEditor({ owner, packId, onOpen, onExit, initialPack, navigation }: Props & { initialPack?: ArcadeCloudPack }) {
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
  const [step, setStep] = useState<ArcadeEditorStep>('information')
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.draft))
  const [error, setError] = useState(initial.error)
  const [notice, setNotice] = useState('')
  const [preview, setPreview] = useState<ArcadePack | null>(null)
  const previewScroll = useRef(0)
  const previewCanvasScroll = useRef(0)
  const previewOrigin = useRef('arcade-preview-button')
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
    setStep('questions')
    setSelectedId(id)
    requestAnimationFrame(() => {
      const editor = document.getElementById('arcade-question-editor')
      editor?.focus({ preventScroll: true })
      document.getElementById('arcade-editor-form')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }
  const showProblem = (problem: unknown, fallback: string) => {
    const details = problem instanceof PlayApiError ? problem.details : undefined
    const message = details ? Object.values(details).flat()[0] ?? fallback : problem instanceof Error ? problem.message : fallback
    const index = /Periksa soal (\d+)/.exec(message)
    const apiIndex = details && Object.keys(details).map(key => /^questions\.(\d+)/.exec(key)).find(Boolean)
    const questionIndex = index ? Number(index[1]) - 1 : apiIndex ? Number(apiIndex[1]) : -1
    if (draft?.questions[questionIndex]) selectQuestion(draft.questions[questionIndex].id)
    else if (/Paket harus|Periksa mode|mata pelajaran|cover|deskripsi/i.test(message) || details && Object.keys(details).some(key => /^(title|subject|description|visibility|flow|cover)(\.|$)/.test(key))) setStep('information')
    setError(message)
    requestAnimationFrame(() => document.getElementById('arcade-editor-form')?.scrollIntoView({ block: 'start', behavior: 'instant' }))
  }
  const saveAccount = async () => {
    if (!draft || busy || audioBusy || coverBusy) return
    setBusy(true); setError('')
    try {
      if (!subject.trim() || subject.length > 64) throw new Error('Isi mata pelajaran, maksimal 64 karakter.')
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
  const openPreview = (questionId?: string) => {
    if (!draft || busy || audioBusy || coverBusy) return
    const index = questionId ? draft.questions.findIndex(q => q.id === questionId) : -1
    try {
      let source = draft
      if (index >= 0) {
        const question = draft.questions[index]
        const stage = draft.questions.slice(0, index + 1).reverse().find(q => q.stageStart) ?? draft.questions[0]
        source = { ...draft, title: draft.title.trim().length >= 3 ? draft.title : 'Pratinjau soal', questions: [{ ...question, ...(draft.flow?.mode === 'staged' ? { stageStart: true, stageSeconds: stage.stageSeconds ?? draft.flow.seconds } : {}) }] }
      }
      const pack = packOf(source)
      previewScroll.current = document.querySelector<HTMLElement>('.studio-body')?.scrollTop ?? 0
      previewCanvasScroll.current = document.querySelector<HTMLElement>('.arcade-canvas-scroll')?.scrollTop ?? 0
      previewOrigin.current = index >= 0 ? 'arcade-question-preview' : 'arcade-preview-button'
      setPreview(pack); setError('')
    } catch (problem) {
      const mapped = index >= 0 && problem instanceof Error ? new Error(problem.message.replace(/^Periksa soal 1:/, `Periksa soal ${index + 1}:`)) : problem
      showProblem(mapped, 'Periksa isi paket.')
    }
  }
  if (preview) return <ArcadeGame previewPack={preview} onExit={() => {
    setPreview(null)
    requestAnimationFrame(() => {
      const content = document.querySelector<HTMLElement>('.studio-body')
      if (content) content.scrollTop = previewScroll.current
      const canvas = document.querySelector<HTMLElement>('.arcade-canvas-scroll')
      if (canvas) canvas.scrollTop = previewCanvasScroll.current
      document.getElementById(previewOrigin.current)?.focus({ preventScroll: true })
    })
  }} />
  const locked = busy || audioBusy || coverBusy
  const saveLabel = busy ? 'Menyimpan…' : initialPack ? 'Simpan perubahan ke akun' : 'Simpan draf latihan'
  return <ArcadeAudioProvider silent><section className="studio-panel arcade-editor" data-step={step}>
    <header className="arcade-commandbar">
      <div className="arcade-commandbar-identity">{navigation}<button type="button" className="studio-button arcade-exit-editor" aria-label="Daftar paket" title="Daftar paket" disabled={busy} onClick={() => { void requestNavigation(onExit) }}><Icon name="arrowLeft" /></button><div><span className="arcade-editor-eyebrow">UTIPLAY / ARCADE</span><h2 title={draft?.title}>{draft?.title || 'Paket Arcade'}</h2></div></div>
      <div className="arcade-editor-actions"><button id="arcade-preview-button" type="button" aria-label="Pratinjau putaran" disabled={locked || !draft} className="studio-button" onClick={() => openPreview()}><Icon name="play" /><span>Pratinjau</span></button>{!initialPack && <button type="button" className="studio-button" aria-label="Simpan ke akun" disabled={locked || !draft} onClick={() => { void saveAccount() }}><Icon name="user" /><span>Ke akun</span></button>}<button type="submit" form="arcade-editor-form" aria-label={saveLabel} className="studio-button studio-button-primary" disabled={!dirty || locked}>{busy ? 'Menyimpan…' : 'Simpan'}</button>{initialPack && step === 'review' && <button type="button" className="studio-button arcade-publish-button" disabled={dirty || locked} onClick={() => { void publish() }}>{dirty ? 'Simpan sebelum menerbitkan' : remote?.status === 'archived' ? 'Terbitkan kembali' : 'Terbitkan tantangan'}</button>}</div>
      <p className="studio-save-state arcade-save-state" role="status">{busy ? 'Menyimpan paket…' : audioBusy || coverBusy ? 'Menyiapkan media…' : dirty ? 'Ada perubahan belum disimpan.' : initialPack ? 'Semua perubahan tersimpan di akun.' : 'Draf tersimpan di browser ini.'}</p>
    </header>
    {draft && <form id="arcade-editor-form" noValidate onSubmit={save} onChange={() => { setNotice(''); setError('') }} className="studio-editor-form" aria-busy={locked}>
      <fieldset disabled={locked} className="am-editor-fields">
      <ArcadeEditorWorkspace draft={draft} onChange={setDraft} step={step} onStep={setStep} selectedId={selectedId} onSelect={selectQuestion} update={update} move={move} remove={remove} subject={subject} onSubject={setSubject} visibility={visibility} onVisibility={setVisibility} remote={remote} busy={locked} onCoverBusy={setCoverBusy} onAudioBusy={setAudioBusy} onProblem={showProblem} onPreview={openPreview} feedback={<>{audioBusy && <p className="studio-notice" role="status">Menyiapkan media soal…</p>}{error && <p className="studio-error" role="alert">{error}</p>}{notice && <p className="studio-notice" role="status">{notice}</p>}</>} />
      </fieldset>
    </form>}
    {!draft && error && <p className="studio-error" role="alert">{error}</p>}
  </section></ArcadeAudioProvider>
}
