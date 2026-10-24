import { ARCADE_PRACTICE_PACKS, ARCADE_TYPE_PRACTICES, FLOW_LABELS, practicePackLabel, type ArcadePracticeSample } from './content'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeCatalogPack } from '../../services/arcade-api'
import { playApi, playLoginUrl, type PlaySession } from '../../services/play-api'
import { StudioLink } from '../../auth/StudioLink'
import { Icon } from '../../ui/Icon'
import { ArcadeLeaderboard, ArcadeRecordBadge } from './ArcadeLeaderboard'
import { useArcadeRanking } from './use-arcade-ranking'
import { ArcadeStage } from './ArcadeStage'
import { GameDialog } from '../shared/GameDialog'
import { ArcadeSoundButton } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { QUESTION_LABELS } from './content'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { coverStyle, defaultArcadeCover } from './covers'
import { ArcadeArenaPicker } from './ArcadeArenaPicker'
import { ARCADE_ARENAS, arenaDuration, readArcadeCatalogFilters, type ArcadeArena } from './arena'

export function ArcadeLobby({ selectedId, onStart, onPractice }: { selectedId?: string | null; onStart: (id: string) => void; onPractice: (sample: ArcadePracticeSample) => void }) {
  const [initialFilters] = useState(() => readArcadeCatalogFilters(window.location.search))
  const [packs, setPacks] = useState<ArcadeCatalogPack[]>([])
  const [selected, setSelected] = useState<ArcadeCatalogPack | null>(null)
  const [session, setSession] = useState<PlaySession | null | undefined>(undefined)
  const [mode, setMode] = useState<ArcadeArena>(initialFilters.mode)
  const [subject, setSubject] = useState(initialFilters.subject)
  const [search, setSearch] = useState(initialFilters.search)
  const [query, setQuery] = useState(initialFilters.search)
  const [subjects, setSubjects] = useState<string[]>([])
  const [page, setPage] = useState(initialFilters.page)
  const [lastPage, setLastPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const catalogOrigin = useRef({ top: 0, packId: '', ranking: false })
  const restoreCatalog = useRef(false)
  const warmup = useRef<HTMLDetailsElement>(null)
  const [popup, setPopup] = useState<'ranking' | 'info' | null>(null)
  const ranking = useArcadeRanking(selected?.id, selected?.version)
  const requestId = useRef(crypto.randomUUID())
  const startId = useRef(crypto.randomUUID())
  const audio = useArcadeAudio()
  useEffect(() => { audio.controls.lobby() }, [audio.controls])
  useEffect(() => { let active = true; void playApi.session().then((value) => { if (active) setSession(value) }).catch(() => { if (active) setSession(undefined) }); return () => { active = false } }, [attempt])
  useEffect(() => {
    let active = true
    void arcadeApi.catalog(page, subject === 'Semua' ? '' : subject, query, mode === 'all' ? '' : mode).then((value) => { if (active) { setPacks(value.data); setLastPage(value.meta.last_page); setSubjects(value.meta.subjects ?? []); setLoading(false); setError('') } }).catch(() => { if (active) { setLoading(false); setError('Daftar tantangan belum dapat dimuat. Periksa koneksi lalu coba lagi.') } })
    return () => { active = false }
  }, [page, attempt, subject, query, mode])
  useEffect(() => { if (search === query) return; const timer = window.setTimeout(() => { setQuery(search); setPage(1); setLoading(true) }, 250); return () => window.clearTimeout(timer) }, [search, query])
  useEffect(() => {
    const url = new URL(window.location.href)
    for (const [key, value] of Object.entries({ mode: mode === 'all' ? '' : mode, subject: subject === 'Semua' ? '' : subject, search: query, page: page > 1 ? String(page) : '' })) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }, [mode, subject, query, page])
  useEffect(() => {
    if (!selectedId) return
    let active = true
    void arcadeApi.catalogPack(selectedId).then((pack) => { if (active) setSelected(pack) }).catch(() => { if (active) setDetailError('Tantangan tidak tersedia atau belum diterbitkan untuk akunmu.') })
    return () => { active = false }
  }, [selectedId, attempt])
  useEffect(() => {
    if (!selected) return
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('dialog[open]')) detailHeading.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [selected])
  useLayoutEffect(() => {
    if (selected || !restoreCatalog.current) return
    restoreCatalog.current = false
    const shell = document.querySelector<HTMLElement>('.am-hub-shell')
    if (!shell) return
    shell.scrollTop = catalogOrigin.current.top
    shell.querySelector<HTMLElement>(`[data-arcade-pack="${CSS.escape(catalogOrigin.current.packId)}"] ${catalogOrigin.current.ranking ? '.am-card-ranking' : '.am-play-button'}`)?.focus({ preventScroll: true })
  }, [selected])
  const choose = (pack: ArcadeCatalogPack | null, ranking = false) => {
    if (pack) catalogOrigin.current = { top: document.querySelector('.am-hub-shell')?.scrollTop ?? 0, packId: pack.id, ranking }
    else restoreCatalog.current = true
    setPopup(ranking ? 'ranking' : null)
    audio.controls.playClick(); setSelected(pack); setDetailError('')
    const url = new URL(window.location.href)
    if (pack) url.searchParams.set('pack', pack.id)
    else url.searchParams.delete('pack')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    requestId.current = crypto.randomUUID()
    startId.current = crypto.randomUUID()
  }
  const start = async () => {
    if (!selected || busy) return
    setBusy(true); setDetailError('')
    try {
      const run = await arcadeApi.createRun(selected.id, requestId.current, selected.version)
      // A failed start can be resumed safely from the saved ready run.
      if (run.phase === 'ready') {
        try { await arcadeApi.command(run, 'start', startId.current) }
        catch { onStart(run.id); return }
      }
      audio.controls.playStart(); onStart(run.id)
    }
    catch (problem) { setDetailError(problem instanceof Error ? problem.message : 'Putaran belum dapat dimulai.') }
    finally { setBusy(false) }
  }
  const filtered = !!query || subject !== 'Semua' || mode !== 'all'
  if (selected) return <ArcadeStage onBack={() => choose(null)}>
    <section className={`am-launch${selected.title.length > 70 ? ' am-launch-long-title' : ''}`} aria-label="Siap bermain">
      <div className={`am-launch-art am-challenge-${coverStyle(selected.cover ?? defaultArcadeCover(selected.id)).tone}`} aria-hidden="true"><span className="am-art-orbit" /><ArcadeCoverArt cover={selected.cover ?? defaultArcadeCover(selected.id)} /><span className="am-art-spark am-art-spark-one"><Icon name="spark" /></span><span className="am-art-spark am-art-spark-two"><Icon name="bolt" /></span></div>
      <div className="am-launch-copy">
        <span className="am-stage-eyebrow">{selected.subject} <span>·</span> {selected.questions_count} soal{selected.flow ? ' · ' + FLOW_LABELS[selected.flow.mode] : ''}</span>
        <h1 ref={detailHeading} tabIndex={-1}>{selected.title}</h1>
        <ArcadeRecordBadge state={ranking} onClick={() => setPopup('ranking')} />
        <div className="am-launch-actions">
          {session?.status === 'active' ? <button type="button" className="am-launch-play" disabled={busy} onClick={() => { void start() }}><Icon name="play" />{busy ? 'Menyiapkan…' : 'Mainkan'}</button> : session === null ? <a className="am-launch-play" href={playLoginUrl()}><Icon name="play" />Masuk & mainkan</a> : <div className="am-account-state"><p role="status">{session ? 'Akunmu belum dapat bermain.' : 'Menyiapkan akun…'}</p><button type="button" className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt((v) => v + 1) }}>Cek akun lagi</button></div>}
          <button type="button" className="am-stage-secondary" onClick={() => setPopup('ranking')} aria-haspopup="dialog"><Icon name="trophy" />Leaderboard</button>
          <button type="button" className="am-stage-help ws-icon-button" aria-label="Info dan cara main" title="Info dan cara main" aria-haspopup="dialog" onClick={() => setPopup('info')}><Icon name="help" /></button>
        </div>
        {detailError && <p className="am-stage-error" role="alert">{detailError}</p>}
      </div>
    </section>
    {popup === 'ranking' && <GameDialog title="Leaderboard" onClose={() => setPopup(null)}><ArcadeLeaderboard state={ranking} title={selected.title} /></GameDialog>}
    {popup === 'info' && <GameDialog title="Info dan cara main" onClose={() => setPopup(null)}><h3>{selected.title}</h3><p>{selected.description}</p><div className="am-tags"><span>{selected.questions_count} soal{selected.flow ? ' · ' + FLOW_LABELS[selected.flow.mode] : ''}</span>{selected.types.map((type) => <span key={type}>{QUESTION_LABELS[type]}</span>)}</div><p>Tekan Mainkan untuk memulai. Waktu berjalan selama soal aktif, termasuk saat pindah tab atau koneksi terputus. Progres putaran tersimpan dan bisa dilanjutkan setelah memuat ulang.</p><p>{selected.flow && selected.flow.mode !== 'learn' ? `${FLOW_LABELS[selected.flow.mode]}: ${selected.flow.seconds} detik ${selected.flow.mode === 'sprint' ? 'total' : 'per babak'}. Setiap 3 soal tuntas memberi +${selected.flow.bonusSeconds} detik, maksimal +${selected.flow.bonusCapSeconds} detik. Pembahasan dibuka setelah selesai.` : 'Jawaban dan pembahasan tampil setiap selesai soal.'}</p><p>Kejar poin tertinggi dan rebut posisi di leaderboard versi {selected.version}.</p></GameDialog>}
  </ArcadeStage>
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
              <div className="am-warmup-menu"><strong>Langsung coba, tanpa akun</strong>{ARCADE_PRACTICE_PACKS.map((sample) => <button key={sample.key} type="button" onClick={() => onPractice(sample.key)}><Icon name={sample.key === 'mixed' ? 'game' : 'grid'} /><span>{practicePackLabel(sample.pack)}<small>{sample.caption}</small></span><Icon name="chevronRight" /></button>)}<p>Latihan tidak mencatat rekor peringkat.</p></div>
            </details>
            <StudioLink className="am-studio-link" href="/?view=studio&game=arcade"><Icon name="studio" />Studio Arcade</StudioLink>
          </div>
        </div>
      </div>
    </section>
    <div className="am-hub-width am-hub-content">
      <section className="am-type-discovery" aria-labelledby="am-types-title">
        <div className="am-catalog-heading"><div><h2 id="am-types-title">Pilih jenis permainan</h2><p>Coba satu jenis tanpa akun. Campurkan berbagai jenis dalam paketmu sendiri di Studio.</p></div><button type="button" className="ui-button" onClick={() => onPractice('mixed')}><Icon name="game" />Latihan campuran</button></div>
        <div className="am-type-grid" role="group" aria-label="Latihan per jenis permainan">{ARCADE_TYPE_PRACTICES.map(sample => <button key={sample.key} type="button" onClick={() => onPractice(sample.key)} aria-label={`Latihan ${QUESTION_LABELS[sample.key]}`}><Icon name={sample.key === 'word-search' ? 'search' : sample.key === 'scramble' ? 'layers' : sample.key === 'audio-quiz' ? 'volume' : 'game'} /><span>{QUESTION_LABELS[sample.key]}</span><Icon name="chevronRight" /></button>)}</div>
        <a className="am-standalone-link" href="/?game=cari-kata&view=play"><Icon name="arrowRight" />Buka Cari Kata mandiri</a>
      </section>
      <section id="am-challenges" aria-labelledby="am-challenges-title">
        <div className="am-catalog-heading"><div><h2 id="am-challenges-title"><span className="am-heading-bolt"><Icon name="bolt" /></span>Pilih Tantanganmu</h2><p>Paket dari guru, beragam permainan. Tantangan mana yang kamu taklukkan hari ini?</p></div><div className="am-catalog-tools"><ArcadeSoundButton compact /></div></div>
        <ArcadeArenaPicker value={mode} onChange={value => { setMode(value); setPage(1); setLoading(true); audio.controls.playClick() }} />
        <div className="am-lobby-filters"><div className="am-catalog-search"><Icon name="search" /><label className="arcade-sr-only" htmlFor="arcade-search">Cari tantangan</label><input id="arcade-search" type="search" placeholder="Cari tantangan…" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} /></div><nav className="am-subjects" aria-label="Mata pelajaran">{['Semua', ...subjects.filter((value) => value !== 'Semua')].map((label) => <button key={label} type="button" aria-pressed={subject === label} onClick={() => { if (subject !== label) { setSubject(label); setPage(1); setLoading(true); audio.controls.playClick() } }}>{label}</button>)}</nav></div>
        {loading ? <div className="am-catalog-loading" role="status"><Icon name="spark" />Memuat tantangan…</div> : error ? <div className="am-card am-catalog-message"><Icon name="alert" /><p role="alert">{error}</p><button type="button" className="ui-button" onClick={() => { setLoading(true); setAttempt((v) => v + 1) }}>Coba lagi</button></div> : <>
          {!packs.length && <div className="am-catalog-message am-empty-catalog"><div className="am-empty-art"><ArcadeCoverArt cover={{ preset: 'controller' }} /></div><h3>{filtered ? 'Tantangannya belum ketemu' : 'Tantangan berikutnya segera hadir!'}</h3><p>{filtered ? 'Coba arena, kata kunci, atau mata pelajaran lain.' : 'Belum ada paket yang diterbitkan. Sambil menunggu, yuk coba pemanasan!'}</p>{filtered ? <button type="button" className="ui-button am-filter-reset" onClick={() => { setMode('all'); setSubject('Semua'); setSearch(''); setQuery(''); setPage(1); setLoading(true) }}>Reset filter</button> : <button type="button" className="ui-button ui-button-primary" onClick={() => onPractice('mixed')}><Icon name="rocket" />Coba pemanasan</button>}</div>}
          <ul key={[mode, subject, query, page].join(':')} className="am-catalog am-arena-catalog" aria-label="Paket tantangan Arcade">{packs.map((pack, index) => <li key={pack.id} data-arcade-pack={pack.id} className={`am-challenge-card am-challenge-${coverStyle(pack.cover ?? defaultArcadeCover(pack.id)).tone}`}>
            <div className="am-challenge-art"><ArcadeCoverArt cover={pack.cover ?? defaultArcadeCover(pack.id)} /><span className="am-card-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><button type="button" className="am-card-ranking" aria-label={`Lihat leaderboard ${pack.title}`} title={`Papan peringkat ${pack.title}`} onClick={() => choose(pack, true)}><Icon name="trophy" /></button></div>
            <div className="am-challenge-body"><span className="am-card-subject">{pack.subject}</span><h3>{pack.title}</h3><span className={`am-mode-badge am-arena-${pack.flow?.mode ?? 'learn'}`}><Icon name={ARCADE_ARENAS.find(arena => arena.id === (pack.flow?.mode ?? 'learn'))!.icon} />{FLOW_LABELS[pack.flow?.mode ?? 'learn']}</span><span className="am-card-duration">{arenaDuration(pack.flow)}</span><p className="am-card-meta">{pack.questions_count} soal <span>·</span> {pack.types.length} jenis game</p>{pack.description && <p className="am-card-description">{pack.description}</p>}<button type="button" className="am-play-button" onClick={() => choose(pack)}><Icon name="play" />Main Sekarang</button></div>
          </li>)}</ul>
          {lastPage > 1 && <nav className="am-actions am-pagination" aria-label="Halaman tantangan"><button type="button" className="ui-button" disabled={page === 1} onClick={() => { setPage((v) => v - 1); setLoading(true) }}>Sebelumnya</button><span>Halaman {page} / {lastPage}</span><button type="button" className="ui-button" disabled={page === lastPage} onClick={() => { setPage((v) => v + 1); setLoading(true) }}>Berikutnya</button></nav>}
        </>}
      </section>
      {detailError && <p className="am-card" role="alert">{detailError}</p>}
      <section className="am-benefits" aria-label="Keseruan Arcade"><div><Icon name="trophy" /><p><strong>Kumpulkan poin</strong><span>Selesaikan tantangan dan naik peringkat.</span></p></div><div><Icon name="bolt" /><p><strong>Latih kemampuan</strong><span>Beragam soal, satu putaran penuh kejutan.</span></p></div><div><Icon name="star" /><p><strong>Bersaing dengan teman</strong><span>Siapa yang bisa merebut rekor tertinggi?</span></p></div></section>
      <a className="am-back-home" href="/#games"><Icon name="arrowLeft" />Jelajahi game lainnya</a>
    </div>
  </div>
}
