import { useEffect, useRef, useState, type FormEvent } from 'react'
import { playApi, PlayApiError, type WordSearchPack, type WordSearchPackInput, type WordSearchPackList } from '../services/play-api'
import { DIFFICULTIES, parseCustomWords, type Difficulty } from '../games/word-search/engine'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { useUnsavedChanges } from '../ui/use-unsaved-changes'
import { WordSearchPreview } from './WordSearchPreview'

type Props = { packId: string | null; canAuthor: boolean; onOpen: (id: string) => void; onExit: () => void }
type Draft = Omit<WordSearchPackInput, 'words'> & { words: string }
const EMPTY: Draft = { name: '', description: '', subject: 'Bahasa Inggris', grade_level: '', difficulty: 'easy', words: '' }
const playUrl = (id: string) => `/?game=cari-kata&view=play&pack=${encodeURIComponent(id)}`

function errorMessage(error: unknown): string {
  if (error instanceof PlayApiError && error.details) {
    const detail = Object.values(error.details).flat()[0]
    if (detail) return detail
  }
  return error instanceof Error ? error.message : 'Paket belum bisa dimuat. Coba lagi.'
}

export function WordSearchStudio({ packId, canAuthor, onOpen, onExit }: Props) {
  if (!canAuthor) return <section className="studio-panel"><h2>Main Cari Kata</h2><p>Pembuatan paket di Studio tersedia untuk guru. Kamu bisa langsung bermain dengan tema yang tersedia.</p><a className="studio-button studio-button-primary" href="/?game=cari-kata&view=play">Main Cari Kata<Icon name="play" /></a></section>
  return packId ? <WordSearchEditor packId={packId} onOpen={onOpen} onExit={onExit} /> : <WordSearchList onOpen={onOpen} />
}

function WordSearchList({ onOpen }: { onOpen: (id: string) => void }) {
  const { confirm } = useUi()
  const [result, setResult] = useState<WordSearchPackList | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)
  useEffect(() => { const timer = window.setTimeout(() => { setQuery(search.trim()); setPage(1) }, 300); return () => clearTimeout(timer) }, [search])
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void playApi.wordSearchPacks(query, page).then((data) => { if (active) setResult(data) }).catch((problem) => { if (active) { setResult(null); setError(errorMessage(problem)) } }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [query, page, attempt])

  const remove = async (pack: WordSearchPackList['data'][number]) => {
    if (!await confirm({ title: 'Hapus paket Cari Kata?', message: `Paket “${pack.name}” dan daftar katanya akan dihapus permanen.`, confirmLabel: 'Hapus paket', danger: true })) return
    setRemoving(pack.id)
    setError('')
    try { await playApi.deleteWordSearchPack(pack.id); setPage(1); setAttempt((value) => value + 1) } catch (problem) { setError(errorMessage(problem)) } finally { setRemoving(null) }
  }

  return <>
    <section className="studio-panel search-studio-intro"><div><h2>Paket kosakatamu</h2><p>Buat daftar kata bahasa Inggris atau materi lainnya. Paket tersimpan di akunmu dan bisa dibuka kembali dari perangkat lain.</p></div><button type="button" className="studio-button studio-button-primary" onClick={() => onOpen('new')}><Icon name="plus" />Buat paket Cari Kata</button></section>
    <div className="studio-field search-studio-filter"><label htmlFor="search-pack-query">Cari paket</label><input id="search-pack-query" type="search" maxLength={120} placeholder="Nama paket atau mata pelajaran" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
    {loading && <p className="studio-state" role="status">Memuat paket Cari Kata…</p>}
    {error && <div className="studio-error" role="alert"><p>{error}</p><button type="button" className="studio-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button></div>}
    {!loading && !error && !result?.data.length && <p className="studio-state">{query ? 'Tidak ada paket yang cocok.' : 'Belum ada paket Cari Kata. Buat paket pertamamu, misalnya English — Fruits.'}</p>}
    {!loading && <ul className="studio-pack-list">{result?.data.map((pack) => <li className="studio-pack-card" key={pack.id}><div className="studio-pack-main"><span className="studio-status">Pribadi · Tersimpan</span><h3>{pack.name}</h3>{pack.description && <p className="studio-pack-description">{pack.description}</p>}<p className="studio-pack-meta">{pack.words_count} kata · {pack.subject || 'Tanpa mata pelajaran'}{pack.grade_level ? ` · Kelas ${pack.grade_level}` : ''} · {DIFFICULTIES[pack.difficulty].label}</p></div><div className="studio-pack-actions"><button type="button" className="studio-button" onClick={() => onOpen(pack.id)}>Buka editor</button><a className="studio-button studio-button-primary" href={playUrl(pack.id)}><Icon name="play" />Mainkan paket</a><button type="button" className="studio-button" disabled={removing !== null} onClick={() => { void remove(pack) }}>{removing === pack.id ? 'Menghapus…' : 'Hapus'}</button></div></li>)}</ul>}
    {result && result.meta.last_page > 1 && <nav className="search-studio-pagination" aria-label="Halaman paket Cari Kata"><button type="button" className="studio-button" disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>Sebelumnya</button><span>{result.meta.current_page} / {result.meta.last_page}</span><button type="button" className="studio-button" disabled={loading || page >= result.meta.last_page} onClick={() => setPage((value) => value + 1)}>Berikutnya</button></nav>}
  </>
}

