import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeCatalogPack, type ArcadeLeaderboard as Ranking, type ArcadePlayerAccess, type ArcadeSnapshot } from '../../services/arcade-api'
import { PlayApiError, playLoginUrl } from '../../services/play-api'
import { blockedPackLabel, describeAccessQuota, describePackSchedule } from './access-schedule'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { assessmentTabKey } from './assessment-tab'
import { ArcadePlayLayout } from './ArcadePlayLayout'
import { ReadMore } from './ArenaContent'
import { ArcadeLeaderboard, ArcadeRecordBadge } from './ArcadeLeaderboard'
import { useArcadeRanking } from './use-arcade-ranking'
import { useReportArcadeProgress, type ArcadeProgressReporter } from './use-arcade-presence'
import { AnswerReview, ArcadeReview } from './ArcadeReview'
import { ArcadeHistoryButton } from './ArcadeHistoryButton'
import { ArcadeTrainingTarget } from './ArcadeTrainingTarget'
import { FLOW_LABELS, ASSESSMENT_STATUS_LABELS } from './content'
import { ArcadeStage } from './ArcadeStage'
import { ArcadePackCover, ArcadePackInfo } from './ArcadePackCover'
import { ArcadeFridayPrizeCard } from './ArcadeFridayPrize'
import { ArcadeSprintReady, type ArcadeReadyVariant } from './ArcadeSprintReady'
import { ArcadeAssessmentReady } from './ArcadeAssessmentReady'
import { ArcadeAssessmentCover } from './ArcadeAssessmentCover'
import { ACCURACY_RULESET, formatActiveTime, isAccuracyRuleset } from './ranking-time'
import { GameDialog } from '../shared/GameDialog'
import { useArcadeAudio } from './arcade-audio'
import { fireArcadeConfetti } from './arcade-fx'
import { ARCADE_RULESET, instructions, MEMORY_MISTAKE_MS, MEMORY_MISTAKE_POINTS, QUESTION_LABELS, type ArcadeRun, type ChallengeCommand } from './engine'

type Pending = { run: ArcadeSnapshot; action: 'start' | 'next' | 'challenge'; id: string; command?: ChallengeCommand }

export type ArcadeReadyLaunch = { run: ArcadeSnapshot; pack: ArcadeCatalogPack; ranking: Ranking | null }

