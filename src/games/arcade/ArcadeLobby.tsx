import { useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeCatalogPack } from '../../services/arcade-api'
import { playApi, playLoginUrl, type PlaySession } from '../../services/play-api'
import { StudioLink } from '../../auth/StudioLink'
import { Icon } from '../../ui/Icon'
import { ArcadeLeaderboard } from './ArcadeLeaderboard'
import { ArcadeSoundButton } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { QUESTION_LABELS } from './content'

export function ArcadeLobby({ selectedId, onStart, onPractice }: { selectedId?: string | null; onStart: (id: string) => void; onPractice: (sample: 'mixed' | 'words') => void }) {
  const [packs, setPacks] = useState<ArcadeCatalogPack[]>([])
  const [selected, setSelected] = useState<ArcadeCatalogPack | null>(null)
  const [session, setSession] = useState<PlaySession | null | undefined>(undefined)
  const [subject, setSubject] = useState('Semua')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [subjects, setSubjects] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const requestId = useRef(crypto.randomUUID())
  const audio = useArcadeAudio()
  useEffect(() => { audio.controls.lobby() }, [audio.controls])
  useEffect(() => { let active = true; void playApi.session().then((value) => { if (active) setSession(value) }).catch(() => { if (active) setSession(undefined) }); return () => { active = false } }, [attempt])
  useEffect(() => {
    let active = true
    void arcadeApi.catalog(page, subject === 'Semua' ? '' : subject, query).then((value) => { if (active) { setPacks(value.data); setLastPage(value.meta.last_page); setSubjects(value.meta.subjects ?? []); setLoading(false); setError('') } }).catch(() => { if (active) { setLoading(false); setError('Daftar tantangan belum dapat dimuat. Periksa koneksi lalu coba lagi.') } })
    return () => { active = false }
  }, [page, attempt, subject, query])
  useEffect(() => { const timer = window.setTimeout(() => { setQuery(search); setPage(1) }, 250); return () => window.clearTimeout(timer) }, [search])
  useEffect(() => {
    if (!selectedId) return
    let active = true
    void arcadeApi.catalogPack(selectedId).then((pack) => { if (active) setSelected(pack) }).catch(() => { if (active) setDetailError('Tantangan tidak tersedia atau belum diterbitkan untuk akunmu.') })
    return () => { active = false }
  }, [selectedId, attempt])
  const choose = (pack: ArcadeCatalogPack | null) => {
    audio.controls.playClick(); setSelected(pack); setDetailError('')
    const url = new URL(window.location.href)
    if (pack) url.searchParams.set('pack', pack.id)
    else url.searchParams.delete('pack')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    requestId.current = crypto.randomUUID()
  }
  const start = async () => {
    if (!selected || busy) return
    setBusy(true); setDetailError('')
    try { const run = await arcadeApi.createRun(selected.id, requestId.current, selected.version); audio.controls.playStart(); onStart(run.id) }
    catch (problem) { setDetailError(problem instanceof Error ? problem.message : 'Putaran belum dapat dimulai.') }
    finally { setBusy(false) }
  }
  const visible = packs
  return <>
    <div className="am-topline"><span className="am-practice"><Icon name="game" />UtiPlay Arcade</span><div className="am-actions"><ArcadeSoundButton /><StudioLink className="ui-button" href="/?view=studio&game=arcade"><Icon name="studio" />Studio Arcade</StudioLink></div></div>
    <section className="am-lobby-hero"><div><span className="ws-eyebrow">Main. Ulangi. Rebut rekormu.</span><h1>Pilih tantanganmu.</h1><p>Satu paket, beragam permainan. Taklukkan timer dan temui namamu di papan peringkat.</p></div><span className="am-lobby-emblem" aria-hidden="true"><Icon name="game" /></span></section>
    {selected ? <>
      <button type="button" className="ui-button" onClick={() => choose(null)}><Icon name="arrowLeft" />Semua tantangan</button>
      <section className="am-card am-pack-detail"><span className="ws-eyebrow">{selected.subject} · versi {selected.version}</span><h2>{selected.title}</h2><p>{selected.description}</p><div className="am-tags"><span>{selected.questions_count} soal</span>{selected.types.map((type) => <span key={type}>{QUESTION_LABELS[type]}</span>)}</div><p>Waktu berjalan selama soal aktif, termasuk ketika tab ditutup atau koneksi terputus. Kamu bisa kembali ke putaran ini setelah memuat ulang.</p>
        {session?.status === 'active' ? <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => { void start() }}><Icon name="play" />{busy ? 'Menyiapkan putaran…' : 'Mulai tantangan'}</button> : session === null ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk untuk bermain dan mencatat rekor</a> : <p role="status">{session ? 'Akunmu belum dapat bermain. Periksa status akun.' : 'Menyiapkan akun…'} <button type="button" className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt((v) => v + 1) }}>Cek akun lagi</button></p>}
      </section><ArcadeLeaderboard key={selected.id} packId={selected.id} title={selected.title} version={selected.version} />
    </> : <>
      <div className="am-lobby-filters"><div className="studio-field"><label htmlFor="arcade-search">Cari tantangan</label><input id="arcade-search" type="search" placeholder="Nama paket tantangan" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} /></div><nav className="am-subjects" aria-label="Mata pelajaran">{['Semua', ...subjects.filter((value) => value !== 'Semua')].map((label) => <button key={label} type="button" className="ui-button" aria-pressed={subject === label} onClick={() => { setSubject(label); setPage(1); setLoading(true); audio.controls.playClick() }}>{label}</button>)}</nav></div>
      {loading ? <p role="status">Memuat tantangan…</p> : error ? <div className="am-card"><p role="alert">{error}</p><button type="button" className="ui-button" onClick={() => setAttempt((v) => v + 1)}>Coba lagi</button></div> : <>
        {!visible.length && <p className="am-empty">{query || subject !== 'Semua' ? 'Belum ada tantangan yang cocok dengan pencarianmu.' : 'Belum ada tantangan terbit. Sambil menunggu, coba paket latihan di bawah.'}</p>}
        <ul className="am-catalog">{visible.map((pack) => <li key={pack.id} className="am-card am-challenge-card"><span className="am-catalog-icon" aria-hidden="true"><Icon name="game" /></span><div><span className="ws-eyebrow">{pack.subject}</span><h2>{pack.title}</h2><p>{pack.questions_count} soal · {pack.types.length} jenis game · v{pack.version}</p><p>{pack.description}</p></div><div className="am-actions"><button type="button" className="ui-button ui-button-primary" onClick={() => choose(pack)}>Pilih tantangan</button><button type="button" className="ui-button" onClick={() => choose(pack)}>Lihat leaderboard</button></div></li>)}</ul>
        {lastPage > 1 && <nav className="am-actions" aria-label="Halaman tantangan"><button type="button" className="ui-button" disabled={page === 1} onClick={() => { setPage((v) => v - 1); setLoading(true) }}>Sebelumnya</button><span>Halaman {page} / {lastPage}</span><button type="button" className="ui-button" disabled={page === lastPage} onClick={() => { setPage((v) => v + 1); setLoading(true) }}>Berikutnya</button></nav>}
      </>}
    </>}
    {detailError && <p className="am-card" role="alert">{detailError}</p>}
    <section className="am-practice-shelf"><span className="ws-eyebrow">Coba tanpa akun</span><h2>Pemanasan dulu?</h2><p>Paket latihan tidak mencatat rekor leaderboard.</p><div className="am-actions"><button type="button" className="ui-button" onClick={() => onPractice('mixed')}>Arcade Campuran · 8 jenis</button><button type="button" className="ui-button" onClick={() => onPractice('words')}>Jelajah Kata · 3 papan</button></div></section>
  </>
}
