import { FLOW_LABELS, type ArcadePracticeSample } from './content'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { arcadeApi, arcadeChallengePath, type ArcadeAssessmentAccess, type ArcadeCatalogPack, type ArcadeLeaderboard as Ranking, type ArcadePlayerAccess, type ArcadeSnapshot } from '../../services/arcade-api'
import { playApi, PlayApiError, playLoginUrl, schoolLoginUrl, type PlaySession } from '../../services/play-api'
import { blockedPackLabel, describePackSchedule, openingDate, packIsLocked } from './access-schedule'
import { StudioLink } from '../../auth/StudioLink'
import { Icon } from '../../ui/Icon'
import { ArcadeLeaderboard } from './ArcadeLeaderboard'
import { useArcadeRanking } from './use-arcade-ranking'
import { ArcadeStage } from './ArcadeStage'
import { GameDialog } from '../shared/GameDialog'
import { ArcadeSoundButton } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import { ArcadeCoverArt } from './ArcadeCoverArt'
import { ArcadeOpeningSchedule, ArcadePackCover, ArcadePackInfo } from './ArcadePackCover'
import { ArcadeAssessmentCover } from './ArcadeAssessmentCover'
import { coverStyle, defaultArcadeCover } from './covers'
import { ArcadeArenaPicker } from './ArcadeArenaPicker'
import { ArcadeWarmupDialog } from './ArcadeWarmupDialog'
import { ArcadeShareDialog } from './ArcadeShareDialog'
import { ArcadeHistoryButton } from './ArcadeHistoryButton'
import { ARCADE_ARENAS, arenaDuration, readArcadeCatalogFilters, type ArcadeArena } from './arena'

function assessmentAccess(access: ArcadeCatalogPack['my_access'] | ArcadeAssessmentAccess): ArcadeAssessmentAccess | null {
  return access && 'is_assessment' in access && access.is_assessment ? access : null
}

function championClassLabel(name?: string | null): string {
  const label = name?.trim()
  if (!label) return ''
  return /^kelas\b/i.test(label) ? label : 'Kelas ' + label
}

