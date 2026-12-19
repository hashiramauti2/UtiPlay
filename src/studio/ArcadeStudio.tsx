import { ArcadeAudioProvider } from '../games/arcade/ArcadeAudio'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { ArcadeGame } from '../games/arcade/ArcadeGame'
import { ArcadeFridayPrizeCard } from '../games/arcade/ArcadeFridayPrize'
import { deleteArcadeDraft, loadArcadeDrafts, saveArcadeDraft, setArcadeDraftArchive } from '../games/arcade/drafts'
import { SAMPLE_MIXED_PACK, type ArcadePack } from '../games/arcade/engine'
import { draftOf, studioPackOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
import { DEFAULT_ARCADE_ASSESSMENT, DEFAULT_ARCADE_FLOW } from '../games/arcade/content'
import { ArcadeCloudList } from './ArcadeCloudList'
import { StudioArchiveActions } from './StudioArchiveActions'
import { ArcadeLibraryCard } from './ArcadeLibraryCard'
import { ArcadeEditorWorkspace, type ArcadeEditorStep } from './ArcadeEditorWorkspace'
import { ArcadePhonePreviewDialog } from './ArcadePhonePreviewDialog'
import { defaultArcadeCover } from '../games/arcade/covers'
import { fromLocalDateTimeInput, toLocalDateTimeInput } from '../games/arcade/access-schedule'
import { arcadeApi, arcadeReportPath, type ArcadeCloudPack, type ArcadePublishAction, type ArcadeVisibility } from '../services/arcade-api'
import { PlayApiError } from '../services/play-api'

type Props = { owner: string; packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void; navigation?: ReactNode }
function readPacks(owner: string) {
  try { return { packs: loadArcadeDrafts(owner), error: '' } }
  catch (error) { return { packs: [], error: error instanceof Error ? error.message : 'Draf belum dapat dibaca.' } }
}
export function ArcadeStudio(props: Props) {
  const [{ packs, error }, setList] = useState(() => readPacks(props.owner))
  const [archived, setArchived] = useState(false)
  const visibleDrafts = packs.filter(pack => !!pack.archived_at === archived)
  if (!props.canAuthor) return <section className="studio-panel"><h2>Mainkan Arcade</h2><p>Pembuatan paket tersedia untuk akun dengan akses Studio.</p><a className="studio-button" href="/?game=arcade&view=play">Coba latihan Arcade</a></section>
  if (props.packId?.startsWith('cloud:')) return <CloudEditor key={props.packId} {...props} />
  if (props.packId) return <ArcadeEditor key={props.packId} {...props} />
  return <section className="studio-panel arcade-library-panel">
    <div className="studio-panel-heading"><h2>Paket akun</h2><div className="am-actions"><a className="studio-button" href={arcadeReportPath()}><Icon name="trophy" />Laporan siswa</a><button type="button" className="studio-button studio-button-primary" aria-label="Buat paket Arcade" disabled={!!error} onClick={() => props.onOpen('new')}><Icon name="plus" />Buat paket</button><button type="button" className="studio-button" aria-label="Mulai dari paket campuran" disabled={!!error} onClick={() => props.onOpen('new-mixed')}>Contoh campuran</button></div></div>
    <ArcadeCloudList onOpen={props.onOpen} />
    <h3 className="al-local-heading">Draf di browser ini</h3>
    {error && <p className="studio-error" role="alert">{error} <button type="button" className="studio-button" onClick={() => setList(readPacks(props.owner))}>Coba lagi</button></p>}
    <div className="studio-archive-tabs" role="group" aria-label="Draf di browser">
      <button type="button" className="studio-button" aria-pressed={!archived} onClick={() => setArchived(false)}>Draf aktif</button>
      <button type="button" className="studio-button" aria-pressed={archived} onClick={() => setArchived(true)}>Arsip draf</button>
    </div>
    {!error && !visibleDrafts.length && <p className="studio-state">{archived ? 'Belum ada draf lokal di arsip.' : 'Belum ada draf lokal.'}</p>}
    <ul className="al-card-grid" aria-label="Draf Arcade di browser">{visibleDrafts.map(pack => <ArcadeLibraryCard
      key={pack.id} id={pack.id} title={pack.title} count={pack.questions.length} subject={'Revisi ' + pack.revision}
      cover={pack.cover} status={archived ? 'archived' : 'local'} badge={archived ? 'Arsip draf' : 'Draf di browser'}
      editLabel="Edit paket" onOpen={archived ? undefined : () => props.onOpen(pack.id)}
      menu={<>
        {!archived && pack.questions.length > 0 && <a href={'/?game=arcade&view=play&draft=' + encodeURIComponent(pack.id)}>Mainkan latihan</a>}
        <StudioArchiveActions title={pack.title} archived={archived} deleteMessage="akan dihapus permanen dari browser ini."
          onArchive={async value => setArcadeDraftArchive(props.owner, pack.id, value)}
          onDelete={async () => deleteArcadeDraft(props.owner, pack.id)} onChanged={() => setList(readPacks(props.owner))} />
      </>} />)}</ul>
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
  if (pack?.status === 'archived') return <section className="studio-panel"><h2>{pack.title}</h2><p>Pulihkan paket dari Arsip untuk mengeditnya.</p><button type="button" className="studio-button" onClick={props.onExit}>Daftar paket</button></section>
  return pack ? <ArcadeEditor {...props} initialPack={pack} /> : <section className="studio-panel"><h2>Memuat paket akun</h2>{error && <p role="alert">{error}</p>}<button type="button" className="studio-button" onClick={() => setAttempt((v) => v + 1)}>Coba lagi</button><button type="button" className="studio-button" onClick={props.onExit}>Daftar paket</button></section>
}

function ArcadeEditor({ owner, packId, onOpen, onExit, initialPack, navigation }: Props & { initialPack?: ArcadeCloudPack }) {
  const isNew = packId === 'new' || packId === 'new-mixed'
  const [initial] = useState(() => {
    try {
      const pack = initialPack ?? (isNew ? { id: crypto.randomUUID(), revision: 1, title: 'Paket Arcade baru', description: packId === 'new-mixed' ? SAMPLE_MIXED_PACK.description : '', flow: DEFAULT_ARCADE_FLOW, questions: packId === 'new-mixed' ? SAMPLE_MIXED_PACK.questions.map((q) => ({ ...q, id: crypto.randomUUID() })) : [] } : loadArcadeDrafts(owner).find((pack) => pack.id === packId && !pack.archived_at))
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
  const [phonePreview, setPhonePreview] = useState<{ pack: ArcadePack; label: string } | null>(null)
  const previewScroll = useRef(0)
  const previewCanvasScroll = useRef(0)
  const previewOrigin = useRef('arcade-preview-button')
  const [remote, setRemote] = useState(initialPack ?? null)
  const [subject, setSubject] = useState(initialPack?.subject ?? initial.draft?.subject ?? 'Umum')
  const [visibility, setVisibility] = useState<ArcadeVisibility>(initialPack?.visibility ?? 'unlisted')
  const [attemptLimit, setAttemptLimit] = useState<number | null>(initialPack?.attempt_limit ?? null)
  const [opensAtLocal, setOpensAtLocal] = useState(() => toLocalDateTimeInput(initialPack?.opens_at))
  const [closesAtLocal, setClosesAtLocal] = useState(() => toLocalDateTimeInput(initialPack?.closes_at))
  const [isLocked, setIsLocked] = useState(!!initialPack?.is_locked)
  const [fridayPrizeDate, setFridayPrizeDate] = useState(initialPack?.friday_prize_date ?? null)
  const [metaBaseline, setMetaBaseline] = useState(JSON.stringify([subject, visibility, attemptLimit, opensAtLocal, closesAtLocal, isLocked, fridayPrizeDate]))
  const [busy, setBusy] = useState(false)
  const [bankPreviewBusy, setBankPreviewBusy] = useState(false)
  const [coverBusy, setCoverBusy] = useState(false)
  const [audioBusy, setAudioBusy] = useState(false)
  const mounted = useRef(true)
  const bankDrawKey = useRef(initial.draft?.assessment?.bank_draw?.length ? JSON.stringify(initial.draft.question_banks ?? []) : '')
  const bankDrawInFlight = useRef('')
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    if (step !== 'review' || !draft || draft.flow?.mode !== 'assessment' || !draft.question_banks?.length || !draft.assessment) return
    const key = JSON.stringify(draft.question_banks)
    if (bankDrawKey.current === key && draft.assessment.bank_draw?.length) return
    if (bankDrawInFlight.current === key) return
    if (draft.assessment.bank_draw?.length) {
      // The reviewed draw belongs to a previous quota selection; clear it and fetch the new one.
      bankDrawKey.current = ''
      setDraft((current) => current?.assessment ? { ...current, assessment: { ...current.assessment, bank_draw: undefined } } : current)
      return
    }
    bankDrawInFlight.current = key
    setBankPreviewBusy(true)
    setError('')
    void arcadeApi.previewBankDraw(draft.question_banks)
      .then((questions) => {
        if (!mounted.current) return
        bankDrawKey.current = key
        setDraft((current) => current?.flow?.mode === 'assessment' && JSON.stringify(current.question_banks) === key
          ? { ...current, assessment: { ...current.assessment!, bank_draw: questions } }
          : current)
      })
      .catch((problem) => {
        if (mounted.current) setError(problem instanceof Error ? problem.message : 'Set soal tinjauan belum dapat dimuat.')
      })
      .finally(() => {
        if (bankDrawInFlight.current === key) bankDrawInFlight.current = ''
        if (mounted.current) setBankPreviewBusy(false)
      })
  }, [step, draft])
  const standalone = draft?.flow?.mode === 'assessment' && draft.assessment?.standalone_remedial === true
  const dirty = !!draft && (isNew || audioBusy || coverBusy || JSON.stringify(draft) !== baseline || JSON.stringify([subject, visibility, attemptLimit, opensAtLocal, closesAtLocal, isLocked, fridayPrizeDate]) !== metaBaseline)
  const { requestNavigation, confirm } = useUi()
  useUnsavedChanges(dirty)
  const selectQuestion = (id: string) => {
    setStep('questions')
    setSelectedId(id)
    requestAnimationFrame(() => {
      const editor = document.getElementById('arcade-question-editor') ?? document.getElementById('arcade-first-question')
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
    else if (/Tambahkan minimal satu soal|Bank Soal|jumlah soal yang diambil/i.test(message) || Object.keys(details ?? {}).some(key => key.startsWith('question_banks'))) setStep('questions')
    else if (/Asesmen|Nilai ketuntasan|kelas peserta|Pilih siswa|nilai ujian asal|Pembahasan/i.test(message) || details && Object.keys(details).some(key => key.startsWith('assessment'))) setStep('information')
    else if (/Paket harus|Periksa mode|mata pelajaran|cover|deskripsi|batas|jadwal|jam berakhir|jam mulai/i.test(message) || details && Object.keys(details).some(key => /^(title|subject|description|visibility|flow|cover|attempt_limit|opens_at|closes_at|friday_prize_date)(\.|$)/.test(key))) setStep('information')
    setError(message)
    requestAnimationFrame(() => document.getElementById('arcade-editor-form')?.scrollIntoView({ block: 'start', behavior: 'instant' }))
  }
  const saveAccount = async () => {
    if (!draft || busy || audioBusy || coverBusy) return
    setBusy(true); setError('')
    try {
      if (!subject.trim() || subject.length > 64) throw new Error('Isi mata pelajaran, maksimal 64 karakter.')
      const prizeDate = draft.flow?.mode === 'sprint' ? fridayPrizeDate : null
      const opensIso = prizeDate ? null : fromLocalDateTimeInput(opensAtLocal)
      const closesIso = prizeDate ? null : fromLocalDateTimeInput(closesAtLocal)
      if (opensIso && closesIso && new Date(closesIso).getTime() <= new Date(opensIso).getTime()) throw new Error('Jam berakhir harus lebih lambat daripada jam mulai.')
      const isAssessment = draft.flow?.mode === 'assessment'
      const savedVisibility = isAssessment ? 'private' : prizeDate ? 'school_students' : visibility
      const saved = await arcadeApi.save(remote?.id ?? null, studioPackOf(draft, !!initialPack || !!draft.archived_questions?.length), subject, savedVisibility, remote?.revision, { attempt_limit: standalone ? 3 : attemptLimit, opens_at: opensIso, closes_at: closesIso, is_locked: isLocked, friday_prize_date: prizeDate })
      if (!mounted.current) return
      const next = draftOf(saved)
      const nextOpens = toLocalDateTimeInput(saved.opens_at)
      const nextCloses = toLocalDateTimeInput(saved.closes_at)
      const nextLimit = saved.attempt_limit ?? null
      const nextLocked = !!saved.is_locked
      setRemote(saved); setDraft(next); setBaseline(JSON.stringify(next))
      bankDrawKey.current = next.assessment?.bank_draw?.length ? JSON.stringify(next.question_banks ?? []) : ''
      setVisibility(saved.visibility)
      setAttemptLimit(nextLimit); setOpensAtLocal(nextOpens); setClosesAtLocal(nextCloses); setIsLocked(nextLocked)
      setFridayPrizeDate(saved.friday_prize_date ?? null)
      setMetaBaseline(JSON.stringify([subject, saved.visibility, nextLimit, nextOpens, nextCloses, nextLocked, saved.friday_prize_date ?? null]))
      setNotice('Paket tersimpan di akun. Terbitkan ketika siap dimainkan siswa.')
      if (!initialPack) onOpen('cloud:' + saved.id)
    } catch (problem) { if (mounted.current) showProblem(problem, 'Paket belum dapat disimpan ke akun. Perubahan tetap ada di formulir.') }
    finally { if (mounted.current) setBusy(false) }
  }
  const duplicateForPublic = async () => {
    if (!remote || busy || audioBusy || coverBusy) return
    const extraWarning = dirty ? ' Perubahan yang belum disimpan tidak ikut tersalin.' : ''
    if (!await confirm({
      title: 'Duplikasi jadi paket umum baru?',
      message: `Salinan baru dari “${remote.title}” akan dibuat sebagai draf publik tanpa batas percobaan dan tanpa jadwal, sehingga nilai lama tetap terpisah.${extraWarning}`,
      confirmLabel: 'Duplikasi paket',
      cancelLabel: 'Batal',
    })) return
    setBusy(true); setError('')
    try {
      const copy = await arcadeApi.duplicate(remote.id, { visibility: 'public' })
      if (!mounted.current) return
      onOpen('cloud:' + copy.id)
    } catch (problem) {
      if (mounted.current) showProblem(problem, 'Paket belum dapat diduplikasi.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  const publish = async (action: ArcadePublishAction = 'publish') => {
    if (!remote || dirty || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      const saved = await arcadeApi.publish(remote.id, remote.revision, action)
      if (!mounted.current) return
      setRemote(saved)
      if (action === 'merge_previous') {
        setNotice('Rekor kedua versi sekarang tampil di satu leaderboard.')
      } else if (action === 'correction') {
        setNotice('Koreksi terbit. Versi dan leaderboard tetap sama.')
      } else {
        setNotice('Tantangan terbit sebagai versi ' + saved.published_version + '. Tautan sudah bisa dibagikan.')
      }
    } catch (problem) { if (mounted.current) showProblem(problem, 'Paket belum dapat diterbitkan.') }
    finally { if (mounted.current) setBusy(false) }
  }
  const save = (event: FormEvent) => {
    event.preventDefault()
    if (busy || audioBusy || coverBusy) return
    if (initialPack || draft?.question_banks || fridayPrizeDate || standalone) { void saveAccount(); return }
    if (!draft) return
    try {
      const saved = saveArcadeDraft(owner, { ...studioPackOf(draft, !isNew || !!draft.archived_questions?.length), subject })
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
  const archiveQuestion = (id: string) => {
    if (!draft || locked) return
    const index = draft.questions.findIndex(question => question.id === id)
    const question = draft.questions[index]
    if (!question) return
    const archive = draft.archived_questions ?? []
    if (archive.length >= 50) {
      setError('Arsip sudah berisi 50 soal. Pulihkan atau hapus soal dari arsip terlebih dahulu.')
      return
    }
    const questions = draft.questions.filter(item => item.id !== id)
    setDraft({ ...draft, questions, archived_questions: [...archive, question] })
    setNotice('Soal dipindahkan ke arsip. Simpan paket untuk menyimpan perubahan.')
    selectQuestion(questions[Math.min(index, questions.length - 1)]?.id ?? '')
  }
  const restorePreviewFocus = () => {
    requestAnimationFrame(() => {
      const content = document.querySelector<HTMLElement>('.studio-body')
      if (content) content.scrollTop = previewScroll.current
      const canvas = document.querySelector<HTMLElement>('.arcade-canvas-scroll')
      if (canvas) canvas.scrollTop = previewCanvasScroll.current
      document.getElementById(previewOrigin.current)?.focus({ preventScroll: true })
    })
  }
  const openPreview = async (questionId?: string, mode: 'fullscreen' | 'phone' = 'fullscreen') => {
    if (!draft || busy || audioBusy || coverBusy || bankPreviewBusy) return
    const index = questionId ? draft.questions.findIndex(q => q.id === questionId) : -1
    try {
      let source = draft
      if (index >= 0) {
        const question = draft.questions[index]
        const stage = draft.questions.slice(0, index + 1).reverse().find(q => q.stageStart) ?? draft.questions[0]
        source = { ...draft, title: draft.title.trim().length >= 3 ? draft.title : 'Pratinjau soal', questions: [{ ...question, ...(draft.flow?.mode === 'staged' ? { stageStart: true, stageSeconds: stage.stageSeconds ?? draft.flow.seconds } : {}) }] }
      }
      if (source.flow?.mode === 'assessment' && !source.assessment?.classrooms?.length) {
        source = { ...source, assessment: { ...DEFAULT_ARCADE_ASSESSMENT, ...(source.assessment ?? {}), classrooms: [{ id: 'preview', name: 'Pratinjau' }] } }
      }
      const sourcePack = studioPackOf(source, false, { preview: true })
      if (sourcePack.question_banks) setBankPreviewBusy(true)
      const pack = sourcePack.question_banks
        ? { ...sourcePack, questions: await arcadeApi.previewBankDraw(sourcePack.question_banks) }
        : sourcePack
      if (!mounted.current) return
      previewScroll.current = document.querySelector<HTMLElement>('.studio-body')?.scrollTop ?? 0
      previewCanvasScroll.current = document.querySelector<HTMLElement>('.arcade-canvas-scroll')?.scrollTop ?? 0
      previewOrigin.current = index >= 0 ? (mode === 'phone' ? 'arcade-question-phone-preview' : 'arcade-question-preview') : 'arcade-preview-button'
      setError('')
      if (mode === 'phone') {
        setPhonePreview({ pack, label: index >= 0 ? `Pratinjau HP · Soal ${index + 1}` : 'Pratinjau HP' })
        return
      }
      setPreview(pack)
    } catch (problem) {
      const mapped = index >= 0 && problem instanceof Error ? new Error(problem.message.replace(/^Periksa soal 1:/, `Periksa soal ${index + 1}:`)) : problem
      if (mounted.current) showProblem(mapped, 'Periksa isi paket.')
    } finally {
      if (mounted.current && draft.question_banks) setBankPreviewBusy(false)
    }
  }
  if (preview) return <ArcadeGame previewPack={preview} previewAttemptLimit={preview.assessment?.standalone_remedial ? 3 : attemptLimit} onExit={() => {
    setPreview(null)
    restorePreviewFocus()
  }} />
  const locked = busy || audioBusy || coverBusy || bankPreviewBusy
  const publishDisabled = dirty || locked || (!draft?.questions.length && !draft?.question_banks)
  const saveLabel = busy ? 'Menyimpan…' : initialPack ? 'Simpan perubahan ke akun' : draft?.question_banks || fridayPrizeDate || standalone ? 'Simpan ke akun' : 'Simpan draf latihan'
  return <ArcadeAudioProvider silent><section className="studio-panel arcade-editor" data-step={step}>
    <header className="arcade-commandbar">
      <div className="arcade-commandbar-identity">{navigation}<button type="button" className="studio-button arcade-exit-editor" aria-label="Daftar paket" title="Daftar paket" disabled={busy} onClick={() => { void requestNavigation(onExit) }}><Icon name="arrowLeft" /></button><div><span className="arcade-editor-eyebrow">UTIPLAY / ARCADE</span><h2 title={draft?.title}>{draft?.title || 'Paket Arcade'}</h2></div></div>
      <div className="arcade-editor-actions"><button id="arcade-preview-button" type="button" aria-label={draft?.flow?.mode === 'assessment' ? 'Pratinjau asesmen' : 'Pratinjau putaran'} disabled={locked || !draft} className="studio-button" onClick={() => { void openPreview() }}><Icon name="play" /><span>{draft?.flow?.mode === 'assessment' ? 'Pratinjau Asesmen' : 'Pratinjau'}</span></button>{!initialPack && !draft?.question_banks && !fridayPrizeDate && !draft?.assessment?.standalone_remedial && <button type="button" className="studio-button" aria-label="Simpan ke akun" disabled={locked || !draft} onClick={() => { void saveAccount() }}><Icon name="user" /><span>Ke akun</span></button>}<button type="submit" form="arcade-editor-form" aria-label={saveLabel} className="studio-button studio-button-primary" disabled={!dirty || locked}>{busy ? 'Menyimpan…' : 'Simpan'}</button>{initialPack && step === 'review' && !(remote?.friday_prize_date && remote.published_version) && <button type="button" className="studio-button arcade-publish-button" disabled={publishDisabled} onClick={() => { void publish() }}>{dirty ? 'Simpan sebelum menerbitkan' : remote?.can_publish_correction ? 'Terbitkan versi baru' : 'Terbitkan tantangan'}</button>}</div>
      <p className="studio-save-state arcade-save-state" role="status">{busy ? 'Menyimpan paket…' : bankPreviewBusy ? 'Menyiapkan soal pratinjau…' : audioBusy || coverBusy ? 'Menyiapkan media…' : dirty ? 'Ada perubahan belum disimpan.' : initialPack ? 'Semua perubahan tersimpan di akun.' : 'Draf tersimpan di browser ini.'}</p>
    </header>
    {draft && <form id="arcade-editor-form" noValidate onSubmit={save} onChange={() => { setNotice(''); setError('') }} className="studio-editor-form" aria-busy={locked}>
      <fieldset disabled={locked} className="am-editor-fields">
      <ArcadeEditorWorkspace draft={draft} onChange={setDraft} step={step} onStep={setStep} selectedId={selectedId} onSelect={selectQuestion} update={update} move={move} archiveQuestion={archiveQuestion} subject={subject} onSubject={setSubject} visibility={visibility} onVisibility={setVisibility} attemptLimit={attemptLimit} onAttemptLimit={setAttemptLimit} opensAtLocal={opensAtLocal} onOpensAtLocal={setOpensAtLocal} closesAtLocal={closesAtLocal} onClosesAtLocal={setClosesAtLocal} isLocked={isLocked} onIsLocked={setIsLocked} fridayPrizeDate={fridayPrizeDate} onFridayPrizeDate={setFridayPrizeDate} onDuplicatePublic={remote ? () => { void duplicateForPublic() } : undefined} remote={remote} busy={locked} publishDisabled={publishDisabled} onPublish={(action) => { void publish(action) }} onCoverBusy={setCoverBusy} onAudioBusy={setAudioBusy} onProblem={showProblem} onPreview={(id) => { void openPreview(id, 'fullscreen') }} onPhonePreview={(id) => { void openPreview(id, 'phone') }} feedback={<>{audioBusy && <p className="studio-notice" role="status">Menyiapkan media soal…</p>}{error && <p className="studio-error" role="alert">{error}</p>}{notice && <p className="studio-notice" role="status">{notice}</p>}</>} />
      </fieldset>
    </form>}
    {step === 'review' && remote?.status === 'published' && remote.friday_prize_date && <ArcadeFridayPrizeCard key={remote.id} packId={remote.id} date={remote.friday_prize_date} manage />}
    {!draft && error && <p className="studio-error" role="alert">{error}</p>}
    {phonePreview && <ArcadePhonePreviewDialog pack={phonePreview.pack} title={phonePreview.label} onClose={() => { setPhonePreview(null); restorePreviewFocus() }} />}
  </section></ArcadeAudioProvider>
}