function WordSearchEditor({ packId, onOpen, onExit }: { packId: string; onOpen: (id: string) => void; onExit: () => void }) {
  const { requestNavigation } = useUi()
  const [pack, setPack] = useState<WordSearchPack | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [saved, setSaved] = useState(JSON.stringify(EMPTY))
  const [loading, setLoading] = useState(packId !== 'new')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(true)
  const dirty = JSON.stringify(draft) !== saved
  useUnsavedChanges(dirty)

  useEffect(() => {
    mounted.current = true
    let active = true
    if (packId !== 'new') {
      setLoading(true)
      setError('')
      void playApi.wordSearchPack(packId).then((data) => {
        if (!active) return
        const value = { name: data.name, description: data.description ?? '', subject: data.subject ?? '', grade_level: data.grade_level ?? '', difficulty: data.difficulty, words: data.words.join('\n') }
        setPack(data); setDraft(value); setSaved(JSON.stringify(value))
      }).catch((problem) => { if (active) setError(errorMessage(problem)) }).finally(() => { if (active) setLoading(false) })
    }
    return () => { active = false; mounted.current = false }
  }, [packId, attempt])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setError(''); setNotice('')
    let input: WordSearchPackInput
    try {
      if (draft.name.trim().length < 3) throw new Error('Nama paket minimal 3 karakter.')
      input = { name: draft.name.trim(), description: draft.description?.trim() || null, subject: draft.subject?.trim() || null, grade_level: draft.grade_level?.trim() || null, difficulty: draft.difficulty, words: parseCustomWords(draft.words, DIFFICULTIES[draft.difficulty].size) }
    } catch (problem) { setError(errorMessage(problem)); return }
    setSaving(true)
    try {
      const data = await playApi.saveWordSearchPack(packId === 'new' ? null : packId, input)
      if (!mounted.current) return
      setPack(data); setSaved(JSON.stringify(draft)); setNotice('Paket tersimpan ke akunmu. Siap dimainkan!')
      if (packId === 'new') onOpen(data.id)
    } catch (problem) { if (mounted.current) setError(errorMessage(problem)) } finally { if (mounted.current) setSaving(false) }
  }
  const config = DIFFICULTIES[draft.difficulty]
  return <section className="studio-editor" aria-label="Editor Cari Kata">
    <div className="studio-editor-head"><div><h2>{packId === 'new' ? 'Paket Cari Kata baru' : pack?.name ?? 'Paket Cari Kata'}</h2><p className="studio-pack-meta">Paket pribadi · {dirty ? 'Ada perubahan belum disimpan' : pack ? 'Tersimpan di akunmu' : 'Isi kata, lalu simpan paket'}</p></div><button type="button" className="studio-button" disabled={saving} onClick={() => { void requestNavigation(onExit) }}><Icon name="arrowLeft" />Daftar paket</button></div>
    {loading ? <p className="studio-state" role="status">Memuat editor…</p> : packId !== 'new' && !pack ? <div className="studio-error" role="alert"><p>{error}</p><button type="button" className="studio-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button></div> : <form className="studio-panel search-studio-form" onChange={() => { setNotice(''); setError('') }} onSubmit={(event) => { void save(event) }}>
      <fieldset disabled={saving} className="search-studio-fields">
        <div className="studio-field"><label htmlFor="search-pack-name">Nama paket</label><input id="search-pack-name" required minLength={3} maxLength={120} placeholder="Contoh: English — Fruits" value={draft.name} onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setNotice('') }} /></div>
        <div className="studio-field-row"><div className="studio-field"><label htmlFor="search-pack-subject">Mata pelajaran</label><input id="search-pack-subject" maxLength={64} value={draft.subject ?? ''} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} /></div><div className="studio-field"><label htmlFor="search-pack-grade">Kelas</label><input id="search-pack-grade" maxLength={32} placeholder="Contoh: VIII" value={draft.grade_level ?? ''} onChange={(event) => setDraft({ ...draft, grade_level: event.target.value })} /></div></div>
        <div className="studio-field"><label htmlFor="search-pack-description">Deskripsi (opsional)</label><textarea id="search-pack-description" maxLength={500} rows={2} value={draft.description ?? ''} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></div>
        <div className="studio-field"><label htmlFor="search-pack-difficulty">Tingkat kesulitan</label><select id="search-pack-difficulty" value={draft.difficulty} onChange={(event) => setDraft({ ...draft, difficulty: event.target.value as Difficulty })}>{(Object.keys(DIFFICULTIES) as Difficulty[]).map((key) => <option key={key} value={key}>{DIFFICULTIES[key].label} · {DIFFICULTIES[key].size} × {DIFFICULTIES[key].size}</option>)}</select></div>
        <div className="studio-field"><label htmlFor="search-pack-words">Daftar kata</label><textarea id="search-pack-words" rows={8} maxLength={2000} required placeholder={'apple\nbanana\norange\ngrape'} aria-describedby="search-pack-words-help" value={draft.words} onChange={(event) => setDraft({ ...draft, words: event.target.value })} /><p id="search-pack-words-help" className="studio-pack-meta">Masukkan 3–{config.size} kata, masing-masing 2–{config.size} huruf. Satu kata per baris atau pisahkan dengan koma. Spasi dan tanda hubung tidak masuk papan. Pilih tingkat lebih tinggi jika kata lebih panjang.</p></div>
        <WordSearchPreview words={draft.words} difficulty={draft.difficulty} />
      </fieldset>
      {error && <p className="studio-error" role="alert">{error}</p>}{notice && <p className="studio-notice" role="status">{notice}</p>}
      <div className="studio-editor-actions"><button type="submit" className="studio-button studio-button-primary" disabled={saving || (!!pack && !dirty)}>{saving ? 'Menyimpan…' : 'Simpan paket'}</button>{pack && !dirty && <a className="studio-button" href={playUrl(pack.id)}><Icon name="play" />Mainkan paket</a>}{pack && dirty && <p className="studio-pack-meta">Simpan perubahan sebelum memainkan paket.</p>}</div>
    </form>}
  </section>
}