export function ArcadeLobby({ selectedId, onSelect, onBack, onStart, onPractice, onHistory, onAssessments, onMissions }: { selectedId: string | null; onSelect: (id: string) => void; onBack: () => void; onStart: (run: ArcadeSnapshot, pack: ArcadeCatalogPack, ranking: Ranking | null) => void; onPractice: (sample: ArcadePracticeSample) => void; onHistory: () => void; onAssessments: () => void; onMissions: () => void }) {
  const [initialFilters] = useState(() => readArcadeCatalogFilters(window.location.search))
  const [packs, setPacks] = useState<ArcadeCatalogPack[]>([])
  const [selectedPack, setSelected] = useState<ArcadeCatalogPack | null>(null)
  const selected = selectedPack && (
    selectedPack.id === selectedId ||
    (!!selectedPack.short_code && selectedPack.short_code.toLowerCase() === selectedId?.toLowerCase())
  ) ? selectedPack : null
  const [infoPack, setInfoPack] = useState<ArcadeCatalogPack | null>(null)
  const [sharePack, setSharePack] = useState<ArcadeCatalogPack | null>(null)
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
  const [detailUnavailable, setDetailUnavailable] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const catalogOrigin = useRef({ top: 0, packId: '', ranking: false })
  const catalogSelection = useRef<string | null>(null)
  const restoreCatalog = useRef(false)
  const challengesHeading = useRef<HTMLHeadingElement>(null)
  const [warmupOpen, setWarmupOpen] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
  const [popup, setPopup] = useState<'ranking' | 'info' | null>(null)
  const selectedPackId = selected?.id
  const needsSchoolLogin = selected?.requires_school_login === true && !selected.my_access?.is_owner_preview
  const ranking = useArcadeRanking(selectedPackId, selected?.version)
  const requestId = useRef<string>(crypto.randomUUID())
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
    if (catalogSelection.current === selectedId) {
      catalogSelection.current = null
      return
    }
    let active = true
    void arcadeApi.catalogPack(selectedId).then((pack) => { if (active) setSelected(pack) }).catch(problem => {
      if (!active) return
      setDetailError('Tantangan tidak tersedia atau belum diterbitkan untuk akunmu.')
      setDetailUnavailable(problem instanceof PlayApiError && (problem.status === 404 || problem.status === 401))
    })
    return () => { active = false }
  }, [selectedId, attempt])

  const nextOpening = (selected ? [selected] : packs).reduce((next, pack) => {
    const deadline = Date.parse(openingDate(pack) ?? '')
    return Number.isFinite(deadline) ? Math.min(next, deadline) : next
  }, Infinity)

  useEffect(() => {
    if (!Number.isFinite(nextOpening) || (!selectedPackId && loading)) return
    let active = true
    let timer: number

    async function refreshAtOpening() {
      const remaining = nextOpening - Date.now()
      if (remaining > 0) {
        timer = window.setTimeout(refreshAtOpening, Math.min(remaining, 2_147_483_647))
        return
      }

      try {
        if (selectedPackId) {
          const pack = await arcadeApi.catalogPack(selectedPackId)
          if (!active) return
          setSelected(current => current?.id === selectedPackId ? pack : current)
          setPacks(current => current.map(item => item.id === selectedPackId ? pack : item))
        } else {
          const result = await arcadeApi.catalog(page, subject === 'Semua' ? '' : subject, query, mode === 'all' ? '' : mode)
          if (!active) return
          setPacks(result.data)
          setLastPage(result.meta.last_page)
          setSubjects(result.meta.subjects ?? [])
        }
      } catch {
        // Keep the server-confirmed access while offline.
      }
      // Also retry if the device reached the opening time before the server did.
      if (active) timer = window.setTimeout(refreshAtOpening, 15_000)
    }

    void refreshAtOpening()
    return () => { active = false; window.clearTimeout(timer) }
  }, [nextOpening, selectedPackId, loading, page, subject, query, mode])

  useEffect(() => {
    if (!selectedPackId) return
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('dialog[open]')) detailHeading.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [selectedPackId])
  useLayoutEffect(() => {
    requestId.current = crypto.randomUUID()
    setBusy(false)
    setDetailError('')
    setDetailUnavailable(false)
    if (!selectedId) {
      setPopup(null)
      setAbandonOpen(false)
      if (restoreCatalog.current) {
        restoreCatalog.current = false
        const shell = document.querySelector<HTMLElement>('.am-hub-shell')
        if (shell) {
          shell.scrollTop = catalogOrigin.current.top
          shell.querySelector<HTMLElement>(`[data-arcade-pack="${CSS.escape(catalogOrigin.current.packId)}"] ${catalogOrigin.current.ranking ? '.am-card-champion' : '.am-play-button'}`)?.focus({ preventScroll: true })
        }
      }
    }
    return () => { requestId.current = '' }
  }, [selectedId])
  const choose = (pack: ArcadeCatalogPack, ranking = false) => {
    catalogOrigin.current = { top: document.querySelector('.am-hub-shell')?.scrollTop ?? 0, packId: pack.id, ranking }
    restoreCatalog.current = true
    catalogSelection.current = pack.id
    setPopup(ranking ? 'ranking' : null)
    setAbandonOpen(false)
    audio.controls.playClick(); setSelected(pack); setDetailError('')
    onSelect(pack.id)
  }
  const start = async (action: 'start' | 'resume' | 'abandon_and_start' = 'start') => {
    if (!selected || busy || needsSchoolLogin) return
    if (action !== 'start') requestId.current = crypto.randomUUID()
    const runRequestId = requestId.current
    const stillSelected = () => requestId.current === runRequestId
    setBusy(true); setDetailError('')
    try {
      const run = await arcadeApi.createRun(selected.id, runRequestId, selected.version, action)
      if (!stillSelected()) return
      setAbandonOpen(false)
      audio.controls.playStart(); onStart(run, selected, ranking.ranking)
    }
    catch (problem) {
      if (!stillSelected()) return
      if (problem instanceof PlayApiError) {
        const nextAccess = (problem.payload as { data?: { access?: ArcadePlayerAccess } } | null)?.data?.access
        if (nextAccess) {
          setSelected(current => current && current.id === selected.id ? { ...current, my_access: nextAccess } : current)
          setPacks(current => current.map(item => item.id === selected.id ? { ...item, my_access: nextAccess } : item))
        }
      }
      setAbandonOpen(false)
      setDetailError(problem instanceof Error ? problem.message : 'Putaran belum dapat dimulai.')
    }
    finally { if (stillSelected()) setBusy(false) }
  }

  async function switchToSchool(destination: string) {
    setBusy(true)
    setDetailError('')
    try {
      const currentSession = session === undefined ? await playApi.session() : session
      const logoutUrl = currentSession ? await playApi.logout(destination) : null
      window.location.assign(logoutUrl ?? destination)
    } catch {
      setBusy(false)
      setDetailError('Belum bisa beralih ke akun sekolah. Coba lagi.')
    }
  }

  if (selected) {
    const access = selected.my_access
    const assessment = selected.flow?.mode === 'assessment' ? assessmentAccess(access as unknown as ArcadeAssessmentAccess) : null
    const schoolEntry = schoolLoginUrl(arcadeChallengePath(selected.id, selected.short_code))
    const ongoing = access?.ongoing_run
    const blockedText = blockedPackLabel(selected)
    if (assessment) {
      const canStartAssessment = !!assessment.ongoing_run || !!assessment.ready_run_id || assessment.can_start_new || assessment.can_start_remedial
      return <ArcadeStage onBack={onBack} sharePack={selected}>
        <ArcadeAssessmentCover
          snapshot={{ pack_id: selected.id, title: selected.title, count: selected.questions_count, assessment }}
          detail={selected}
          headingRef={detailHeading}
          ranking={ranking}
          busy={busy}
          canStart={canStartAssessment}
          onStart={() => { void start(assessment.ongoing_run ? 'resume' : 'start') }}
          onRanking={() => setPopup('ranking')}
          onHistory={onHistory}
          onInfo={() => setPopup('info')}
        >
          {detailError && <p className="am-stage-error" role="alert">{detailError}</p>}
        </ArcadeAssessmentCover>
        {popup === 'ranking' && <GameDialog title="Papan Rekor" onClose={() => setPopup(null)}><ArcadeLeaderboard state={ranking} title={selected.title} /></GameDialog>}
        {popup === 'info' && <GameDialog title="Info asesmen" onClose={() => setPopup(null)}><ArcadePackInfo pack={selected} /></GameDialog>}
      </ArcadeStage>
    }
    return <ArcadeStage onBack={onBack} sharePack={selected}>
    <ArcadePackCover pack={selected} headingRef={detailHeading} ranking={ranking} signedIn={session?.status === 'active'}
      onRanking={() => setPopup('ranking')} onInfo={() => setPopup('info')} onHistory={onHistory} actions={<>
          {needsSchoolLogin ? (
            session === null
              ? <a className="am-launch-play is-school-gate" aria-describedby="arcade-school-access-note" href={schoolEntry}><Icon name="lock" />Masuk dengan NISN</a>
              : <button type="button" className="am-launch-play is-school-gate" aria-describedby="arcade-school-access-note" disabled={busy} onClick={() => { void switchToSchool(schoolEntry) }}><Icon name="lock" />{busy ? 'Membuka login sekolah…' : 'Ganti akun ke NISN'}</button>
          ) : session?.status === 'active' || (session === null && blockedText) ? (
            ongoing ? (
              <>
                <button type="button" className="am-launch-play" disabled={busy} onClick={() => { void start('resume') }}>
                  <Icon name="play" />
                  {busy ? 'Membuka sesi…' : 'Lanjutkan sesi sebelumnya'}
                </button>
                {access?.can_abandon_and_start && (
                  <button type="button" className="am-stage-secondary am-abandon-button" disabled={busy} onClick={() => setAbandonOpen(true)}>
                    <Icon name="refresh" />
                    Akhiri &amp; mulai baru
                  </button>
                )}
              </>
            ) : blockedText ? (
              <button type="button" className="am-launch-play is-blocked" disabled>
                <Icon name={packIsLocked(selected) ? 'lock' : 'clock'} />
                {blockedText}
              </button>
            ) : (
              <button type="button" className="am-launch-play" disabled={busy} onClick={() => { void start('start') }}>
                <Icon name="play" />
                {busy ? 'Menyiapkan…' : access?.is_owner_preview ? 'Uji coba paket' : 'Mainkan'}
              </button>
            )
          ) : session === null ? <a className="am-launch-play" href={playLoginUrl(arcadeChallengePath(selected.id, selected.short_code))}><Icon name="play" />Masuk &amp; mainkan</a> : <div className="am-account-state"><p role="status">{session ? 'Akunmu belum dapat bermain.' : 'Menyiapkan akun…'}</p><button type="button" className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt((v) => v + 1) }}>Cek akun lagi</button></div>}
      </>}>
      {detailError && <p className="am-stage-error" role="alert">{detailError}</p>}
    </ArcadePackCover>
    {popup === 'ranking' && <GameDialog title="Leaderboard" onClose={() => setPopup(null)}><ArcadeLeaderboard state={ranking} title={selected.title} /></GameDialog>}
    {popup === 'info' && <GameDialog title="Info dan cara main" onClose={() => setPopup(null)}><ArcadePackInfo pack={selected} /></GameDialog>}
    {abandonOpen && ongoing && (
      <GameDialog title="Akhiri sesi lama & mulai baru?" onClose={() => setAbandonOpen(false)}>
        <div className="am-abandon-dialog">
          <p>
            Kamu masih punya sesi berjalan pada paket ini ({ongoing.settled_questions}/{ongoing.questions_count} soal,{' '}
            {ongoing.score.toLocaleString('id-ID')} poin).
          </p>
          <p>
            Jika kamu memilih memulai sesi baru, sesi lama akan ditandai <strong>Dihentikan</strong> dan{' '}
            <strong>tetap menghitung 1 kuota percobaan</strong>.
          </p>
          <div className="am-abandon-dialog-actions">
            <button type="button" className="am-stage-secondary" disabled={busy} onClick={() => setAbandonOpen(false)}>
              Kembali
            </button>
            <button type="button" className="am-launch-play" disabled={busy} onClick={() => { void start('abandon_and_start') }}>
              <Icon name="refresh" />
              {busy ? 'Memulai…' : 'Ya, akhiri & mulai baru'}
            </button>
          </div>
        </div>
      </GameDialog>
    )}
  </ArcadeStage>
  }
  if (selectedId && detailUnavailable && session === null) return <ArcadeStage onBack={onBack}>
    <section className="am-finish am-ready">
      <h1>Masuk untuk membuka tautan</h1>
      <p className="am-stage-caption">Masuk dengan NISN kamu untuk memeriksa akses ke paket ini.</p>
      <div className="am-finish-actions"><a className="am-launch-play" href={schoolLoginUrl()}><Icon name="lock" />Masuk dengan NISN kamu</a></div>
    </section>
  </ArcadeStage>
  if (selectedId && !detailError) return <ArcadeStage onBack={onBack}>
    <p role="status">Memuat cover paket…</p>
  </ArcadeStage>

  const filtered = !!query || subject !== 'Semua' || mode !== 'all'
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
            <button type="button" className="am-explore-button" onClick={() => { audio.controls.playClick(); challengesHeading.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); challengesHeading.current?.focus({ preventScroll: true }) }}>Jelajahi Tantangan<Icon name="arrowRight" /></button>
            <button type="button" className="am-warmup-button" aria-haspopup="dialog" onClick={() => { audio.controls.playClick(); setWarmupOpen(true) }}><Icon name="rocket" />Pemanasan</button>
          </div>
          <div className="am-hero-studio"><StudioLink className="am-studio-link" href="/?view=studio&game=arcade"><Icon name="studio" />Buat paket di Studio Arcade<Icon name="arrowUpRight" /></StudioLink></div>
        </div>
      </div>
    </section>
    <div className="am-hub-width am-hub-content">
      <div className="am-hub-shortcuts">
        <button type="button" className="am-history-entry am-missions-entry" aria-label="Misi Saya" onClick={() => { audio.controls.playClick(); onMissions() }}>
          <span className="am-history-entry-icon"><Icon name="layers" /></span>
          <span className="am-history-entry-copy"><strong>Misi Saya</strong><small>Jalur belajar bertahap, terbuka per tahap</small></span>
          <span className="am-history-entry-action">Buka<Icon name="arrowRight" /></span>
        </button>
        <button type="button" className="am-history-entry am-assess-entry" aria-label="Asesmen Saya" onClick={() => { audio.controls.playClick(); onAssessments() }}>
          <span className="am-history-entry-icon"><Icon name="shield" /></span>
          <span className="am-history-entry-copy"><strong>Asesmen Saya</strong><small>Ujian kelas, remedial &amp; nilai rata-rata</small></span>
          <span className="am-history-entry-action">Buka<Icon name="arrowRight" /></span>
        </button>
        <ArcadeHistoryButton onClick={onHistory} />
      </div>
      <section id="am-challenges" aria-labelledby="am-challenges-title">
        <div className="am-catalog-heading"><div><h2 id="am-challenges-title" ref={challengesHeading} tabIndex={-1}><span className="am-heading-bolt"><Icon name="bolt" /></span>Pilih Tantanganmu</h2><p>Paket dari guru, beragam permainan. Tantangan mana yang kamu taklukkan hari ini?</p></div><div className="am-catalog-tools"><ArcadeSoundButton compact /></div></div>
        <ArcadeArenaPicker value={mode} onChange={value => { setMode(value); setPage(1); setLoading(true); audio.controls.playClick() }} />
        <div className="am-lobby-filters"><div className="am-catalog-search"><Icon name="search" /><label className="arcade-sr-only" htmlFor="arcade-search">Cari tantangan</label><input id="arcade-search" type="search" placeholder="Cari tantangan…" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} /></div><nav className="am-subjects" aria-label="Mata pelajaran">{['Semua', ...subjects.filter((value) => value !== 'Semua')].map((label) => <button key={label} type="button" aria-pressed={subject === label} onClick={() => { if (subject !== label) { setSubject(label); setPage(1); setLoading(true); audio.controls.playClick() } }}>{label}</button>)}</nav></div>
        {loading ? <div className="am-catalog-loading" role="status"><Icon name="spark" />Memuat tantangan…</div> : error ? <div className="am-card am-catalog-message"><Icon name="alert" /><p role="alert">{error}</p><button type="button" className="ui-button" onClick={() => { setLoading(true); setAttempt((v) => v + 1) }}>Coba lagi</button></div> : <>
          {!packs.length && <div className="am-catalog-message am-empty-catalog"><div className="am-empty-art"><ArcadeCoverArt cover={{ preset: 'controller' }} /></div><h3>{filtered ? 'Tantangannya belum ketemu' : 'Tantangan berikutnya segera hadir!'}</h3><p>{filtered ? 'Coba arena, kata kunci, atau mata pelajaran lain.' : 'Belum ada paket yang diterbitkan. Sambil menunggu, yuk coba pemanasan!'}</p>{filtered ? <button type="button" className="ui-button am-filter-reset" onClick={() => { setMode('all'); setSubject('Semua'); setSearch(''); setQuery(''); setPage(1); setLoading(true) }}>Reset filter</button> : <button type="button" className="ui-button ui-button-primary" aria-haspopup="dialog" onClick={() => setWarmupOpen(true)}><Icon name="rocket" />Coba pemanasan</button>}</div>}
          <ul key={[mode, subject, query, page].join(':')} className="am-catalog am-arena-catalog" aria-label="Paket tantangan Arcade">{packs.map(pack => {
            const cover = pack.cover ?? defaultArcadeCover(pack.id)
            const access = pack.my_access ?? null
            const scheduleStatus = access?.schedule_status ?? pack.schedule_status ?? 'always'
            const hasOngoing = !!access?.ongoing_run
            const isOwnerPreview = !!access?.is_owner_preview
            const requiresSchool = pack.requires_school_login === true && !isOwnerPreview
            const isPackLocked = packIsLocked(pack)
            const opensAt = openingDate(pack)
            const showBlockedButton = !hasOngoing && !isOwnerPreview && (isPackLocked || scheduleStatus === 'scheduled' || scheduleStatus === 'closed' || !!access?.blocked_reason)
            const cardAccessNotes: string[] = []
            if (requiresSchool) cardAccessNotes.push('Main dengan NISN')
            if (isPackLocked && (isOwnerPreview || hasOngoing)) cardAccessNotes.push(isOwnerPreview ? 'Dikunci untuk siswa' : 'Percobaan baru dikunci')
            if (hasOngoing) cardAccessNotes.push('Sesi belum selesai')
            else if (access && access.max_attempts != null) cardAccessNotes.push(`Sisa ${access.remaining_attempts ?? 0}/${access.max_attempts}×`)
            else if (pack.attempt_limit != null) cardAccessNotes.push(`Maks ${pack.attempt_limit}×`)
            if (!opensAt && scheduleStatus !== 'always' && (!isPackLocked || scheduleStatus === 'scheduled')) {
              cardAccessNotes.push(describePackSchedule({
                opens_at: pack.opens_at,
                closes_at: pack.closes_at,
                schedule_status: scheduleStatus,
                extended_until: access?.extended_until,
              }))
            }
            const playLabel = requiresSchool
              ? <>Lihat cover</>
              : hasOngoing
              ? <>Lanjutkan</>
              : isOwnerPreview
                ? <>Uji coba</>
                : isPackLocked
                  ? <>Terkunci</>
                  : scheduleStatus === 'scheduled'
                    ? <>Belum buka</>
                    : scheduleStatus === 'closed'
                      ? <>Ditutup</>
                      : access?.blocked_reason === 'attempt_limit_reached'
                        ? <>Kuota habis</>
                        : <>Main<span className="am-play-label-more"> Sekarang</span></>
            return <li key={pack.id} data-arcade-pack={pack.id} className={`am-challenge-card am-challenge-${coverStyle(cover).tone}`}>
            <div className="am-challenge-art am-pack-cover">
              <ArcadeCoverArt cover={cover} />
              <button type="button" className="am-card-share" aria-label={`Bagikan ${pack.title}`} title="Bagikan tantangan" aria-haspopup="dialog" onClick={() => { audio.controls.playClick(); setSharePack(pack) }}><Icon name="share" /></button>
            </div>
            <div className="am-challenge-body">
              <span className="am-card-subject">{pack.subject}</span><h3>{pack.title}</h3>
              <span className={`am-mode-badge am-arena-${pack.flow?.mode ?? 'learn'}`}><Icon name={ARCADE_ARENAS.find(arena => arena.id === (pack.flow?.mode ?? 'learn'))!.icon} />{FLOW_LABELS[pack.flow?.mode ?? 'learn']}</span>
              <span className="am-card-duration">{arenaDuration(pack.flow)}</span>
              <p className="am-card-meta">{pack.questions_count} soal <span>·</span> {pack.types.length} jenis game</p>
              {cardAccessNotes.length > 0 && <p className="am-card-access-note">{cardAccessNotes.join(' · ')}</p>}
              {opensAt && <p className="am-card-access-note am-opening-schedule"><ArcadeOpeningSchedule opensAt={opensAt} manuallyLocked={isPackLocked} /></p>}
              <div className="am-card-footer">
                <button
                  type="button"
                  className={`am-card-champion${pack.champion ? '' : ' is-empty'}`}
                  aria-label={pack.champion ? `Juara ${pack.title}: ${pack.champion.name}. Lihat leaderboard` : `Lihat leaderboard ${pack.title}`}
                  title={pack.champion ? `Papan peringkat ${pack.title}` : `Lihat leaderboard ${pack.title}`}
                  aria-haspopup="dialog"
                  onClick={() => choose(pack, true)}
                >
                  <span className="am-champion-crown"><Icon name="crown" /></span>
                  <span className="am-champion-copy">
                    <small>{pack.champion ? <>Juara 1{pack.champion.class_name && <> · {championClassLabel(pack.champion.class_name)}</>}</> : 'Leaderboard'}</small>
                    <strong>{pack.champion ? pack.champion.name : pack.champion === null ? 'Belum ada juara' : 'Lihat peringkat'}</strong>
                  </span>
                  {pack.champion && <span className="am-champion-points"><strong>{pack.champion.score.toLocaleString('id-ID')}</strong><small>poin</small></span>}
                  <Icon name="chevronRight" />
                </button>
                <div className="am-card-actions">
                  <button type="button" className={`am-play-button${requiresSchool ? ' is-school-gate' : showBlockedButton ? ' is-blocked' : ''}`} aria-label={requiresSchool ? `Lihat cover ${pack.title}` : hasOngoing ? `Lanjutkan ${pack.title}` : isOwnerPreview ? `Uji coba ${pack.title}` : showBlockedButton ? `Terkunci: ${pack.title}` : 'Main Sekarang'} onClick={() => choose(pack)}><Icon name={requiresSchool || showBlockedButton ? 'lock' : 'play'} /><span>{playLabel}</span></button>
                  <button type="button" className="am-card-info" aria-label={`Info tantangan ${pack.title}`} title="Info dan cara main" aria-haspopup="dialog" onClick={() => { audio.controls.playClick(); setInfoPack(pack) }}><Icon name="help" /></button>
                </div>
              </div>
            </div>
          </li>
          })}</ul>
          {lastPage > 1 && <nav className="am-actions am-pagination" aria-label="Halaman tantangan"><button type="button" className="ui-button" disabled={page === 1} onClick={() => { setPage((v) => v - 1); setLoading(true) }}>Sebelumnya</button><span>Halaman {page} / {lastPage}</span><button type="button" className="ui-button" disabled={page === lastPage} onClick={() => { setPage((v) => v + 1); setLoading(true) }}>Berikutnya</button></nav>}
        </>}
      </section>
      {detailError && <p className="am-card" role="alert">{detailError}</p>}
      <section className="am-benefits" aria-label="Keseruan Arcade"><div><Icon name="trophy" /><p><strong>Kumpulkan poin</strong><span>Selesaikan tantangan dan naik peringkat.</span></p></div><div><Icon name="bolt" /><p><strong>Latih kemampuan</strong><span>Beragam soal, satu putaran penuh kejutan.</span></p></div><div><Icon name="star" /><p><strong>Bersaing dengan teman</strong><span>Siapa yang bisa merebut rekor tertinggi?</span></p></div></section>
    </div>
    {warmupOpen && <ArcadeWarmupDialog onClose={() => setWarmupOpen(false)} onPractice={(sample) => { setWarmupOpen(false); audio.controls.playClick(); onPractice(sample) }} />}
    {infoPack && <GameDialog title="Info dan cara main" onClose={() => setInfoPack(null)}><ArcadePackInfo pack={infoPack} /></GameDialog>}
    {sharePack && <ArcadeShareDialog pack={sharePack} onClose={() => setSharePack(null)} />}
  </div>
}
