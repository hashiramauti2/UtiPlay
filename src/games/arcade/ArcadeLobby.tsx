import { useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeCatalogPack } from '../../services/arcade-api'
import { playApi, playLoginUrl, type PlaySession } from '../../services/play-api'
import { StudioLink } from '../../auth/StudioLink'
import { Icon } from '../../ui/Icon'
import { ArcadeLeaderboard } from './ArcadeLeaderboard'
import { ArcadeSoundButton } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { QUESTION_LABELS } from './content'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover } from './covers'

export function ArcadeLobby({ selectedId, onStart, onPractice }: { selectedId?: string | null; onStart: (id: string) => void; onPractice: (sample: 'mixed' | 'words' | 'truth') => void }) {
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
  const [rankingMode, setRankingMode] = useState(false)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const leaderboard = useRef<HTMLDivElement>(null)
  const warmup = useRef<HTMLDetailsElement>(null)
  const showRanking = useRef(false)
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
  useEffect(() => {
    if (!selected) return
    const frame = requestAnimationFrame(() => {
      if (showRanking.current) leaderboard.current?.scrollIntoView({ block: 'start' })
      else { detailHeading.current?.focus({ preventScroll: true }); detailHeading.current?.scrollIntoView({ block: 'start' }) }
    })
    return () => cancelAnimationFrame(frame)
  }, [selected])
  const choose = (pack: ArcadeCatalogPack | null, ranking = false) => {
    showRanking.current = ranking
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
  return <div className="am-hub">
    <section className="am-hub-hero" aria-labelledby="am-hero-title">
      <img className="am-hub-hero-art" src="/assets/arcade/lobby-hero.webp" alt="" width="2172" height="724" fetchPriority="high" />
      <HeroAtmosphere />
      <div className="am-hub-width am-hero-inner">
        <div className="am-hero-copy">
          <span className="am-hero-eyebrow"><Icon name="game" />Arcade</span>
          <h1 id="am-hero-title">Main. Ulangi.<br /><span>Rebut Rekormu.<Icon name="crown" /></span></h1>
          <p>Satu paket, beragam permainan. Taklukkan timer dan temui namamu di papan peringkat.</p>
          <div className="am-hero-actions">
            <details className="am-warmup" ref={warmup} onKeyDown={(event) => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() } }}>
              <summary><Icon name="rocket" /><span>Coba dulu (Pemanasan)</span><Icon name="chevronDown" /></summary>
              <div className="am-warmup-menu"><strong>Langsung coba, tanpa akun</strong><button type="button" onClick={() => onPractice('mixed')}><Icon name="game" /><span>Arcade Campuran · 8 jenis<small>Delapan game, satu putaran seru.</small></span><Icon name="chevronRight" /></button><button type="button" onClick={() => onPractice('words')}><Icon name="grid" /><span>Jelajah Kata · 3 papan<small>Cari kata dan kejar tambahan waktu.</small></span><Icon name="chevronRight" /></button><button type="button" onClick={() => onPractice('truth')}><Icon name="check" /><span>Benar atau Salah<small>Tiga pernyataan, dua pilihan.</small></span><Icon name="chevronRight" /></button><p>Latihan tidak mencatat rekor peringkat.</p></div>
            </details>
            <StudioLink className="am-studio-link" href="/?view=studio&game=arcade"><Icon name="studio" />Studio Arcade</StudioLink>
          </div>
        </div>
      </div>
    </section>
    <div className="am-hub-width am-hub-content">
      {selected ? <>
        <button type="button" className="ui-button am-back-catalog" onClick={() => choose(null)}><Icon name="arrowLeft" />Semua tantangan</button>
        <section className="am-card am-pack-detail">
          <div className={`am-detail-cover am-challenge-${coverStyle(selected.cover ?? defaultArcadeCover(selected.id)).tone}`}><ArcadeCoverArt cover={selected.cover ?? defaultArcadeCover(selected.id)} /></div>
          <div><span className="ws-eyebrow">{selected.subject} · versi {selected.version}</span><h2 ref={detailHeading} tabIndex={-1}>{selected.title}</h2><p>{selected.description}</p><div className="am-tags"><span>{selected.questions_count} soal</span>{selected.types.map((type) => <span key={type}>{QUESTION_LABELS[type]}</span>)}</div><p>Waktu berjalan selama soal aktif, termasuk ketika tab ditutup atau koneksi terputus. Kamu bisa kembali ke putaran ini setelah memuat ulang.</p>
            {session?.status === 'active' ? <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => { void start() }}><Icon name="play" />{busy ? 'Menyiapkan putaran…' : 'Mulai tantangan'}</button> : session === null ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk untuk bermain dan mencatat rekor</a> : <p role="status">{session ? 'Akunmu belum dapat bermain. Periksa status akun.' : 'Menyiapkan akun…'} <button type="button" className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt((v) => v + 1) }}>Cek akun lagi</button></p>}
          </div>
        </section><div ref={leaderboard} className="am-leaderboard-anchor"><ArcadeLeaderboard key={selected.id} packId={selected.id} title={selected.title} version={selected.version} /></div>
      </> : <section id="am-challenges" aria-labelledby="am-challenges-title">
        <div className="am-catalog-heading"><div><h2 id="am-challenges-title"><span className="am-heading-bolt"><Icon name="bolt" /></span>{rankingMode ? 'Pilih Papan Peringkatmu' : 'Pilih Tantanganmu'}</h2><p>{rankingMode ? 'Setiap paket punya papan peringkat sendiri. Pilih dan temukan rivalmu!' : 'Paket dari guru, beragam permainan. Tantangan mana yang kamu taklukkan hari ini?'}</p></div><div className="am-catalog-tools"><button type="button" className="am-ranking-link" aria-pressed={rankingMode} onClick={() => { setRankingMode((value) => !value); audio.controls.playClick() }}><Icon name="trophy" />{rankingMode ? 'Kembali ke tantangan' : 'Lihat Papan Peringkat'}<Icon name="chevronRight" /></button><ArcadeSoundButton compact /></div></div>
        <div className="am-lobby-filters"><div className="am-catalog-search"><Icon name="search" /><label className="arcade-sr-only" htmlFor="arcade-search">Cari tantangan</label><input id="arcade-search" type="search" placeholder="Cari tantangan…" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} /></div><nav className="am-subjects" aria-label="Mata pelajaran">{['Semua', ...subjects.filter((value) => value !== 'Semua')].map((label) => <button key={label} type="button" aria-pressed={subject === label} onClick={() => { setSubject(label); setPage(1); setLoading(true); audio.controls.playClick() }}>{label}</button>)}</nav></div>
        {loading ? <div className="am-catalog-loading" role="status"><Icon name="spark" />Memuat tantangan…</div> : error ? <div className="am-card am-catalog-message"><Icon name="alert" /><p role="alert">{error}</p><button type="button" className="ui-button" onClick={() => { setLoading(true); setAttempt((v) => v + 1) }}>Coba lagi</button></div> : <>
          {!packs.length && <div className="am-catalog-message am-empty-catalog"><div className="am-empty-art"><ArcadeCoverArt cover={{ preset: 'controller' }} /></div><h3>{query || subject !== 'Semua' ? 'Tantangannya belum ketemu' : 'Tantangan berikutnya segera hadir!'}</h3><p>{query || subject !== 'Semua' ? 'Coba kata kunci atau mata pelajaran lain.' : 'Belum ada paket yang diterbitkan. Sambil menunggu, yuk coba pemanasan!'}</p>{!query && subject === 'Semua' && <button type="button" className="ui-button ui-button-primary" onClick={() => onPractice('mixed')}><Icon name="rocket" />Coba pemanasan</button>}</div>}
          <ul className="am-catalog" aria-label="Paket tantangan Arcade">{packs.map((pack, index) => <li key={pack.id} className={`am-challenge-card am-challenge-${coverStyle(pack.cover ?? defaultArcadeCover(pack.id)).tone}`}>
            <div className="am-challenge-art"><ArcadeCoverArt cover={pack.cover ?? defaultArcadeCover(pack.id)} /><span className="am-card-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><button type="button" className="am-card-ranking" aria-label={`Lihat leaderboard ${pack.title}`} title={`Papan peringkat ${pack.title}`} onClick={() => choose(pack, true)}><Icon name="trophy" /></button></div>
            <div className="am-challenge-body"><span className="am-card-subject">{pack.subject}</span><h3>{pack.title}</h3><p className="am-card-meta">{pack.questions_count} soal <span>·</span> {pack.types.length} jenis game</p>{pack.description && <p className="am-card-description">{pack.description}</p>}<button type="button" className="am-play-button" onClick={() => choose(pack, rankingMode)}><Icon name={rankingMode ? 'trophy' : 'play'} />{rankingMode ? 'Lihat peringkat' : 'Main Sekarang'}</button></div>
          </li>)}</ul>
          {lastPage > 1 && <nav className="am-actions am-pagination" aria-label="Halaman tantangan"><button type="button" className="ui-button" disabled={page === 1} onClick={() => { setPage((v) => v - 1); setLoading(true) }}>Sebelumnya</button><span>Halaman {page} / {lastPage}</span><button type="button" className="ui-button" disabled={page === lastPage} onClick={() => { setPage((v) => v + 1); setLoading(true) }}>Berikutnya</button></nav>}
        </>}
      </section>}
      {detailError && <p className="am-card" role="alert">{detailError}</p>}
      <section className="am-benefits" aria-label="Keseruan Arcade"><div><Icon name="trophy" /><p><strong>Kumpulkan poin</strong><span>Selesaikan tantangan dan naik peringkat.</span></p></div><div><Icon name="bolt" /><p><strong>Latih kemampuan</strong><span>Beragam soal, satu putaran penuh kejutan.</span></p></div><div><Icon name="star" /><p><strong>Bersaing dengan teman</strong><span>Siapa yang bisa merebut rekor tertinggi?</span></p></div></section>
      <a className="am-back-home" href="/#games"><Icon name="arrowLeft" />Jelajahi game lainnya</a>
    </div>
  </div>
}