export function ArcadeOnline({ runId, launch, onLobby, onMissions, onCoverBack, onStart, onStarted, onHistory, onPlayingChange, onProgressChange, reviewRequested = false }: {
  runId: string
  launch?: ArcadeReadyLaunch
  onLobby: () => void
  onMissions?: () => void
  onCoverBack: () => void
  onStart: (id: string) => void
  onStarted: () => void
  onHistory: () => void
  onPlayingChange: (playing: boolean) => void
  onProgressChange: ArcadeProgressReporter
  reviewRequested?: boolean
}) {
  const [snapshot, setSnapshot] = useState<ArcadeSnapshot | null>(launch?.run ?? null)
  const session = snapshot?.assessment_session
  const sessionBlocked = !!session && session.status !== 'owned'
  const fullscreen = useGameFullscreen(true)
  const assessmentFullscreen = fullscreen.supported ? fullscreen : undefined
  const { confirm } = useUi()
  useReportArcadeProgress(sessionBlocked ? undefined : onProgressChange, snapshot && {
    phase: snapshot.phase, packId: snapshot.pack_id, title: snapshot.title, mode: snapshot.flow?.mode, index: snapshot.index,
    count: snapshot.count, settled: snapshot.results.length, question: snapshot.question,
    score: snapshot.score ?? 0,
    correct: snapshot.results.filter((result) => result.status === 'complete').length,
    incorrect: snapshot.results.filter((result) => result.status === 'incorrect').length,
    timedOut: snapshot.results.filter((result) => result.status === 'timeout').length,
  })
  const playing = snapshot?.phase === 'playing' && !sessionBlocked
  useLayoutEffect(() => {
    onPlayingChange(playing)
    return () => onPlayingChange(false)
  }, [onPlayingChange, playing])
  const started = snapshot?.phase === 'playing' || snapshot?.phase === 'round-result' || snapshot?.phase === 'finished'
  useLayoutEffect(() => {
    if (started) onStarted()
  }, [onStarted, started])
  const [error, setError] = useState('')
  const [login, setLogin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [slowSend, setSlowSend] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [syncFailures, setSyncFailures] = useState(0)
  const [clock, setClock] = useState({ server: 0, received: 0 })
  const [elapsed, setElapsed] = useState(0)
  const [pending, setPending] = useState<Pending | null>(null)
  const [popup, setPopup] = useState<'ranking' | 'details' | 'info' | null>(reviewRequested ? 'details' : null)
  const [readinessOpen, setReadinessOpen] = useState(true)
  const [assessmentReadyOpen, setAssessmentReadyOpen] = useState(() => launch?.run.flow?.mode === 'assessment')
  const [otherAssessment, setOtherAssessment] = useState<string | null>(null)
  const isAssessment = snapshot?.flow?.mode === 'assessment'
  const isMission = snapshot?.flow?.mode === 'mission' || snapshot?.run_kind === 'mission'
  const mission = snapshot?.mission ?? null
  const assessment = snapshot?.assessment ?? null
  const canViewReview = snapshot?.review_available ?? (!isAssessment || !!assessment?.review_available)
  const prizeDate = snapshot?.friday_prize_date
  const assessmentCover = isAssessment && snapshot?.phase === 'ready' ? snapshot : null
  const canStartAssessment = !assessment || (snapshot?.run_kind === 'remedial' ? assessment.can_start_remedial : assessment.can_start_new)
  const readyRun = !isAssessment && snapshot?.phase === 'ready' ? snapshot : null
  const rankingPack = assessment?.standalone_remedial ? null : snapshot?.phase === 'finished' ? snapshot : assessmentCover ?? readyRun
  const ranking = useArcadeRanking(rankingPack?.pack_id, rankingPack?.version, launch?.ranking)
  const [readyDetail, setReadyDetail] = useState<{ id: string; pack: ArcadeCatalogPack | null } | null>(
    launch ? { id: launch.pack.id, pack: launch.pack } : null,
  )
  const readyPackId = (readyRun ?? assessmentCover)?.pack_id
  const loadingCover = !!readyPackId && readyDetail?.id !== readyPackId
  const coverDetail = readyDetail?.id === readyPackId ? readyDetail?.pack : null
  useEffect(() => {
    if (!readyPackId || !loadingCover) return
    let current = true
    void arcadeApi.catalogPack(readyPackId).then(pack => {
      if (current) setReadyDetail({ id: readyPackId, pack: pack.id === readyPackId ? pack : null })
    }).catch(() => {
      if (current) setReadyDetail({ id: readyPackId, pack: null })
    })
    return () => { current = false }
  }, [readyPackId, loadingCover])
  const pendingRef = useRef<Pending | null>(null)
  const sendRef = useRef<(input: Pending) => Promise<void>>(async () => {})
  const active = useRef(true)
  const inFlight = useRef(false)
  const snapshotInFlight = useRef(false)
  const latest = useRef<ArcadeSnapshot | null>(launch?.run ?? null)
  const replayId = useRef(crypto.randomUUID())
  const audio = useArcadeAudio()
  const heading = useRef<HTMLHeadingElement>(null)
  const readyButton = useRef<HTMLButtonElement>(null)
  const previousPower = useRef<{ used: number; charges: number } | null>(null)
  const finishCelebrated = useRef(false)
  const previousPhase = useRef<ArcadeSnapshot['phase'] | null>(null)
  useEffect(() => {
    if (snapshot?.phase === 'finished' && previousPhase.current !== null && previousPhase.current !== 'finished' && !finishCelebrated.current) {
      finishCelebrated.current = true
      audio.controls.stopMusic()
      if (snapshot.record?.new_top_score) audio.controls.playRecord()
      else audio.controls.playFinish()
      fireArcadeConfetti('finish')
    }
    previousPhase.current = snapshot?.phase ?? null
  }, [snapshot, audio.controls])
  const apply = useCallback((next: ArcadeSnapshot) => {
    const previous = latest.current
    if (!active.current || previous && (next.sequence < previous.sequence || next.sequence === previous.sequence && next.server_now < previous.server_now)) return
    latest.current = next
    setSyncFailures(0)
    setSnapshot(next); setClock({ server: next.server_now, received: performance.now() }); setElapsed(0)
  }, [])
  const refresh = useCallback(async () => {
    if (snapshotInFlight.current || inFlight.current) return
    snapshotInFlight.current = true
    const before = latest.current
    try {
      const key = before?.flow?.mode === 'assessment' ? await assessmentTabKey() : undefined
      let next = await arcadeApi.snapshot(runId, key)
      if (!key && next.assessment_session) next = await arcadeApi.snapshot(runId, await assessmentTabKey())
      if (inFlight.current) return
      apply(next)
      if (!pendingRef.current) {
        setError('')
        setLogin(false)
      }
    }
    catch (problem) {
      if (!active.current || inFlight.current || latest.current !== before) return
      setSyncFailures(failures => failures + 1)
      if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
      setError(problem instanceof Error ? problem.message : 'Progres belum tersambung. Waktu soal tetap berjalan.')
    } finally { snapshotInFlight.current = false }
  }, [runId, apply])
  useEffect(() => {
    if (!prizeDate || canViewReview) return
    const remaining = Date.parse(prizeDate + 'T22:00:00+08:00') - Date.now()
    if (remaining < 0 || remaining > 2_147_000_000) return
    const timer = window.setTimeout(() => { void refresh() }, remaining + 200)
    return () => window.clearTimeout(timer)
  }, [prizeDate, canViewReview, refresh])
  useEffect(() => {
    active.current = true
    void refresh()
    const visibility = () => {
      if (document.hidden) return
      if (pendingRef.current) {
        if (!inFlight.current) void sendRef.current(pendingRef.current)
        return
      }
      const current = latest.current
      if ((current?.friday_prize_date && !current.review_available) || !current || !['finished', 'expired', 'abandoned'].includes(current.phase)) void refresh()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('online', visibility)
    return () => { active.current = false; document.removeEventListener('visibilitychange', visibility); window.removeEventListener('online', visibility) }
  }, [refresh])
  useEffect(() => {
    if (!busy) { setSlowSend(false); return }
    const timer = window.setTimeout(() => setSlowSend(true), 1200)
    return () => window.clearTimeout(timer)
  }, [busy])
  useEffect(() => {
    if (busy || snapshot?.phase === 'finished' || snapshot?.phase === 'expired' || snapshot?.phase === 'abandoned') return
    const delay = syncFailures > 0 ? Math.min(15_000, 2000 * 2 ** Math.min(syncFailures - 1, 3)) : 15_000
    const fallbackTimer = window.setTimeout(() => { if (!document.hidden) void refresh() }, delay)
    let transitionTimer: number | undefined
    if (snapshot && syncFailures === 0) {
      const transitions = snapshot.phase === 'playing'
        ? [snapshot.deadline, snapshot.revealUntil, snapshot.peekUntil]
        : [snapshot.autoAdvanceAt]
      const deadlines = transitions.filter((value): value is number => typeof value === 'number')
      if (deadlines.length) {
        const elapsed = performance.now() - clock.received
        const remaining = Math.min(...deadlines) - snapshot.server_now - elapsed
        transitionTimer = window.setTimeout(() => { void refresh() }, Math.max(30, remaining + 30))
      }
    }
    return () => { window.clearTimeout(fallbackTimer); window.clearTimeout(transitionTimer) }
  }, [snapshot, busy, syncFailures, clock.received, refresh])
  useEffect(() => {
    const timer = window.setInterval(() => setElapsed(Math.max(0, performance.now() - clock.received)), 100)
    return () => window.clearInterval(timer)
  }, [clock])
  const musicScene = snapshot?.phase === 'playing' || snapshot?.phase === 'round-result' ? 'play' : snapshot?.phase === 'finished' || snapshot?.phase === 'expired' || snapshot?.phase === 'abandoned' ? 'silent' : 'lobby'
  useEffect(() => {
    if (musicScene === 'play') audio.controls.start()
    else if (musicScene === 'silent') audio.controls.stopMusic()
    else audio.controls.lobby()
  }, [musicScene, audio.controls])
  useEffect(() => {
    return () => audio.controls.pause()
  }, [audio.controls])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [snapshot?.phase, snapshot?.index])
  useEffect(() => {
    if (!snapshot) return
    const previous = previousPower.current
    const current = { used: snapshot.powerUpsUsed ?? 0, charges: snapshot.charges ?? 0 }
    previousPower.current = current
    if (previous && current.charges > previous.charges) { audio.controls.playStreak(); fireArcadeConfetti('streak') }
    else if (previous && current.used > previous.used) audio.controls.playPowerUp()
  }, [snapshot, audio.controls])
  const canSendAssessmentCommand = () => !document.hidden && (!assessmentFullscreen || Boolean(document.fullscreenElement))
  const send = async (input: Pending) => {
    if (inFlight.current) return
    const assessmentCommand = input.run.flow?.mode === 'assessment'
    if (assessmentCommand && !canSendAssessmentCommand()) return
    inFlight.current = true; setBusy(true); setPending(input); pendingRef.current = input; setError('')
    setOtherAssessment(null)
    try {
      const key = assessmentCommand ? await assessmentTabKey() : undefined
      if (!active.current || (assessmentCommand && !canSendAssessmentCommand())) return
      const next = await arcadeApi.command(input.run, input.action, input.id, input.command, key)
      if (!active.current) return
      apply(next); setPending(null); pendingRef.current = null
      if ((next.powerUpsUsed ?? 0) > (input.run.powerUpsUsed ?? 0) || (next.charges ?? 0) > (input.run.charges ?? 0)) { /* Dedicated cue follows the confirmed state change. */ }
      else if (next.phase === 'finished') {
        if (!finishCelebrated.current) {
          finishCelebrated.current = true
          audio.controls.stopMusic()
          if (next.record?.new_top_score) audio.controls.playRecord()
          else audio.controls.playFinish()
          fireArcadeConfetti('finish')
        }
      }
      else if (assessmentCommand && input.action === 'challenge') audio.controls.playClick()
      else if (next.feedback === 'found') audio.controls.playFound()
      else if (next.feedback === 'complete' || next.feedback === 'finish') { audio.controls.playFound(); fireArcadeConfetti('round') }
      else if (next.feedback === 'miss' || next.feedback === 'incorrect') audio.controls.playWrong()
      else if (next.feedback === 'start') audio.controls.playStart()
      else audio.controls.playClick()
    } catch (problem) {
      if (!active.current) return
      if (problem instanceof PlayApiError && problem.status === 409) {
        const payload = problem.payload as { data?: ArcadeSnapshot; other_run_id?: string | null }
        if (payload.data?.phase) apply(payload.data)
        setPending(null); pendingRef.current = null
        if (problem.code?.startsWith('assessment_')) {
          setOtherAssessment(payload.other_run_id ?? null)
          setError(problem.message)
        } else setError('Progres sudah disinkronkan. Coba tindakanmu lagi.')
      } else {
        if (problem instanceof PlayApiError && problem.status === 401) setLogin(true)
        if (problem instanceof PlayApiError && problem.status >= 400 && problem.status < 500) {
          setPending(null); pendingRef.current = null
          if (input.action === 'start' && !assessmentCommand) {
            const access = (problem.payload as { data?: { access?: ArcadePlayerAccess } } | null)?.data?.access
            if (access) apply({ ...(latest.current ?? input.run), access })
          }
        }
        setError(problem instanceof Error ? problem.message : 'Tindakan belum terkonfirmasi. Sambungkan kembali untuk mencoba ulang.')
      }
    } finally { inFlight.current = false; if (active.current) setBusy(false) }
  }
  useEffect(() => { sendRef.current = send })
  const command = (action: Pending['action'], value?: ChallengeCommand) => {
    if (!snapshot || pending || busy) return
    void send({ run: snapshot, action, command: value, id: crypto.randomUUID() })
  }
  const enterAssessmentFullscreen = async () => {
    const entered = await fullscreen.enter()
    if (entered && pendingRef.current) void send(pendingRef.current)
    return entered
  }
  const changeSession = async (action: 'claim' | 'release') => {
    if (!session || inFlight.current || pendingRef.current) return
    if (action === 'release' && !await confirm({
      title: 'Lepaskan sesi perangkat ini?',
      message: 'Kamu bisa melanjutkan percobaan yang sama dari perangkat lain. Jawaban yang tersimpan dan timer tetap berjalan.',
      confirmLabel: 'Lepaskan sesi',
    })) return
    if (inFlight.current || pendingRef.current) return
    if (action === 'claim' && assessmentFullscreen && !await assessmentFullscreen.enter()) return
    if (inFlight.current || pendingRef.current) return
    inFlight.current = true; setBusy(true); setError('')
    try {
      const next = await arcadeApi.changeAssessmentSession(runId, await assessmentTabKey(), action, session.revision)
      if (!active.current) return
      apply(next)
      if (action === 'release') void fullscreen.exit()
    } catch (problem) {
      if (!active.current) return
      if (problem instanceof PlayApiError) {
        const current = (problem.payload as { data?: ArcadeSnapshot } | null)?.data
        if (current?.id === runId) apply(current)
        if (problem.status === 401) setLogin(true)
      }
      setError(problem instanceof Error ? problem.message : 'Sesi belum dapat diperbarui. Coba lagi.')
    } finally { inFlight.current = false; if (active.current) setBusy(false) }
  }
  const terminalAssessment = isAssessment && ['finished', 'expired', 'abandoned'].includes(snapshot.phase)
  const exitFullscreen = fullscreen.exit
  useEffect(() => { if (terminalAssessment) void exitFullscreen() }, [terminalAssessment, exitFullscreen])
  const remaining = snapshot?.deadline === null || !snapshot ? 0 : Math.max(0, snapshot.deadline - (clock.server + elapsed))
  const beepSecond = useRef<number | null>(null)
  useEffect(() => {
    const second = Math.ceil(remaining / 1000)
    if (snapshot?.phase === 'playing' && second > 0 && second <= 5 && second !== beepSecond.current) audio.controls.playBeep()
    beepSecond.current = second
  }, [remaining, snapshot?.phase, audio.controls])
  const replay = async () => {
    if (!snapshot || retrying) return
    if (isMission && onMissions) { onMissions(); return }
    setRetrying(true)
    try {
      const next = await arcadeApi.createRun(snapshot.pack_id, replayId.current, snapshot.version)
      onStart(next.id)
    }
    catch (problem) {
      if (problem instanceof PlayApiError) {
        const nextAccess = (problem.payload as { data?: { access?: ArcadePlayerAccess } } | null)?.data?.access
        if (nextAccess) setSnapshot(current => current ? { ...current, access: nextAccess } : current)
      }
      setError(problem instanceof Error ? problem.message : 'Putaran baru belum tersedia.')
    }
    finally { setRetrying(false) }
  }
  const q = snapshot?.question
  const score = snapshot?.score ?? 0
  const viewNow = clock.received + elapsed
  const viewDeadline = (value: number | null | undefined) => value == null || !snapshot ? null : clock.received + value - snapshot.server_now
  const revealUntil = viewDeadline(snapshot?.revealUntil)
  const peekUntil = viewDeadline(snapshot?.peekUntil)
  const powerUpsEnabled = !!snapshot && snapshot.flow?.mode !== 'assessment' && snapshot.flow?.mode !== 'mission' && (['arcade.competitive.v2', 'arcade.competitive.v3', 'arcade.competitive.v4', 'arcade.competitive.v5'].includes(snapshot.ruleset) || isAccuracyRuleset(snapshot.ruleset))
  const run: ArcadeRun | null = snapshot ? {
    pack: { id: snapshot.pack_id, revision: snapshot.version, title: snapshot.title, description: '', flow: snapshot.flow, questions: [snapshot.question] },
    seed: 0, ruleset: ARCADE_RULESET, puzzles: [snapshot.puzzle], decks: [snapshot.deck], orders: [snapshot.order],
    phase: snapshot.phase === 'expired' || snapshot.phase === 'abandoned' ? 'finished' : snapshot.phase, index: 0, found: snapshot.found, remainingMs: remaining, deadline: snapshot.deadline,
    results: snapshot.results, events: [], opened: revealUntil !== null && revealUntil <= viewNow ? [] : snapshot.opened, revealUntil, arrangement: snapshot.arrangement, fill: snapshot.fill, hintUsed: snapshot.hintUsed,
    streak: snapshot.streak ?? 0, charges: snapshot.charges ?? 0, powerUpsUsed: snapshot.powerUpsUsed ?? 0, roundPowerUpsUsed: snapshot.roundPowerUpsUsed ?? 0, mistakes: snapshot.mistakes ?? 0,
    budgetSeconds: snapshot.timer_seconds ?? undefined, wordHint: snapshot.wordHint ?? null, peekUntil, eliminatedChoices: snapshot.eliminatedChoices ?? [],
    accuracyScoring: isAccuracyRuleset(snapshot.ruleset),
    memoryPenalty: snapshot.ruleset === ACCURACY_RULESET,
  } : null
  const recoveryAction = login
    ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk kembali</a>
    : <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => {
      if (pending && isAssessment) void enterAssessmentFullscreen()
      else if (pending) void send(pending)
      else void refresh()
    }}>{pending ? 'Kirim ulang tindakan' : 'Sambungkan kembali'}</button>
  const recoveryHeadline = login
    ? 'Sesi akunmu berakhir'
    : pending
      ? 'Koneksi terputus — tindakan belum terkirim'
      : 'Koneksi ke server terputus'
  const recoveryHint = login
    ? 'Masuk kembali ke akunmu untuk melanjutkan putaran.'
    : pending
      ? 'Pastikan internet atau tethering aktif, lalu ketuk tombol di bawah. Tindakan akan dikirim ulang otomatis saat koneksi kembali.'
      : 'Pastikan internet atau tethering aktif, lalu ketuk tombol di bawah untuk menyambungkan ulang.'
  if (isAssessment && snapshot && (snapshot.phase === 'playing' || snapshot.phase === 'round-result') && (sessionBlocked || (assessmentFullscreen && !assessmentFullscreen.active))) {
    const waiting = session?.status === 'locked'
    const retrySeconds = waiting ? Math.max(0, Math.ceil((session.retry_after_ms - elapsed) / 1000)) : 0
    return <ArcadeStage onBack={onLobby} hideFullscreen backLabel="Kembali ke lobby" label="Akses pengerjaan Asesmen">
      <section className="am-finish am-ready">
        <span className="am-stage-eyebrow">{snapshot.title}</span>
        <h1>{waiting ? 'Asesmen sedang dikerjakan di sesi lain' : sessionBlocked ? 'Lanjutkan asesmen di sini' : 'Aktifkan layar penuh'}</h1>
        <p className="am-stage-caption">{waiting
          ? 'Kembali ke sesi sebelumnya atau minta guru melepaskan perangkat lama. Kamu juga bisa pindah setelah sesi lama berhenti mengirim sinyal.'
          : 'Jawaban tersimpan. Timer tetap berjalan selama pengerjaan.'}</p>
        {retrySeconds > 0 && <p className="am-stage-caption">Pindah tersedia setelah sesi lama tidak aktif selama {retrySeconds} detik lagi.</p>}
        <p className="am-stage-caption">Sisa waktu {Math.ceil(remaining / 1000)} detik</p>
        {(error || fullscreen.error) && <p role="alert">{error || fullscreen.error}</p>}
        <div className="am-finish-actions">
          {login ? recoveryAction : waiting
            ? <button type="button" className="am-stage-secondary" disabled={busy} onClick={() => void refresh()}>Periksa sesi</button>
            : <button type="button" className="am-launch-play" disabled={busy || fullscreen.pending} onClick={() => {
              if (sessionBlocked) void changeSession('claim')
              else void enterAssessmentFullscreen()
            }}>{sessionBlocked ? 'Pindahkan pengerjaan ke sini' : 'Aktifkan layar penuh'}</button>}
          {session?.status === 'owned' && !pending && <button type="button" className="am-stage-secondary" disabled={busy} onClick={() => void changeSession('release')}>Lepaskan sesi perangkat ini</button>}
        </div>
      </section>
    </ArcadeStage>
  }
  if (snapshot && q && run && (snapshot.phase === 'playing' || snapshot.phase === 'round-result')) {
    const lastResult = snapshot.results.at(-1)
    const result = snapshot.phase === 'round-result' ? (isAssessment ? <div className="am-summary">
      <span className="ws-eyebrow">Asesmen · Soal {snapshot.index + 1} / {snapshot.count}</span>
      <h1>Jawaban tersimpan.</h1>
    </div> : <div className="am-summary"><span className="ws-eyebrow">{snapshot.flow ? FLOW_LABELS[snapshot.flow.mode] + ' · ' : ''}Soal {snapshot.index + 1} / {snapshot.count}</span><h1>{lastResult?.status === 'complete' ? 'Tantangan ditaklukkan!' : lastResult?.status === 'timeout' ? 'Waktu habis. Terus berjuang!' : 'Belum tepat. Lanjutkan!'}</h1><strong className="am-final-score">+{lastResult?.score}<small>POIN SOAL INI</small></strong>{q.type === 'memory' && lastResult?.mistakes ? <p className="am-result-power">Salah pasangan: {lastResult.mistakes} · penalti −{lastResult.mistakes * MEMORY_MISTAKE_POINTS} poin &amp; −{lastResult.mistakes * MEMORY_MISTAKE_MS / 1000} detik</p> : null}{snapshot.solution ? <AnswerReview question={snapshot.solution} /> : !snapshot.flow && (q.type === 'multiple-choice' || q.type === 'image-quiz' || q.type === 'audio-quiz') ? <AnswerReview question={q} /> : !snapshot.flow && q.type === 'true-false' && typeof q.answer === 'boolean' ? <AnswerReview question={q} /> : null}{powerUpsEnabled && <p className="am-result-power">Streak {run.streak}/3 · {run.charges}/3 charge · {lastResult?.powerUpsUsed ?? 0} bantuan pada soal ini</p>}<p>Total sementara: {score.toLocaleString('id-ID')} poin. {snapshot.autoAdvanceAt != null ? 'Lanjut otomatis…' : snapshot.flow?.mode === 'staged' ? 'Babak selesai. Mulai babak berikutnya saat siap.' : 'Waktu soal berikutnya dimulai setelah lanjut.'}</p></div>) : undefined
    const networkOverlay = error && (pending || login) ? <div className="ap-network-card" role="alert">
      <div className="ap-network-card-head">
        <span className="ap-network-icon" aria-hidden="true"><Icon name="alert" /></span>
        <div><h2>{recoveryHeadline}</h2><p>{recoveryHint}</p></div>
      </div>
      <div className="ap-network-card-actions">{recoveryAction}<ReadMore title="Status koneksi" label="Lihat status koneksi">{error}</ReadMore></div>
    </div> : undefined
    return <ArcadePlayLayout competitive confirmExit={false} run={run} modeLabel={mission ? `Misi · ${mission.stage_title ?? `Tahap ${mission.stage_index + 1}`}` : undefined} now={viewNow} remaining={remaining} score={score} index={snapshot.index} count={snapshot.count} presentation={snapshot.presentation} powerEnabled={powerUpsEnabled} assessment={isAssessment} blocked={busy || !!pending} sending={slowSend} onAction={(value) => command('challenge', value)} onExit={isMission ? (onMissions ?? onLobby) : onLobby} exitLabel={isMission ? 'Kembali ke peta misi' : 'Kembali ke lobby'} result={result} onRefresh={refresh} onReleaseAssessment={session?.status === 'owned' ? () => void changeSession('release') : undefined}
      resultAction={result && snapshot.autoAdvanceAt != null ? <span role="status">Lanjut otomatis…</span> : result ? <button type="button" className="ui-button ui-button-primary" disabled={busy || !!pending} onClick={() => command('next')}>{snapshot.flow?.mode === 'staged' && snapshot.index + 1 < snapshot.count ? 'Mulai babak berikutnya' : snapshot.index + 1 < snapshot.count ? 'Lanjut ke soal ' + (snapshot.index + 2) : 'Simpan dan lihat hasil'}</button> : undefined}
      feedback={pending && !busy ? 'Koneksi terputus. Ketuk Kirim ulang tindakan.' : busy ? 'Memeriksa…' : remaining === 0 ? 'Menyinkronkan hasil waktu habis…' : isAssessment ? '' : snapshot.feedback === 'found' ? 'Benar! Teruskan.' : snapshot.feedback === 'miss' ? q.type === 'memory' && snapshot.ruleset === ACCURACY_RULESET ? `Belum cocok! −${MEMORY_MISTAKE_POINTS} poin & −${MEMORY_MISTAKE_MS / 1000} detik. Ingat letak kartunya.` : 'Belum tepat, coba lagi.' : snapshot.feedback === 'hint' ? 'Clue terbuka · hasil soal dikurangi 50 poin.' : snapshot.feedback === 'power-up' ? 'Bantuan aktif. Waktu tetap berjalan.' : 'Ayo kejar waktunya!'}
      networkOverlay={networkOverlay}
      network={error && !pending && !login ? <><Icon name="alert" className="ap-network-badge" /><ReadMore title="Status koneksi" label="Lihat status koneksi">{error}</ReadMore><span role="alert">Koneksi terputus.</span>{recoveryAction}</> : undefined} />
  }
  const stageError = otherAssessment ? <div className="am-stage-error" role="alert">
    <p>Selesaikan asesmen yang sedang aktif sebelum memulai asesmen lain.</p>
    <div className="am-stage-error-actions"><button type="button" className="ui-button ui-button-primary" onClick={() => onStart(otherAssessment)}>Buka asesmen aktif</button></div>
  </div> : error && <div className="am-stage-error" role="alert">
    <div className="am-stage-error-head">
      <Icon name="alert" />
      <div><strong>{recoveryHeadline}</strong><p>{recoveryHint}</p></div>
    </div>
    <div className="am-stage-error-actions">{recoveryAction}<ReadMore title="Status koneksi" label="Lihat status koneksi">{error}</ReadMore></div>
  </div>
  const leaderboardDialog = popup === 'ranking' && rankingPack && <GameDialog title={isAssessment ? 'Papan Rekor' : 'Leaderboard'} onClose={() => setPopup(null)}><ArcadeLeaderboard state={ranking} title={rankingPack.title} /></GameDialog>
  if (readyRun) {
    if (loadingCover) return <ArcadeStage onBack={onCoverBack}><p role="status">Memuat cover paket…</p>{stageError}</ArcadeStage>

    const detail = coverDetail
    const pack: ArcadeCatalogPack = {
      ...detail,
      id: readyRun.pack_id, title: readyRun.title, version: readyRun.version,
      subject: detail?.subject ?? '', description: detail?.description ?? '', types: detail?.types ?? [],
      questions_count: readyRun.count, ruleset: readyRun.ruleset, flow: readyRun.flow,
      friday_prize_date: readyRun.friday_prize_date,
      my_access: readyRun.access ?? detail?.my_access,
    }
    const blocked = blockedPackLabel(pack)
    const canStart = !login && !blocked && (pack.my_access?.can_start_new ?? true)
    const mode = readyRun.flow?.mode
    const variant: ArcadeReadyVariant = mode === 'sprint' || mode === 'learn' || mode === 'staged' ? mode : 'classic'
    return <ArcadeStage onBack={onCoverBack} backLabel="Kembali ke lobby" sharePack={pack}>
      <ArcadePackCover pack={pack} headingRef={heading} ranking={ranking} signedIn={!login} animateEntrance={!launch}
        onRanking={() => setPopup('ranking')} onInfo={() => setPopup('info')} onHistory={onHistory}
        actions={<button ref={readyButton} type="button" className={`am-launch-play${canStart ? '' : ' is-blocked'}`}
          disabled={!canStart || busy || !!pending} aria-haspopup={canStart ? 'dialog' : undefined}
          onClick={() => { setError(''); setReadinessOpen(true) }}>
          <Icon name={canStart ? 'play' : 'lock'} />
          {busy ? 'Menyiapkan…' : blocked || (pack.my_access?.is_owner_preview ? 'Uji coba paket' : 'Mainkan')}
        </button>}>
        {error && !pending && !login ? <div className="am-stage-error" role="alert">
          <p>{error}</p>
          <div className="am-stage-error-actions">{recoveryAction}</div>
        </div> : stageError}
      </ArcadePackCover>
      {readinessOpen && canStart && !busy && !pending && !popup && <ArcadeSprintReady variant={variant}
        seconds={readyRun.flow?.seconds ?? 0} questions={readyRun.count} accuracyScoring={isAccuracyRuleset(readyRun.ruleset)}
        onCancel={() => {
          setReadinessOpen(false)
          requestAnimationFrame(() => readyButton.current?.focus({ preventScroll: true }))
        }} onStart={() => { setReadinessOpen(false); command('start') }} />}
      {leaderboardDialog}
      {popup === 'info' && <GameDialog title="Info dan cara main" onClose={() => setPopup(null)}><ArcadePackInfo pack={pack} /></GameDialog>}
    </ArcadeStage>
  }

  const assessmentSharePack = assessmentCover ? {
    id: assessmentCover.pack_id, title: assessmentCover.title, short_code: coverDetail?.short_code,
  } : undefined
  return <ArcadeStage onBack={onLobby} onHistory={assessmentCover ? undefined : onHistory} hideFullscreen={isAssessment} backLabel="Kembali ke lobby" label="Hasil dan persiapan Arcade" sharePack={assessmentSharePack}>
    {assessmentCover ? <ArcadeAssessmentCover snapshot={assessmentCover} detail={coverDetail} headingRef={heading} ranking={ranking} busy={busy || !!pending} canStart={canStartAssessment}
      onStart={() => setAssessmentReadyOpen(true)} onRanking={() => setPopup('ranking')} onHistory={onHistory} onInfo={() => setPopup('info')}>
      {stageError}
    </ArcadeAssessmentCover> : <section className="am-finish">
      {!snapshot || !q || !run ? <p role="status">Memuat putaran tersimpan…</p> : <>
        <div className="am-finish-emblem" aria-hidden="true"><Icon name={snapshot.phase === 'expired' || snapshot.phase === 'abandoned' ? 'clock' : mission ? (mission.passed ? 'crown' : 'shield') : isAssessment ? 'shield' : snapshot.record?.new_top_score ? 'crown' : 'trophy'} /></div>
        <span className="am-stage-eyebrow">{snapshot.phase === 'abandoned' ? 'Putaran dihentikan' : snapshot.phase === 'expired' ? 'Putaran kedaluwarsa' : mission ? `Misi · Tahap ${mission.stage_index + 1} / ${mission.stage_count}` : isAssessment ? `${snapshot.run_kind === 'remedial' ? 'Remedial' : 'Asesmen'} · Percobaan ${snapshot.attempt_number ?? '—'}` : snapshot.record?.ranked === false || snapshot.access?.is_teacher ? 'Uji coba akun guru' : 'Hasil tersimpan'}</span>
        <h1 ref={heading} tabIndex={-1}>{mission ? (mission.passed ? 'Tahap lulus!' : 'Tahap belum lulus.') : snapshot.phase === 'abandoned' ? 'Sesi ini telah dihentikan.' : snapshot.phase === 'expired' ? (isAssessment ? 'Waktu asesmen habis.' : 'Mulai tantangan baru, yuk.') : isAssessment ? (snapshot.run_kind === 'remedial' ? 'Nilai remedial tersimpan.' : 'Nilai percobaan tersimpan.') : snapshot.record?.ranked === false || snapshot.access?.is_teacher ? 'Uji coba selesai!' : 'Rekormu sudah tercatat!'}</h1>
        <p className="am-stage-caption">{mission?.stage_title ? `${snapshot.title} · ${mission.stage_title}` : snapshot.title}</p>
        {(snapshot.record?.ranked === false || snapshot.access?.is_teacher) && (
          <p className="am-stage-caption am-access-preview-note">
            Mode akun guru: skor ini tidak masuk leaderboard maupun laporan siswa.
          </p>
        )}
        {snapshot.phase === 'finished' && !mission && snapshot.record?.new_top_score && snapshot.record?.ranked !== false && !isAssessment && <p className="am-new-record"><Icon name="spark" />Rekor tertinggi baru saat finis!</p>}
        <div className="am-result-metrics">
          <div className="am-finish-score"><strong>{mission ? Math.round(mission.ratio * 100) : score.toLocaleString('id-ID')}{mission ? <small>%</small> : isAssessment && <small>/100</small>}</strong><span>{mission ? `KETEPATAN TAHAP · AMBANG LULUS ${mission.passing_score ?? '—'}%` : snapshot.phase === 'expired' || snapshot.phase === 'abandoned' ? (isAssessment ? 'NILAI SEMENTARA' : 'POIN SEMENTARA · TIDAK DIPERINGKATKAN') : snapshot.record?.ranked === false || snapshot.access?.is_teacher ? 'POIN UJI COBA GURU' : isAssessment ? 'NILAI PERCOBAAN' : 'POIN PUTARAN'}</span></div>
          {isAssessment && assessment && <div className="am-finish-score"><strong>{(assessment.standalone_remedial ? assessment.latest_score : assessment.average)?.toLocaleString('id-ID') ?? '—'}</strong><span>{assessment.standalone_remedial ? 'NILAI' : assessment.final ? 'NILAI' : 'RE-RATA SEMENTARA'} · {ASSESSMENT_STATUS_LABELS[assessment.status] ?? assessment.status}</span></div>}
          {!isAssessment && !mission && snapshot.phase === 'finished' && snapshot.record?.ranked !== false && !snapshot.access?.is_teacher && <button type="button" className="am-personal-badge" onClick={() => setPopup('ranking')} aria-haspopup="dialog"><Icon name="trophy" /><strong>{ranking.ranking?.me ? '#' + ranking.ranking.me.rank : ranking.error || ranking.ranking ? '—' : '…'}</strong><span>PERINGKAT TERBAIKMU</span>{ranking.ranking?.me && <small>Rekor {ranking.ranking.me.score.toLocaleString('id-ID')} poin</small>}</button>}
        </div>
        {snapshot.active_ms != null && <span className="am-time-badge" title={'Waktu aktif ' + formatActiveTime(snapshot.active_ms, true) + ' (menit:detik,milidetik)'} aria-label={'Waktu aktif ' + formatActiveTime(snapshot.active_ms, true) + ' (menit:detik,milidetik)'} tabIndex={0}><Icon name="clock" />{formatActiveTime(snapshot.active_ms)}</span>}
        {isAssessment && snapshot.phase === 'finished' && <p className="am-stage-caption">{snapshot.correct_count ?? 0} benar dari {snapshot.questions_total ?? snapshot.count} soal. Nilai dihitung dari seluruh soal terbit.</p>}
        {mission && <p className="am-stage-caption am-access-finish-note">{mission.passed ? (mission.result?.next_stage != null ? `Tahap ${mission.stage_index + 2} sudah terbuka di peta misi.` : 'Semua tahap misi selesai!') : 'Ketepatan dihitung dari rata-rata unit benar tiap soal; kecepatan tidak menambah nilai. Kamu bisa mencoba ulang sesuai aturan misi.'}{mission.result ? ` Percobaan ke-${mission.result.attempts}${mission.result.passed && mission.result.passed_at ? ' · lulus' : ''}.` : ''}</p>}
        {!isAssessment && !mission && snapshot.phase === 'finished' && <ArcadeRecordBadge state={ranking} onClick={() => setPopup('ranking')} />}
        {!isAssessment && !mission && snapshot.phase === 'finished' && <ArcadeTrainingTarget completed={snapshot.results.filter(result => result.status === 'complete').length} total={snapshot.count} />}
        {isAssessment && assessment && (
          <p className="am-stage-caption am-access-finish-note">
            {assessment.remedial?.assigned && <>Remedial {assessment.remedial.used ? 'sudah dikerjakan' : assessment.remedial.open ? 'tersedia' : 'belum dibuka'} · </>}
            Target ketuntasan {assessment.passing_score} · {assessment.review_policy === 'after_attempts_exhausted' ? 'pembahasan dibuka setelah jatah percobaanmu habis' : assessment.review_policy === 'after_all_participants_exhausted' ? 'pembahasan dibuka setelah semua peserta habis jatah' : 'pembahasan mengikuti jadwal rilis bersama'}
            {assessment.remaining_attempts != null ? ` · sisa ${assessment.remaining_attempts} kesempatan` : ''}
          </p>
        )}
        {!isAssessment && snapshot.access && (snapshot.access.max_attempts != null || snapshot.access.schedule_status !== 'always') && (
          <p className="am-stage-caption am-access-finish-note">
            {snapshot.access.max_attempts != null ? describeAccessQuota(snapshot.access) : ''}
            {snapshot.access.max_attempts != null && snapshot.access.schedule_status !== 'always' ? ' · ' : ''}
            {snapshot.access.schedule_status !== 'always' ? describePackSchedule(snapshot.access) : ''}
          </p>
        )}
        <div className="am-finish-actions">
          {mission ? (
            <button type="button" className="am-launch-play" onClick={() => (onMissions ?? onLobby)()}>
              <Icon name="layers" />Kembali ke peta misi
            </button>
          ) : isAssessment && assessment ? (
            assessment.ongoing_run ? (
              <button type="button" className="am-launch-play" onClick={() => onStart(assessment.ongoing_run!.id)}>
                <Icon name="play" />Lanjut
              </button>
            ) : assessment.can_start_remedial ? (
              <button type="button" className="am-launch-play" disabled={retrying} onClick={() => { void replay() }}>
                <Icon name="refresh" />{retrying ? 'Menyiapkan…' : 'Remedial'}
              </button>
            ) : assessment.can_start_new ? (
              <button type="button" className="am-launch-play" disabled={retrying} onClick={() => { void replay() }}>
                <Icon name="refresh" />{retrying ? 'Menyiapkan…' : `Main ${(assessment.used_attempts ?? 0) + 1}`}
              </button>
            ) : (
              <button type="button" className="am-launch-play is-blocked" disabled>
                <Icon name={assessment.blocked_reason === 'pack_locked' ? 'lock' : assessment.blocked_reason === 'not_open_yet' ? 'clock' : 'check'} />
                {assessment.blocked_reason === 'pack_locked' ? 'Sedang dikunci guru'
                  : assessment.blocked_reason === 'not_open_yet' ? 'Belum dibuka'
                    : assessment.blocked_reason === 'schedule_closed' ? 'Ditutup'
                      : assessment.blocked_reason === 'not_eligible' ? 'Tidak terdaftar sebagai peserta'
                        : assessment.final ? 'Kesempatan utama selesai' : 'Kesempatan bermain habis'}
              </button>
            )
          ) : snapshot.access && !snapshot.access.can_start_new && !snapshot.access.ongoing_run ? (
            <button type="button" className="am-launch-play is-blocked" disabled>
              <Icon name={snapshot.access.blocked_reason === 'pack_locked' ? 'lock' : 'clock'} />
              {snapshot.access.blocked_reason === 'pack_locked'
                ? 'Sedang dikunci guru'
                : snapshot.access.blocked_reason === 'attempt_limit_reached'
                  ? 'Kesempatan bermain habis'
                  : snapshot.access.blocked_reason === 'not_open_yet'
                    ? 'Belum dibuka'
                    : 'Ditutup'}
            </button>
          ) : snapshot.access?.ongoing_run ? (
            <button type="button" className="am-launch-play" onClick={() => onStart(snapshot.access!.ongoing_run!.id)}>
              <Icon name="play" />Lanjut
            </button>
          ) : (
            <button type="button" className="am-launch-play" disabled={retrying} onClick={() => { void replay() }}>
              <Icon name="refresh" />{retrying ? 'Menyiapkan…' : 'Main lagi, kejar rekor'}
            </button>
          )}
          {snapshot.phase === 'finished' && !mission && !assessment?.standalone_remedial && <button type="button" className="am-stage-secondary" onClick={() => setPopup('ranking')} aria-haspopup="dialog"><Icon name="trophy" />{isAssessment ? 'Papan Rekor' : 'Leaderboard'}</button>}
          {canViewReview && <button type="button" className="am-stage-secondary am-review-button" onClick={() => setPopup('details')} aria-label="Lihat pembahasan" title="Lihat pembahasan" aria-haspopup="dialog"><Icon name="grid" />Lihat pembahasan</button>}
        </div>
        {prizeDate && <ArcadeFridayPrizeCard key={snapshot.pack_id} packId={snapshot.pack_id} date={prizeDate} />}
        {prizeDate && !canViewReview && <p className="am-stage-caption">Pembahasan dibuka pukul 22.00 WITA.</p>}
      </>}
      <ArcadeHistoryButton onClick={onHistory} />
      {stageError}
    </section>}
    {assessmentCover && canStartAssessment && assessmentReadyOpen && <ArcadeAssessmentReady snapshot={assessmentCover} busy={busy || !!pending} fullscreen={assessmentFullscreen} onCancel={() => { setAssessmentReadyOpen(false); if (fullscreen.active) void fullscreen.exit() }} onStart={() => { setAssessmentReadyOpen(false); command('start') }} />}
    {leaderboardDialog}
    {popup === 'details' && snapshot && run && (snapshot.phase === 'finished' || snapshot.phase === 'expired' || snapshot.phase === 'abandoned') && canViewReview && <GameDialog title="Pembahasan putaran" onClose={() => setPopup(null)}>{snapshot.review?.length ? <ArcadeReview questions={snapshot.review} results={snapshot.results} /> : null}{powerUpsEnabled && <p className="am-result-power">{run.powerUpsUsed} power-up dipakai · {run.charges} charge tersisa</p>}{!snapshot.review?.length && <ol className="am-round-list" aria-label="Hasil setiap soal">{snapshot.results.map((result, index) => <li key={result.questionId}><span className="am-number">{index + 1}</span><div><strong>{result.title}</strong><p>{QUESTION_LABELS[result.questionType]} · {result.found}/{result.total} tuntas{result.powerUpsUsed ? ` · ${result.powerUpsUsed} bantuan` : ''}</p></div><strong>+{result.score}</strong></li>)}</ol>}</GameDialog>}
    {popup === 'info' && q && <GameDialog title="Cara main" onClose={() => setPopup(null)}><p>{instructions(q, snapshot?.flow, isAccuracyRuleset(snapshot?.ruleset))}</p><p>Waktu tetap berjalan saat meninggalkan tab. Kamu bisa melanjutkan putaran tersimpan setelah memuat ulang.</p>{isAssessment && <p>Nilai percobaan adalah 100 × jumlah benar ÷ jumlah soal terbit. {assessment?.standalone_remedial ? 'Nilai remedial diambil dari percobaan sah terakhir.' : 'Nilai akhir adalah rata-rata semua percobaan sah.'}</p>}</GameDialog>}
  </ArcadeStage>
}
