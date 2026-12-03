import { FLOW_LABELS, type ArcadePracticeSample } from './content'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeCatalogPack, type ArcadePlayerAccess } from '../../services/arcade-api'
import { playApi, PlayApiError, playLoginUrl, type PlaySession } from '../../services/play-api'
import { describeAccessQuota, describePackSchedule, formatScheduleDate } from './access-schedule'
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
import { ArcadeWarmupDialog } from './ArcadeWarmupDialog'
import { ACCURACY_RULESET } from './ranking-time'
import { ArcadeHistoryButton } from './ArcadeHistoryButton'
import { ArcadeTargetHint } from './ArcadeTrainingTarget'
import { ARCADE_ARENAS, arenaDuration, readArcadeCatalogFilters, type ArcadeArena } from './arena'

export function ArcadeLobby({ selectedId, onStart, onPractice, onHistory }: { selectedId?: string | null; onStart: (id: string) => void; onPractice: (sample: ArcadePracticeSample) => void; onHistory: () => void }) {
  const [initialFilters] = useState(() => readArcadeCatalogFilters(window.location.search))
  const [packs, setPacks] = useState<ArcadeCatalogPack[]>([])
  const [selected, setSelected] = useState<ArcadeCatalogPack | null>(null)
  const [infoPack, setInfoPack] = useState<ArcadeCatalogPack | null>(null)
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
  const challengesHeading = useRef<HTMLHeadingElement>(null)
  const [warmupOpen, setWarmupOpen] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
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
    setAbandonOpen(false)
    audio.controls.playClick(); setSelected(pack); setDetailError('')
    const url = new URL(window.location.href)
    if (pack) url.searchParams.set('pack', pack.id)
    else url.searchParams.delete('pack')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
    requestId.current = crypto.randomUUID()
    startId.current = crypto.randomUUID()
  }
  const start = async (action: 'start' | 'resume' | 'abandon_and_start' = 'start') => {
    if (!selected || busy) return
    if (action !== 'start') {
      requestId.current = crypto.randomUUID()
      startId.current = crypto.randomUUID()
    }
    setBusy(true); setDetailError('')
    try {
      const run = await arcadeApi.createRun(selected.id, requestId.current, selected.version, action)
      // A failed start can be resumed safely from the saved ready run.
      if (run.phase === 'ready' && run.flow?.mode !== 'sprint') {
        try { await arcadeApi.command(run, 'start', startId.current) }
        catch { onStart(run.id); return }
      }
      setAbandonOpen(false)
      audio.controls.playStart(); onStart(run.id)
    }
    catch (problem) {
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
    finally { setBusy(false) }
  }
  const filtered = !!query || subject !== 'Semua' || mode !== 'all'
  if (selected) {
    const access = selected.my_access ?? null
    const scheduleStatus = access?.schedule_status ?? selected.schedule_status ?? 'always'
    const scheduleLabel = describePackSchedule({
      opens_at: selected.opens_at,
      closes_at: selected.closes_at,
      schedule_status: scheduleStatus,
      extended_until: access?.extended_until,
    })
    const isOwnerPreview = !!access?.is_owner_preview
    const isTeacherAccount = !!access?.is_teacher
    const isPackLockedForStudents = !!(access?.is_locked ?? selected.is_locked) || access?.student_blocked_reason === 'pack_locked' || access?.blocked_reason === 'pack_locked'
    const isBlockedForPlayer = !isOwnerPreview && (!!access?.blocked_reason || isPackLockedForStudents)
    const showAccessBox =
      isOwnerPreview ||
      isTeacherAccount ||
      isPackLockedForStudents ||
      selected.attempt_limit != null ||
      scheduleStatus !== 'always' ||
      !!access?.ongoing_run ||
      (access?.extra_attempts ?? 0) > 0 ||
      !!access?.extended_until
    const blockedText =
      access?.blocked_reason === 'pack_locked' || (!isOwnerPreview && isPackLockedForStudents)
        ? 'Sedang dikunci guru'
        : access?.blocked_reason === 'not_open_yet'
          ? `Belum dibuka · Mulai ${formatScheduleDate(selected.opens_at) || 'sesuai jadwal'}`
          : access?.blocked_reason === 'schedule_closed'
            ? 'Waktu pengerjaan ditutup'
            : access?.blocked_reason === 'attempt_limit_reached'
              ? `Kesempatan habis (${access.used_attempts}/${access.max_attempts}×)`
              : ''
    const ongoing = access?.ongoing_run ?? null
    return <ArcadeStage onBack={() => choose(null)}>
    <section className={`am-launch${selected.title.length > 70 ? ' am-launch-long-title' : ''}`} aria-label="Siap bermain">
      <div className="am-launch-hero">
        <div className={`am-launch-art am-challenge-${coverStyle(selected.cover ?? defaultArcadeCover(selected.id)).tone}`} aria-hidden="true"><span className="am-art-orbit" /><ArcadeCoverArt cover={selected.cover ?? defaultArcadeCover(selected.id)} /><span className="am-art-spark am-art-spark-one"><Icon name="spark" /></span><span className="am-art-spark am-art-spark-two"><Icon name="bolt" /></span></div>
        <div className="am-launch-title">
          <span className="am-stage-eyebrow">{selected.subject} <span>·</span> {selected.questions_count} soal{selected.flow ? ' · ' + FLOW_LABELS[selected.flow.mode] : ''}</span>
          <h1 ref={detailHeading} tabIndex={-1}>{selected.title}</h1>
        </div>
      </div>
      <div className="am-launch-copy">
        <ArcadeTargetHint total={selected.questions_count} />
        <ArcadeRecordBadge state={ranking} onClick={() => setPopup('ranking')} />
        {selected.ruleset === ACCURACY_RULESET && <p className="am-stage-caption">Ketepatan menentukan poin. Jika skor sama, waktu aktif tercepat hingga milidetik menentukan peringkat.</p>}
        {showAccessBox && (
          <div className="am-access-panel">
            <div className="am-access-badges">
              {isOwnerPreview && (
                <span className="am-access-pill is-preview">
                  <Icon name="shield" />
                  Uji coba pembuat paket
                </span>
              )}
              {isPackLockedForStudents && (
                <span className="am-access-pill is-locked">
                  <Icon name="lock" />
                  {isOwnerPreview ? 'Dikunci untuk siswa' : 'Dikunci guru'}
                </span>
              )}
              {scheduleStatus !== 'always' && (
                <span className={`am-access-pill is-${scheduleStatus}`}>
                  <Icon name="clock" />
                  {scheduleLabel}
                </span>
              )}
              {access && access.max_attempts != null ? (
                <span className={`am-access-pill${!isOwnerPreview && (access.remaining_attempts ?? 0) === 0 ? ' is-closed' : ''}`}>
                  <Icon name="refresh" />
                  {describeAccessQuota(access)}
                </span>
              ) : selected.attempt_limit != null ? (
                <span className="am-access-pill">
                  <Icon name="refresh" />
                  Maks {selected.attempt_limit}× per akun
                </span>
              ) : null}
            </div>
            {(isOwnerPreview || isTeacherAccount) && (
              <p className="am-access-preview-note">
                {isOwnerPreview
                  ? 'Mode uji coba guru: kamu tetap bisa bermain kapan saja meski dikunci atau melewati kuota. Skor dan percobaanmu tidak masuk leaderboard maupun laporan siswa.'
                  : 'Akun guru: kamu tetap bisa bermain, namun skormu tidak masuk leaderboard maupun laporan siswa.'}
              </p>
            )}
            {ongoing && (
              <p className="am-access-ongoing">
                <strong>Ada sesi yang belum selesai</strong> — Soal {ongoing.settled_questions}/{ongoing.questions_count} ·{' '}
                {ongoing.score.toLocaleString('id-ID')} poin sementara. Kamu bisa melanjutkan sesi ini.
              </p>
            )}
          </div>
        )}
        <div className="am-launch-actions">
          {session?.status === 'active' ? (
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
            ) : isBlockedForPlayer ? (
              <button type="button" className="am-launch-play is-blocked" disabled>
                <Icon name={isPackLockedForStudents ? 'lock' : 'clock'} />
                {blockedText}
              </button>
            ) : (
              <button type="button" className="am-launch-play" disabled={busy} onClick={() => { void start('start') }}>
                <Icon name="play" />
                {busy ? 'Menyiapkan…' : isOwnerPreview ? 'Uji coba paket' : 'Mainkan'}
              </button>
            )
          ) : session === null ? <a className="am-launch-play" href={playLoginUrl()}><Icon name="play" />Masuk &amp; mainkan</a> : <div className="am-account-state"><p role="status">{session ? 'Akunmu belum dapat bermain.' : 'Menyiapkan akun…'}</p><button type="button" className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt((v) => v + 1) }}>Cek akun lagi</button></div>}
          <button type="button" className="am-stage-secondary am-launch-ranking" aria-label="Leaderboard" title="Leaderboard" onClick={() => setPopup('ranking')} aria-haspopup="dialog"><Icon name="trophy" /><span>Leaderboard</span></button>
          <button type="button" className="am-stage-secondary am-launch-history" aria-label="Riwayat belajar" title="Riwayat belajar" onClick={onHistory}><Icon name="layers" /><span>Riwayat</span></button>
          <button type="button" className="am-stage-help ws-icon-button" aria-label="Info dan cara main" title="Info dan cara main" aria-haspopup="dialog" onClick={() => setPopup('info')}><Icon name="help" /></button>
        </div>
        {session?.status === 'active' && ongoing && !access?.can_abandon_and_start && (
          <p className="am-stage-caption">
            {isPackLockedForStudents
              ? 'Paket sedang dikunci untuk percobaan baru; sesi yang sedang berjalan tetap dapat dituntaskan.'
              : scheduleStatus === 'closed'
                ? 'Jadwal sudah tutup untuk percobaan baru; sesi yang sedang berjalan tetap dapat dituntaskan.'
                : 'Sisa kuota kesempatan habis; lanjutkan sesi ini atau hubungi guru bila butuh tambahan kesempatan.'}
          </p>
        )}
        {session?.status === 'active' && !ongoing && isBlockedForPlayer && (
          <p className="am-stage-caption">
            {isPackLockedForStudents || access?.blocked_reason === 'pack_locked'
              ? 'Tantangan ini sedang dikunci oleh guru. Tunggu hingga dibuka kembali.'
              : access?.blocked_reason === 'not_open_yet'
                ? `Tantangan akan dibuka pada ${formatScheduleDate(selected.opens_at)}.`
                : access?.blocked_reason === 'schedule_closed'
                  ? 'Waktu pengerjaan telah berakhir. Hubungi guru apabila kamu memerlukan akses susulan.'
                  : 'Semua kesempatan mengerjakan paket ini sudah terpakai. Hubungi guru jika memerlukan +1 kesempatan.'}
          </p>
        )}
        {detailError && <p className="am-stage-error" role="alert">{detailError}</p>}
      </div>
    </section>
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
      <ArcadeHistoryButton onClick={onHistory} />
      <section id="am-challenges" aria-labelledby="am-challenges-title">
        <div className="am-catalog-heading"><div><h2 id="am-challenges-title" ref={challengesHeading} tabIndex={-1}><span className="am-heading-bolt"><Icon name="bolt" /></span>Pilih Tantanganmu</h2><p>Paket dari guru, beragam permainan. Tantangan mana yang kamu taklukkan hari ini?</p></div><div className="am-catalog-tools"><ArcadeSoundButton compact /></div></div>
        <ArcadeArenaPicker value={mode} onChange={value => { setMode(value); setPage(1); setLoading(true); audio.controls.playClick() }} />
        <div className="am-lobby-filters"><div className="am-catalog-search"><Icon name="search" /><label className="arcade-sr-only" htmlFor="arcade-search">Cari tantangan</label><input id="arcade-search" type="search" placeholder="Cari tantangan…" maxLength={120} value={search} onChange={(event) => setSearch(event.target.value)} /></div><nav className="am-subjects" aria-label="Mata pelajaran">{['Semua', ...subjects.filter((value) => value !== 'Semua')].map((label) => <button key={label} type="button" aria-pressed={subject === label} onClick={() => { if (subject !== label) { setSubject(label); setPage(1); setLoading(true); audio.controls.playClick() } }}>{label}</button>)}</nav></div>
        {loading ? <div className="am-catalog-loading" role="status"><Icon name="spark" />Memuat tantangan…</div> : error ? <div className="am-card am-catalog-message"><Icon name="alert" /><p role="alert">{error}</p><button type="button" className="ui-button" onClick={() => { setLoading(true); setAttempt((v) => v + 1) }}>Coba lagi</button></div> : <>
          {!packs.length && <div className="am-catalog-message am-empty-catalog"><div className="am-empty-art"><ArcadeCoverArt cover={{ preset: 'controller' }} /></div><h3>{filtered ? 'Tantangannya belum ketemu' : 'Tantangan berikutnya segera hadir!'}</h3><p>{filtered ? 'Coba arena, kata kunci, atau mata pelajaran lain.' : 'Belum ada paket yang diterbitkan. Sambil menunggu, yuk coba pemanasan!'}</p>{filtered ? <button type="button" className="ui-button am-filter-reset" onClick={() => { setMode('all'); setSubject('Semua'); setSearch(''); setQuery(''); setPage(1); setLoading(true) }}>Reset filter</button> : <button type="button" className="ui-button ui-button-primary" aria-haspopup="dialog" onClick={() => setWarmupOpen(true)}><Icon name="rocket" />Coba pemanasan</button>}</div>}
          <ul key={[mode, subject, query, page].join(':')} className="am-catalog am-arena-catalog" aria-label="Paket tantangan Arcade">{packs.map((pack, index) => {
            const access = pack.my_access ?? null
            const scheduleStatus = access?.schedule_status ?? pack.schedule_status ?? 'always'
            const hasOngoing = !!access?.ongoing_run
            const isOwnerPreview = !!access?.is_owner_preview
            const isPackLocked = !!(access?.is_locked ?? pack.is_locked) || access?.student_blocked_reason === 'pack_locked' || access?.blocked_reason === 'pack_locked'
            const isBlockedCard = !isOwnerPreview && (isPackLocked || !!access?.blocked_reason)
            const cardAccessNotes: string[] = []
            if (isPackLocked) cardAccessNotes.push(isOwnerPreview ? 'Dikunci untuk siswa' : 'Dikunci guru')
            if (hasOngoing) cardAccessNotes.push('Sesi belum selesai')
            else if (access && access.max_attempts != null) cardAccessNotes.push(`Sisa ${access.remaining_attempts ?? 0}/${access.max_attempts}×`)
            else if (pack.attempt_limit != null) cardAccessNotes.push(`Maks ${pack.attempt_limit}×`)
            if (scheduleStatus !== 'always') {
              cardAccessNotes.push(describePackSchedule({
                opens_at: pack.opens_at,
                closes_at: pack.closes_at,
                schedule_status: scheduleStatus,
                extended_until: access?.extended_until,
              }))
            }
            const playLabel = hasOngoing
              ? <>Lanjutkan</>
              : isOwnerPreview
                ? <>Uji coba</>
                : isPackLocked
                  ? <>Terkunci</>
                  : access?.blocked_reason === 'not_open_yet'
                    ? <>Belum buka</>
                    : access?.blocked_reason === 'schedule_closed'
                      ? <>Ditutup</>
                      : access?.blocked_reason === 'attempt_limit_reached'
                        ? <>Kuota habis</>
                        : <>Main<span className="am-play-label-more"> Sekarang</span></>
            return <li key={pack.id} data-arcade-pack={pack.id} className={`am-challenge-card am-challenge-${coverStyle(pack.cover ?? defaultArcadeCover(pack.id)).tone}`}>
            <div className="am-challenge-art"><ArcadeCoverArt cover={pack.cover ?? defaultArcadeCover(pack.id)} /><span className="am-card-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span><button type="button" className="am-card-ranking" aria-label={`Lihat leaderboard ${pack.title}`} title={`Papan peringkat ${pack.title}`} onClick={() => choose(pack, true)}><Icon name="trophy" /></button></div>
            <div className="am-challenge-body">
              <span className="am-card-subject">{pack.subject}</span><h3>{pack.title}</h3>
              <span className={`am-mode-badge am-arena-${pack.flow?.mode ?? 'learn'}`}><Icon name={ARCADE_ARENAS.find(arena => arena.id === (pack.flow?.mode ?? 'learn'))!.icon} />{FLOW_LABELS[pack.flow?.mode ?? 'learn']}</span>
              <span className="am-card-duration">{arenaDuration(pack.flow)}</span>
              <p className="am-card-meta">{pack.questions_count} soal <span>·</span> {pack.types.length} jenis game</p>
              {cardAccessNotes.length > 0 && <p className="am-card-access-note">{cardAccessNotes.join(' · ')}</p>}
              <div className="am-card-actions">
                <button type="button" className="am-play-button" aria-label={hasOngoing ? `Lanjutkan ${pack.title}` : isOwnerPreview ? `Uji coba ${pack.title}` : isBlockedCard ? `Terkunci: ${pack.title}` : 'Main Sekarang'} onClick={() => choose(pack)}><Icon name={isBlockedCard && !hasOngoing ? 'lock' : 'play'} /><span>{playLabel}</span></button>
                <button type="button" className="am-card-info" aria-label={`Info tantangan ${pack.title}`} title="Info dan cara main" aria-haspopup="dialog" onClick={() => { audio.controls.playClick(); setInfoPack(pack) }}><Icon name="help" /></button>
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
  </div>
}

function ArcadePackInfo({ pack }: { pack: ArcadeCatalogPack }) {
  const timedFlow = pack.flow && pack.flow.mode !== 'learn' ? pack.flow : null
  return <section className="am-pack-info">
    <h3>{pack.title}</h3>
    {pack.description && <p>{pack.description}</p>}
    <ArcadeTargetHint total={pack.questions_count} />
    <div className="am-tags"><span>{pack.subject}</span><span>{pack.questions_count} soal · {FLOW_LABELS[pack.flow?.mode ?? 'learn']}</span>{pack.types.map((type) => <span key={type}>{QUESTION_LABELS[type]}</span>)}</div>
    <p>{pack.flow?.mode === 'sprint' ? 'Tekan Mainkan, konfirmasi kesiapan, lalu ikuti hitung mundur 3–2–1.' : 'Tekan Mainkan untuk memulai.'} Waktu berjalan selama soal aktif, termasuk saat pindah tab atau koneksi terputus. Progres putaran tersimpan dan bisa dilanjutkan setelah memuat ulang.</p>
    <p>{timedFlow ? <>{FLOW_LABELS[timedFlow.mode]}: {arenaDuration(timedFlow)}. {timedFlow.bonusSeconds > 0 && timedFlow.bonusCapSeconds > 0 ? `Setiap 3 soal tuntas memberi +${timedFlow.bonusSeconds} detik, maksimal +${timedFlow.bonusCapSeconds} detik.` : 'Tanpa bonus waktu.'} Pembahasan dibuka setelah selesai.</> : 'Jawaban dan pembahasan tampil setiap selesai soal.'}</p>
    {pack.ruleset === ACCURACY_RULESET && <p>Ketepatan didahulukan: soal tuntas bernilai 100 poin; progres parsial pada tipe yang mendukung tetap dinilai. Skor sama diurutkan berdasarkan total waktu soal aktif hingga milidetik. Waktu persiapan dan pembahasan tidak dihitung. Jika skor dan waktu identik, rekor yang tercatat lebih dulu unggul.</p>}
    {(pack.attempt_limit != null || (pack.schedule_status && pack.schedule_status !== 'always')) && (
      <p>
        {pack.attempt_limit != null ? `Batas percobaan: maksimal ${pack.attempt_limit} kali per akun. ` : ''}
        {pack.schedule_status && pack.schedule_status !== 'always'
          ? `Jadwal: ${describePackSchedule({
              opens_at: pack.opens_at,
              closes_at: pack.closes_at,
              schedule_status: pack.my_access?.schedule_status ?? pack.schedule_status,
              extended_until: pack.my_access?.extended_until,
            })}.`
          : ''}
      </p>
    )}
    <p>Kejar poin tertinggi dan rebut posisi di leaderboard versi {pack.version}.</p>
  </section>
}
