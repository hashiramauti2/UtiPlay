import { useEffect, useState } from 'react'
import { labApi, labError, LAB_LABELS, LAB_DIFFICULTIES, type LabCatalog, type LabDifficulty, type LabPack, type LabPage, type LabTask } from '../services/language-lab-api'
import { PlayApiError } from '../services/play-api'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { useUi } from '../ui/UiContext'
import '../games/language-lab/language-lab.css'

type Props = { packId: string | null; onOpen: (id: string) => void; onExit: () => void }
export function LanguageLabStudio(props: Props) {
  return props.packId ? <LabEditor key={props.packId} {...props} /> : <LabPackList onOpen={props.onOpen} />
}
function LabPackList({ onOpen }: Pick<Props, 'onOpen'>) {
  const [data, setData] = useState<LabPage<Pick<LabPack, 'id' | 'title' | 'visibility' | 'revision'>> | null>(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [templates, setTemplates] = useState<LabCatalog[]>([])
  const [templateError, setTemplateError] = useState('')
  useEffect(() => {
    let active = true
    void labApi.catalog().then(value => { if (active) { setTemplates(value.data.filter(pack => pack.starter || pack.id === 'commands-prohibitions')); setTemplateError('') } }).catch(e => { if (active) setTemplateError(labError(e)) })
    return () => { active = false }
  }, [reload])
  useEffect(() => {
    let active = true
    void labApi.packs(page).then(v => { if (active) { setData(v); setError('') } }).catch(e => { if (active) setError(labError(e)) })
    return () => { active = false }
  }, [page, reload])
  return <section className="ll-editor"><div className="ll-heading"><div><h2>Materi SpeakQuest</h2><p className="ll-muted">Buat 1–5 level, masing-masing 1–12 latihan. Mulai dari salinan materi bawaan, lalu sesuaikan dengan kelasmu.</p></div><button className="ll-button ll-primary" onClick={() => onOpen('new')}>Salin paket contoh</button></div>
    <h3>Materi saya</h3>
    {error && <div className="ll-error" role="alert">{error}<button className="ll-button" onClick={() => setReload(v => v + 1)}>Coba lagi</button></div>}
    {!data && !error && <p role="status">Memuat materi…</p>}
    {data?.data.length === 0 && <div className="ll-empty"><h3>Siapkan latihan pertamamu.</h3><p>Mulai dari contoh Commands & Prohibitions, lalu sesuaikan dengan kelasmu.</p></div>}
    <div className="ll-my-packs">{data?.data.map(pack => <div className="ll-level" key={pack.id}><div className="ll-level-number">EN</div><div><h3>{pack.title}</h3><p>{pack.visibility === 'public' ? 'Terbit untuk siswa' : 'Draf pribadi'} · revisi {pack.revision}</p></div><button className="ll-button" onClick={() => onOpen(pack.id)} aria-label={'Edit ' + pack.title}>Edit materi</button></div>)}</div>
    {data && data.meta.last_page > 1 && <div className="ll-actions"><button className="ll-button" disabled={page <= 1} onClick={() => { setData(null); setPage(v => v - 1) }}>Sebelumnya</button><span>{page}/{data.meta.last_page}</span><button className="ll-button" disabled={page >= data.meta.last_page} onClick={() => { setData(null); setPage(v => v + 1) }}>Berikutnya</button></div>}
    <section className="ll-template-list" aria-label="Materi bawaan"><div className="ll-heading"><div><h3>Mulai dari materi siap pakai</h3><p className="ll-muted">Paket bawaan sudah bisa dimainkan siswa. Salin untuk membuat versi kelasmu sendiri.</p></div></div>
      {templateError && <p role="alert">{templateError}<button className="ll-button" onClick={() => setReload(v => v + 1)}>Muat ulang</button></p>}
      <div className="ll-catalog-grid">{templates.map(pack => <article className="ll-material" key={pack.id}><h3>{pack.title}</h3><p className="ll-muted">{pack.description}</p><p className="ll-muted">{LAB_DIFFICULTIES[pack.difficulty ?? 'dasar']} · {pack.levels.length} level · {pack.levels.reduce((sum, level) => sum + level.count, 0)} latihan</p><button className="ll-button" onClick={() => onOpen('new:' + pack.id)} aria-label={'Salin ' + pack.title}>Salin ke materi saya</button></article>)}</div>
    </section>
  </section>
}

function LabEditor({ packId, onExit }: Props) {
  const [pack, setPack] = useState<LabPack | null>(null)
  const [baseline, setBaseline] = useState('')
  const [levelIndex, setLevelIndex] = useState(0)
  const [taskIndex, setTaskIndex] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const { requestNavigation, confirm, leavePage } = useUi()
  useUnsavedChanges(pack !== null && JSON.stringify(pack) !== baseline)
  useEffect(() => {
    let active = true
    const copying = packId === 'new' || packId?.startsWith('new:')
    void labApi.edit(copying ? packId === 'new' ? 'commands-prohibitions' : packId!.slice(4) : packId!).then(value => {
      if (!active) return
      const loaded = copying || (value.starter && !value.can_edit) ? { ...value, id: '', edit_id: null, can_edit: true, starter: false, title: value.title + ' · kelas saya', visibility: 'private' as const } : value
      setPack(loaded); setBaseline(JSON.stringify(loaded)); setError('')
    }).catch(e => { if (active) setError(labError(e)) })
    return () => { active = false }
  }, [packId, reload])
  if (!pack) return <div className="ll-editor"><p role={error ? 'alert' : 'status'}>{error || 'Membuka editor…'}</p><button className="ll-button" onClick={() => setReload(v => v + 1)}>Muat ulang</button><button className="ll-button" onClick={onExit}>Daftar materi</button></div>
  const level = pack.levels[levelIndex]
  const task = level.tasks[taskIndex]
  const changeLevel = (title: string) => setPack({ ...pack, levels: pack.levels.map((v, i) => i === levelIndex ? { ...v, title } : v) })
  const changeTask = (value: Partial<LabTask>) => setPack({ ...pack, levels: pack.levels.map((v, i) => i === levelIndex ? { ...v, tasks: v.tasks.map((t, j) => j === taskIndex ? { ...t, ...value } : t) } : v) })
  const save = async (visibility: LabPack['visibility']) => {
    setBusy(true); setError(''); setMessage('')
    try {
      const saved = await labApi.save(pack, visibility)
      setPack(saved); setBaseline(JSON.stringify(saved))
      const url = new URL(window.location.href); url.searchParams.set('pack', saved.id); window.history.replaceState(window.history.state, '', url.pathname + url.search)
      setMessage(visibility === 'public' ? 'Materi terbit. Siswa dapat mulai berlatih.' : 'Draf tersimpan.')
    } catch (e) {
      setError(e instanceof PlayApiError && e.details ? Object.values(e.details).flat().join(' ') : labError(e))
    } finally { setBusy(false) }
  }
  const removeTask = async () => {
    if (!await confirm({ title: 'Hapus latihan?', message: 'Latihan ini dihapus dari materi yang sedang diedit. Riwayat sesi sebelumnya tetap tersedia.', confirmLabel: 'Hapus latihan' })) return
    setPack({ ...pack, levels: pack.levels.map((v, i) => i === levelIndex ? { ...v, tasks: v.tasks.filter((_, j) => j !== taskIndex) } : v) }); setTaskIndex(0)
  }
  const removeLevel = async () => {
    if (!await confirm({ title: 'Hapus level?', message: 'Semua latihan pada level ini dihapus dari materi yang sedang diedit.', confirmLabel: 'Hapus level' })) return
    setPack({ ...pack, levels: pack.levels.filter((_, i) => i !== levelIndex) }); setLevelIndex(0); setTaskIndex(0)
  }
  return <section className="ll-editor"><div className="ll-heading"><h2>{pack.id ? 'Edit materi' : 'Materi baru'}</h2><button className="ll-button" disabled={busy} onClick={() => { void requestNavigation(onExit) }}>Daftar materi</button></div>
    <div className="ll-note"><p>Penilaian membandingkan kata dengan jawaban dan variasi yang kamu tentukan. Isi respons percakapan yang singkat dan beri tahu siswa pilihan respons yang diterima. Perubahan isi membuat progres level baru; sesi lama tetap memakai materi saat sesi dimulai.</p></div>
    {error && <div className="ll-error" role="alert">{error}</div>}{message && <p role="status">{message}</p>}
    <fieldset disabled={busy}><legend>Identitas materi</legend><div className="ll-editor-grid"><label>Judul paket<input maxLength={160} value={pack.title} onChange={e => setPack({ ...pack, title: e.target.value })} /></label><label>Tingkat kesulitan<select value={pack.difficulty ?? 'dasar'} onChange={e => setPack({ ...pack, difficulty: e.target.value as LabDifficulty })}>{Object.entries(LAB_DIFFICULTIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label></div><label>Tujuan / deskripsi materi<textarea rows={2} maxLength={1000} value={pack.description} onChange={e => setPack({ ...pack, description: e.target.value })} /></label></fieldset>
    <fieldset disabled={busy}><legend>Level & latihan</legend><div className="ll-editor-grid"><label>Pilih level<select value={levelIndex} onChange={e => { setLevelIndex(Number(e.target.value)); setTaskIndex(0) }}>{pack.levels.map((v, i) => <option key={i} value={i}>{v.title}</option>)}</select></label><label>Nama level<input maxLength={100} value={level.title} onChange={e => changeLevel(e.target.value)} /></label></div>
      <div className="ll-actions"><button className="ll-button" disabled={pack.levels.length >= 5} onClick={() => { setPack({ ...pack, levels: [...pack.levels, { title: 'Level ' + (pack.levels.length + 1), tasks: [{ ...level.tasks[0] }] }] }); setLevelIndex(pack.levels.length); setTaskIndex(0) }}>Tambah level</button><button className="ll-button" disabled={pack.levels.length <= 1} onClick={() => { void removeLevel() }}>Hapus level ini</button></div>
      <label>Pilih latihan<select value={taskIndex} onChange={e => setTaskIndex(Number(e.target.value))}>{level.tasks.map((v, i) => <option key={i} value={i}>{i + 1}. {LAB_LABELS[v.kind]}</option>)}</select></label>
      <div className="ll-edit-task"><div className="ll-editor-grid"><label>Jenis latihan<select value={task.kind} onChange={e => changeTask({ kind: e.target.value as LabTask['kind'], choices: e.target.value === 'listen-choice' && task.choices.length === 0 ? ['Jawaban benar', 'Pengecoh'] : task.choices })}>{Object.entries(LAB_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label><label>Instruksi / konteks<textarea rows={3} maxLength={600} value={task.prompt} onChange={e => changeTask({ prompt: e.target.value })} /></label>
        <label>{task.kind === 'listen-choice' ? 'Teks yang dibacakan' : 'Contoh jawaban bahasa Inggris'}<textarea rows={2} maxLength={240} value={task.target} onChange={e => changeTask({ target: e.target.value })} /></label><label>Pembahasan<textarea rows={3} maxLength={800} value={task.explanation} onChange={e => changeTask({ explanation: e.target.value })} /></label>
        {task.kind === 'listen-choice' ? <label>Pilihan · satu per baris, jawaban benar pertama<textarea rows={5} value={task.choices.join('\n')} onChange={e => changeTask({ choices: e.target.value.split('\n') })} /></label> : <label>Variasi jawaban yang diterima · satu per baris<textarea rows={3} value={task.alternatives.join('\n')} onChange={e => changeTask({ alternatives: e.target.value ? e.target.value.split('\n') : [] })} /></label>}
      </div></div>
      <div className="ll-actions"><button className="ll-button" disabled={level.tasks.length >= 12} onClick={() => { setPack({ ...pack, levels: pack.levels.map((v, i) => i === levelIndex ? { ...v, tasks: [...v.tasks, { kind: 'speak-read', prompt: 'Ucapkan kalimat ini.', target: '', explanation: '', choices: [], alternatives: [] }] } : v) }); setTaskIndex(level.tasks.length) }}>Tambah latihan</button><button className="ll-button" disabled={level.tasks.length <= 1} onClick={() => { void removeTask() }}>Hapus latihan ini</button><span className="ll-muted">{level.tasks.length}/12 latihan di level ini</span></div>
    </fieldset><footer className="ll-editor-footer"><div className="ll-actions"><button className="ll-button" disabled={busy} onClick={() => { void save('private') }}>{busy ? 'Menyimpan…' : 'Simpan pribadi'}</button><button className="ll-button ll-primary" disabled={busy} onClick={() => { void save('public') }}>Simpan & terbitkan</button>
      {pack.id && <button className="ll-button" disabled={busy} onClick={() => { void requestNavigation(async () => { const run = await labApi.start(pack.id, 1, crypto.randomUUID()); leavePage('/?game=language-lab&run=' + encodeURIComponent(run.id)) }).catch(e => setError(labError(e))) }}>Coba level 1</button>}
      {pack.id && pack.visibility === 'public' && <a className="ll-button" href={'/?game=language-lab&pack=' + encodeURIComponent(pack.id)}>Tautan latihan siswa</a>}
    </div></footer>
  </section>
}
