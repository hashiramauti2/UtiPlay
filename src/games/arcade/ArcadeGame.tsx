import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { AppHeader } from '../../ui/AppHeader'
import { Icon } from '../../ui/Icon'
import { useUi } from '../../ui/UiContext'
import { canAccessStudio } from '../../auth/studio-access'
import { playApi, playLoginUrl } from '../../services/play-api'
import { ArcadeAudioProvider } from './ArcadeAudio'
import { useArcadeAudio } from './arcade-audio'
import { ArcadeLobby } from './ArcadeLobby'
import { ArcadeAssessments } from './ArcadeAssessments'
import { ArcadeMissions } from './ArcadeMissions'
import { ArcadePracticeIntro } from './ArcadePracticeIntro'
import { AssessmentPreviewReady, AssessmentPreviewResult } from './ArcadeAssessmentPreview'
import { previewAverage, type AssessmentPreviewAttempt } from './assessment-preview'
import { AnswerReview, ArcadeReview } from './ArcadeReview'
import { GameDialog } from '../shared/GameDialog'
import { sharedArcadeTime, FLOW_LABELS } from './engine'
import { ArcadeOnline, type ArcadeReadyLaunch } from './ArcadeOnline'
import { ArcadeHistory } from './ArcadeHistory'
import { ArcadeTrainingTarget } from './ArcadeTrainingTarget'
import { ArcadePlayLayout } from './ArcadePlayLayout'
import { GameViewport } from '../shared/GameViewport'
import { usePracticeNavigation } from './use-practice-navigation'
import { useArcadePresence, useReportArcadeProgress, type ArcadeProgressReporter } from './use-arcade-presence'
import type { ArcadeActivityProgress } from '../../services/presence-api'
import { loadArcadeDrafts } from './drafts'
import { ARCADE_PRACTICE_PACKS, ARCADE_TYPE_PRACTICES, isArcadePracticeSample, MEMORY_MISTAKE_MS, MEMORY_MISTAKE_POINTS, QUESTION_LABELS, practicePack, applyChallenge, createArcadeRun, instructions, nextArcadeRound, pauseArcade, remainingTime, resumeArcade, startArcadeRound, tickArcade, totalUnits, unitLabel, validateArcadePack, type ArcadePack, type ArcadeRun, type ChallengeCommand } from './engine'
import { fireArcadeConfetti } from './arcade-fx'
import '../word-search/word-search.css'
import '../../landing/landing.css'
import './arcade-mode.css'
import './arcade-lobby.css'

type Action = { type: 'start' | 'tick' | 'pause' | 'resume' | 'next'; now: number } | { type: 'challenge'; now: number; command: ChallengeCommand }
type ViewState = { run: ArcadeRun; now: number; message: string }
function reducer(state: ViewState, action: Action): ViewState {
  const { run } = state
  let next = run
  let message = state.message
  switch (action.type) {
    case 'start': next = startArcadeRound(run, action.now); break
    case 'tick': next = tickArcade(run, action.now); if (next.index !== run.index) message = instructions(next.pack.questions[next.index], next.pack.flow); break
    case 'pause': next = pauseArcade(run, action.now); break
    case 'resume': next = resumeArcade(run, action.now); break
    case 'next': next = nextArcadeRound(run, action.now); message = instructions(next.pack.questions[next.index], next.pack.flow); break
    case 'challenge': {
      next = applyChallenge(run, action.command, action.now)
      const question = run.pack.questions[run.index]
      const lastEvent = next.events.at(-1)?.type
      if (next.powerUpsUsed > run.powerUpsUsed) {
        message = question.type === 'word-search' ? `Huruf awal ${next.wordHint?.word} ditandai. Temukan kata itu!` : question.type === 'memory' ? 'Intip aktif. Ingat letak kartu; waktu tetap berjalan.' : question.type === 'matching' ? 'Satu pasangan dibantu. Waktu tetap berjalan.' : '50:50 aktif. Pilih dari dua jawaban yang tersisa.'
      } else if (lastEvent === 'miss' && next.phase === 'playing' && (question.type === 'ordering' || question.type === 'hotspot')) {
        message = question.type === 'ordering' ? 'Belum tepat. Posisi yang benar tetap ditandai; perbaiki item yang belum hijau.' : 'Belum tepat. Label yang benar tetap ditandai; pindahkan label yang belum hijau.'
      } else if (next.found.length > run.found.length) {
        if (sharedArcadeTime(run)) message = 'Benar! Teruskan.'
        else if (question.type === 'ordering' || question.type === 'hotspot') message = next.phase === 'round-result' ? (question.type === 'ordering' ? 'Urutan tepat! Semua posisi benar.' : 'Semua label tepat!') : 'Ada yang sudah tepat. Lanjutkan sisanya.'
        else message = question.type === 'word-search' ? `${next.found.at(-1)} ditemukan! +10 detik.` : question.type === 'memory' ? 'Pasangan ditemukan! +5 detik.' : question.type === 'matching' ? 'Pasangan benar! +3 detik.' : 'Benar! Lanjutkan tantangannya.'
      } else if (lastEvent === 'miss') message = question.type === 'memory' ? `Belum cocok! −${MEMORY_MISTAKE_POINTS} poin & −${MEMORY_MISTAKE_MS / 1000} detik. Ingat letak kartunya.` : 'Belum tepat. Periksa lagi dan coba susunan atau pasangan lain.'
      else if (action.command.kind === 'hint') message = 'Clue dibuka. Hasil soal ini dikurangi 50 poin, minimal 0.'
      else if (action.command.kind === 'word') message = 'Pilih kata yang belum ditemukan, dalam satu garis lurus.'
      else message = instructions(question, run.pack.flow)
      break
    }
  }
  return { run: next, now: action.now, message }
}

export function ArcadeGame(props: { previewPack?: ArcadePack; previewAttemptLimit?: number | null; onExit?: () => void }) {
  const framePreview = !props.previewPack && new URLSearchParams(window.location.search).get('view') === 'preview-frame'
  return <ArcadeAudioProvider>{props.previewPack ? <ArcadePractice {...props} /> : framePreview ? <ArcadeFramePreview /> : <ArcadePage />}</ArcadeAudioProvider>
}

function ArcadeFramePreview() {
  const [payload, setPayload] = useState<{ pack: ArcadePack; startImmediately: boolean; nonce: number } | null>(null)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return
      if (event.data?.type !== 'utiplay:arcade-preview') return
      try {
        const pack = validateArcadePack(event.data.pack, false, { preview: true })
        const startImmediately = Boolean(event.data.startImmediately)
        const nonce = typeof event.data.nonce === 'number' ? event.data.nonce : Date.now()
        setPayload({ pack, startImmediately, nonce })
      } catch {
        // Ignore malformed preview messages.
      }
    }
    window.addEventListener('message', onMessage)
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'utiplay:arcade-preview-ready' }, window.location.origin)
    }
    return () => window.removeEventListener('message', onMessage)
  }, [])
  if (!payload) return <div className="ws-shell arcade-scrollbar arcade-mode arcade-mode-embedded"><main className="ws-main"><section className="am-card am-intro"><p>Menyiapkan pratinjau soal…</p></section></main></div>
  return <ArcadePractice
    key={payload.nonce}
    previewPack={payload.pack}
    previewAttemptLimit={payload.pack.assessment?.standalone_remedial ? 3 : undefined}
    startImmediately={payload.startImmediately}
    skipExitConfirm
    onExit={() => { window.parent.postMessage({ type: 'utiplay:arcade-preview-exit' }, window.location.origin) }}
  />
}

type ArcadePageRoute = { run: string | null; pack: string | null; practice: boolean; history?: boolean; review?: boolean; assessments?: boolean; missions?: boolean; launch?: ArcadeReadyLaunch }
type ArcadeBackGuard = () => Promise<boolean>
type ArcadeHistoryMode = 'push' | 'replace' | 'ready'

const ARCADE_SHORT_PATH = /^\/a\/([a-z0-9]+)\/?$/i

function readArcadeShortCode(pathname: string): string | null {
  const match = pathname.match(ARCADE_SHORT_PATH)
  return match ? match[1].toLowerCase() : null
}

function readArcadePageRoute(): ArcadePageRoute {
  const params = new URLSearchParams(window.location.search)
  const pack = params.get('pack') ?? readArcadeShortCode(window.location.pathname)
  return { run: params.get('run'), pack, practice: params.has('demo') || params.has('draft'), history: params.get('history') === '1', review: params.get('review') === '1', assessments: params.get('view') === 'assessments', missions: params.get('view') === 'missions' }
}

function ArcadePage() {
  const [route, setRoute] = useState(readArcadePageRoute)
  const [progress, setProgress] = useState<ArcadeActivityProgress | null>(null)
  const { confirm } = useUi()
  const playing = useRef(false)
  const practiceBackGuard = useRef<ArcadeBackGuard | null>(null)
  const approvedBack = useRef(false)
  const setPlaying = useCallback((value: boolean) => { playing.current = value }, [])
  const keepCoverInHistory = useCallback(() => {
    const state = { ...window.history.state }
    const coverUrl = state.arcadeReadyOrigin
    if (!coverUrl) return

    // Readiness shares the cover entry. Once a run starts, Back can return to the cover.
    const runUrl = window.location.href
    delete state.arcadeReadyOrigin
    window.history.replaceState(state, '', coverUrl)
    window.history.pushState({ ...state, arcadePrevious: coverUrl }, '', runUrl)
    setRoute(current => ({ ...current }))
  }, [])
  const setPracticeBackGuard = useCallback((guard: ArcadeBackGuard | null) => { practiceBackGuard.current = guard }, [])
  useArcadePresence(
    route.missions ? 'Daftar misi' : route.assessments ? 'Daftar asesmen' : route.history ? 'Riwayat' : route.practice ? 'Latihan mandiri' : route.run ? 'Memuat permainan' : route.pack ? 'Detail paket' : 'Lobby',
    route.run ? 'run' : route.practice ? 'practice' : route.assessments ? 'assessment' : route.missions ? 'mission' : route.history ? 'history' : 'lobby',
    progress,
  )
  const confirmBack = useCallback(() => practiceBackGuard.current?.() ?? confirm({
    title: 'Kembali ke lobby?',
    message: 'Progres tersimpan. Waktu soal tetap berjalan saat kamu meninggalkan putaran.',
    confirmLabel: 'Kembali ke lobby',
    cancelLabel: 'Lanjut bermain',
  }), [confirm])

  useEffect(() => {
    const entry = window.history.state
    const currentUrl = window.location.href
    function onPopState() {
      if ((playing.current || practiceBackGuard.current) && !approvedBack.current && window.location.href === entry?.arcadePrevious) {
        // Keep the current game mounted while the player decides.
        window.history.pushState(entry, '', currentUrl)
        void confirmBack().then(approved => {
          if (approved && window.location.href === currentUrl) {
            approvedBack.current = true
            window.history.back()
          }
        })
        return
      }
      approvedBack.current = false
      setRoute(readArcadePageRoute())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [route, confirmBack])

  const navigate = (values: ArcadePageRoute, mode: ArcadeHistoryMode = 'push', demo?: string) => {
    const url = new URL(window.location.href)
    if (readArcadeShortCode(url.pathname)) {
      url.pathname = '/'
      url.searchParams.set('game', 'arcade')
      url.searchParams.set('view', 'play')
    }
    for (const key of ['run', 'pack', 'demo', 'draft', 'history', 'review']) url.searchParams.delete(key)
    if (values.assessments) url.searchParams.set('view', 'assessments')
    else if (values.missions) url.searchParams.set('view', 'missions')
    else if (['assessments', 'missions'].includes(url.searchParams.get('view') ?? '')) url.searchParams.set('view', 'play')
    if (values.run) url.searchParams.set('run', values.run)
    if (values.pack) url.searchParams.set('pack', values.pack)
    if (demo) url.searchParams.set('demo', demo)
    if (values.history) url.searchParams.set('history', '1')
    if (values.review) url.searchParams.set('review', '1')
    const state = { ...window.history.state }
    delete state.arcadeReadyOrigin
    if (mode === 'push') window.history.pushState({ ...state, arcadePrevious: window.location.href }, '', url)
    else {
      if (mode === 'ready') state.arcadeReadyOrigin = window.location.href
      window.history.replaceState(state, '', url)
    }
    setRoute(values)
  }
  const goBack = async (pack: string | null = null) => {
    if ((playing.current || practiceBackGuard.current) && !await confirmBack()) return
    if (window.history.state?.arcadePrevious) {
      approvedBack.current = true
      window.history.back()
    } else {
      navigate({ run: null, pack, practice: false }, 'replace')
    }
  }
  const showHistory = () => navigate({ run: null, pack: null, practice: false, history: true })
  if (route.practice) return <ArcadePractice onBack={() => { void goBack() }} onBackGuard={setPracticeBackGuard}
    onSampleChange={(sample) => navigate({ ...route }, 'replace', sample)} onProgressChange={setProgress} />
  return <div className={`ws-shell arcade-scrollbar arcade-mode${route.run ? '' : ' am-hub-shell lobby-shell'}`}><a className="skip-link" href="#arcade-content">Lewati ke permainan</a><AppHeader current="games" backToGames={!route.run} /><main className={`ws-main${route.run ? '' : ' am-hub-main'}`} id="arcade-content">
    {route.missions ? (
      <ArcadeMissions onBack={() => { void goBack() }} onHistory={showHistory} onOpenRun={(id) => navigate({ run: id, pack: null, practice: false })} />
    ) : route.assessments ? (
      <ArcadeAssessments onBack={() => { void goBack() }} onHistory={showHistory} onOpenRun={(id, review) => navigate({ run: id, pack: null, practice: false, review })} />
    ) : route.history ? (
      <ArcadeHistory onBack={() => { void goBack() }} onOpen={(id, review) => navigate({ run: id, pack: null, practice: false, review })} />
    ) : route.run ? (
      <ArcadeOnline key={route.run} runId={route.run} launch={route.launch} reviewRequested={route.review} onHistory={showHistory}
        onPlayingChange={setPlaying} onStarted={keepCoverInHistory} onProgressChange={setProgress}
        onLobby={() => { void goBack(route.pack) }} onMissions={() => navigate({ run: null, pack: null, practice: false, missions: true })}
        onCoverBack={() => { void goBack() }}
        onStart={(id) => navigate({ ...route, run: id, launch: undefined, review: false }, 'replace')} />
    ) : (
      <ArcadeLobby selectedId={route.pack} onSelect={(id) => navigate({ run: null, pack: id, practice: false })}
        onBack={() => { void goBack() }} onHistory={showHistory}
        onAssessments={() => navigate({ run: null, pack: null, practice: false, assessments: true })}
        onMissions={() => navigate({ run: null, pack: null, practice: false, missions: true })}
        onStart={(run, pack, ranking) => {
          const launch = run.phase === 'ready' ? { run, pack, ranking } : undefined
          navigate({ run: run.id, pack: route.pack, practice: false, launch }, launch ? 'ready' : 'push')
        }}
        onPractice={(sample) => navigate({ run: null, pack: null, practice: true }, 'push', sample)} />
    )}
  </main></div>
}

function ArcadePractice({ previewPack, previewAttemptLimit = null, onExit, onBack, onBackGuard, onSampleChange, onProgressChange, startImmediately = false, skipExitConfirm = false }: { previewPack?: ArcadePack; previewAttemptLimit?: number | null; onExit?: () => void; onBack?: () => void; onBackGuard?: (guard: ArcadeBackGuard | null) => void; onSampleChange?: (sample: string) => void; onProgressChange?: ArcadeProgressReporter; startImmediately?: boolean; skipExitConfirm?: boolean }) {
  const params = new URLSearchParams(window.location.search)
  const draftId = previewPack ? null : params.get('draft')
  const demo = params.get('demo')
  const [source, setSource] = useState<{ pack: ArcadePack | null; error: string | null; login: boolean }>(() => ({ pack: previewPack ?? (draftId === null ? practicePack(demo) : null), error: null, login: false }))
  const [attempt, setAttempt] = useState(0)
  const [replay, setReplay] = useState(0)
  const [assessmentAttempts, setAssessmentAttempts] = useState<AssessmentPreviewAttempt[]>([])
  const assessmentPreview = Boolean(previewPack) && source.pack?.flow?.mode === 'assessment'
  useEffect(() => {
    if (previewPack || draftId !== null || isArcadePracticeSample(demo)) return
    const url = new URL(window.location.href)
    url.searchParams.set('demo', 'mixed')
    window.history.replaceState(window.history.state, '', url.pathname + url.search)
  }, [demo, draftId, previewPack])
  useEffect(() => {
    if (draftId === null) return
    let active = true
    void playApi.session().then((session) => {
      if (!active) return
      if (!canAccessStudio(session)) { setSource({ pack: null, error: 'Masuk dengan akun pembuat yang memiliki akses Studio untuk membuka draf ini.', login: !session }); return }
      const pack = loadArcadeDrafts(session!.id).find((item) => item.id === draftId && !item.archived_at && item.questions.length > 0)
      setSource({ pack: pack ?? null, error: pack ? null : 'Draf tidak ditemukan pada akun dan browser ini. Buka dari Studio tempat draf dibuat.', login: false })
    }).catch(() => { if (active) setSource({ pack: null, error: 'Draf belum dapat dibuka. Periksa layanan akun dan penyimpanan browser, lalu coba lagi.', login: false }) })
    return () => { active = false }
  }, [draftId, attempt])
  const chooseSample = (pack: ArcadePack) => {
    setSource({ pack, error: null, login: false })
    onSampleChange?.([...ARCADE_PRACTICE_PACKS, ...ARCADE_TYPE_PRACTICES].find((sample) => sample.pack.id === pack.id)?.key ?? 'mixed')
  }
  return <div className={`ws-shell arcade-scrollbar arcade-mode${previewPack ? ' arcade-mode-embedded' : ''}`}>
    {!previewPack && <><a className="skip-link" href="#arcade-content">Lewati ke permainan</a><AppHeader current="games" /></>}
    <main className="ws-main" id="arcade-content">
      {source.pack
        ? <ArcadeSession key={`${source.pack.id}-${source.pack.revision}-${replay}`} pack={source.pack} startImmediately={startImmediately} skipExitConfirm={skipExitConfirm} onExit={onExit} onBack={onBack} onBackGuard={onBackGuard} onReplay={() => setReplay((value) => value + 1)} onChooseSample={!previewPack && draftId === null ? chooseSample : undefined}
          assessmentPreview={assessmentPreview} onProgressChange={!previewPack && draftId === null ? onProgressChange : undefined}
          previewAttempts={assessmentAttempts}
          previewAttemptLimit={previewAttemptLimit}
          onPreviewAttempt={(value) => setAssessmentAttempts((previous) => [...previous, value])}
          onResetPreviewAttempts={() => { setAssessmentAttempts([]); setReplay((value) => value + 1) }} />
        : <section className="am-card am-intro"><h1>{source.error ? 'Draf belum terbuka' : 'Memuat draf Arcade…'}</h1>{source.error && <><p role="alert">{source.error}</p><div className="am-actions">{source.login ? <a className="ui-button ui-button-primary" href={playLoginUrl()}>Masuk ke UtiPlay</a> : <button type="button" className="ui-button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button>}<a className="ui-button" href="/?view=studio&game=arcade">Buka Studio Arcade</a></div></>}</section>}
    </main>
  </div>
}

function ArcadeSession({ pack: inputPack, onExit, onBack, onBackGuard, onReplay, onChooseSample, onProgressChange, startImmediately = false, skipExitConfirm = false, assessmentPreview = false, previewAttempts = [], previewAttemptLimit = null, onPreviewAttempt, onResetPreviewAttempts }: { pack: ArcadePack; onExit?: () => void; onBack?: () => void; onBackGuard?: (guard: ArcadeBackGuard | null) => void; onReplay: () => void; onChooseSample?: (pack: ArcadePack) => void; onProgressChange?: ArcadeProgressReporter; startImmediately?: boolean; skipExitConfirm?: boolean; assessmentPreview?: boolean; previewAttempts?: AssessmentPreviewAttempt[]; previewAttemptLimit?: number | null; onPreviewAttempt?: (attempt: AssessmentPreviewAttempt) => void; onResetPreviewAttempts?: () => void }) {
  const [{ run, now, message }, dispatch] = useReducer(reducer, inputPack, (input) => {
    const timestamp = Date.now()
    const initial = createArcadeRun(input)
    return { run: startImmediately ? startArcadeRound(initial, timestamp) : initial, now: timestamp, message: instructions(initial.pack.questions[0], initial.pack.flow) }
  })
  const { pack } = run
  const audio = useArcadeAudio()
  const [reviewOpen, setReviewOpen] = useState(false)
  const { confirm, leavePage } = useUi()
  const heading = useRef<HTMLHeadingElement>(null)
  const active = run.phase === 'playing' || run.phase === 'paused'
  const pause = useCallback(() => dispatch({ type: 'pause', now: Date.now() }), [])
  const resume = useCallback(() => dispatch({ type: 'resume', now: Date.now() }), [])
  const approveNavigation = usePracticeNavigation(!onExit && (active || run.phase === 'round-result'), run.phase === 'playing', pause, resume)
  const question = run.pack.questions[run.index]
  const remainingMs = remainingTime(run, now)
  const totalScore = run.results.reduce((total, result) => total + result.score, 0)
  const correctCount = run.results.filter((item) => item.status === 'complete').length
  const incorrectCount = run.results.filter((item) => item.status === 'incorrect').length
  const timedOutCount = run.results.filter((item) => item.status === 'timeout').length
  useReportArcadeProgress(onProgressChange, {
    phase: run.phase, packId: pack.id, title: pack.title, mode: pack.flow?.mode, index: run.index,
    count: pack.questions.length, settled: run.results.length, score: totalScore,
    correct: correctCount, incorrect: incorrectCount, timedOut: timedOutCount, question,
  })
  const [assessmentAttemptNumber] = useState(() => previewAttempts.length + 1)
  const assessmentTotal = pack.questions.length
  const assessmentCorrect = correctCount
  const assessmentScore = assessmentTotal > 0 ? Math.round((100 * assessmentCorrect) / assessmentTotal) : 0
  const reportedAssessmentAttempt = useRef(false)
  const exitLabel = onExit ? 'Kembali ke editor' : 'Kembali ke Arcade'
  const lastEvent = run.events.at(-1)
  const previousPower = useRef({ used: run.powerUpsUsed, charges: run.charges })
  useEffect(() => {
    if (run.phase !== 'playing' && !(run.phase === 'round-result' && run.autoAdvanceAt != null)) {
      if (run.phase === 'paused' || run.phase === 'finished') audio.controls.pause()
      else if (run.phase === 'round-result') audio.controls.start()
      else audio.controls.lobby()
      return
    }
    audio.controls.start()
    const interval = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 100)
    const hide = () => { if (document.hidden) dispatch({ type: 'pause', now: Date.now() }) }
    document.addEventListener('visibilitychange', hide)
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', hide) }
  }, [run.phase, run.autoAdvanceAt, audio.controls])
  useEffect(() => {
    const powerUsed = run.powerUpsUsed > previousPower.current.used
    const chargeEarned = run.charges > previousPower.current.charges
    previousPower.current = { used: run.powerUpsUsed, charges: run.charges }
    if (assessmentPreview) return
    if (chargeEarned) { audio.controls.playStreak(); fireArcadeConfetti('streak'); return }
    if (powerUsed) { audio.controls.playPowerUp(); return }
    if (lastEvent?.type === 'found') audio.controls.playFound()
    if (lastEvent?.type === 'complete') { audio.controls.playFound(); fireArcadeConfetti('round') }
    if (lastEvent?.type === 'miss' || lastEvent?.type === 'incorrect') audio.controls.playWrong()
  }, [lastEvent, run.powerUpsUsed, run.charges, audio.controls, assessmentPreview])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (run.phase === 'finished') {
      audio.controls.playFinish()
      fireArcadeConfetti('finish')
      heading.current?.scrollIntoView({ block: 'start' })
    }
  }, [run.phase, run.index, audio.controls])
  useEffect(() => {
    if (!assessmentPreview || run.phase !== 'finished' || reportedAssessmentAttempt.current) return
    reportedAssessmentAttempt.current = true
    onPreviewAttempt?.({ correct: assessmentCorrect, total: assessmentTotal, score: assessmentScore })
  }, [assessmentPreview, run.phase, assessmentCorrect, assessmentTotal, assessmentScore, onPreviewAttempt])
  const start = () => { audio.controls.start(true); audio.controls.playStart(); dispatch({ type: 'start', now: Date.now() }) }
  const confirmPracticeExit = useCallback(async () => {
    if (skipExitConfirm && onExit || !active && run.phase !== 'round-result') return true
    const wasPlaying = run.phase === 'playing'
    if (wasPlaying) pause()
    const approved = await confirm({ title: 'Keluar dari latihan?', message: 'Progres putaran ini akan hilang. Paketmu tetap tersedia.', confirmLabel: 'Keluar latihan', cancelLabel: 'Lanjut bermain' })
    if (!approved && wasPlaying) { audio.controls.start(); resume() }
    return approved
  }, [active, audio.controls, confirm, onExit, pause, resume, run.phase, skipExitConfirm])
  const needsExitConfirmation = active || run.phase === 'round-result'
  useLayoutEffect(() => {
    if (!onBackGuard || !needsExitConfirmation) return
    onBackGuard(confirmPracticeExit)
    return () => onBackGuard(null)
  }, [confirmPracticeExit, needsExitConfirmation, onBackGuard])
  const exitPreview = async () => {
    if (onBack) { onBack(); return }
    if (!await confirmPracticeExit()) return
    if (onExit) onExit()
    else { approveNavigation(); leavePage('/?game=arcade&view=play') }
  }
  if (active || run.phase === 'round-result') {
    const last = run.results.at(-1)
    const result = run.phase === 'round-result' && last ? (assessmentPreview ? <div className="am-summary">
      <span className="ws-eyebrow">Asesmen · Soal {run.index + 1} / {pack.questions.length}</span>
      <h1>Jawaban tersimpan.</h1>
    </div> : <div className="am-summary">
      <span className="ws-eyebrow">{pack.flow ? FLOW_LABELS[pack.flow.mode] + ' · ' : ''}Soal {run.index + 1} / {pack.questions.length}</span>
      <h1>{last.status === 'complete' ? question.type === 'word-search' ? 'Papan ditaklukkan!' : 'Tantangan ditaklukkan!' : last.status === 'incorrect' ? 'Belum tepat. Terus berjuang!' : last.score > 0 ? 'Waktu habis. Tetap dapat poin!' : 'Waktu habis. Terus berjuang!'}</h1>
      <strong className="am-final-score">+{last.score}<small>POIN SOAL INI</small></strong>
      <dl className="am-result-stats"><div><dt>Bagian tuntas</dt><dd>{run.found.length}/{totalUnits(question)} {unitLabel(question)}</dd></div><div><dt>Sisa waktu</dt><dd>{Math.floor(last.remainingMs / 1000)} detik</dd></div><div><dt>Total sementara</dt><dd>{totalScore} poin</dd></div></dl>
      <p className="am-result-power">Streak {run.streak}/3 · {run.charges}/3 charge · {last.powerUpsUsed ?? 0} bantuan pada soal ini</p>{question.type === 'memory' && last.mistakes ? <p className="am-result-power">Salah pasangan: {last.mistakes} · penalti −{last.mistakes * MEMORY_MISTAKE_POINTS} poin &amp; −{last.mistakes * MEMORY_MISTAKE_MS / 1000} detik</p> : null}{!sharedArcadeTime(run) && <AnswerReview question={question} />}
    </div>) : undefined
    return <ArcadePlayLayout run={run} now={now} remaining={remainingMs} score={totalScore} index={run.index} count={pack.questions.length} assessment={assessmentPreview} powerEnabled={!assessmentPreview} feedback={assessmentPreview ? '' : message} onAction={(command) => dispatch({ type: 'challenge', command, now: Date.now() })} onPause={assessmentPreview ? undefined : pause} onResume={assessmentPreview ? undefined : () => { audio.controls.start(); resume() }} onExit={() => { void exitPreview() }} exitLabel={exitLabel} result={result}
      resultAction={result && run.autoAdvanceAt != null ? <span role="status">Lanjut otomatis…</span> : result ? <button type="button" className="ui-button ui-button-primary" onClick={() => dispatch({ type: 'next', now: Date.now() })}>{pack.flow?.mode === 'staged' && run.index + 1 < pack.questions.length ? 'Mulai babak berikutnya' : run.index + 1 < pack.questions.length ? 'Lanjut ke soal ' + (run.index + 2) : assessmentPreview ? 'Simpan dan lihat hasil' : 'Lihat hasil putaran'}<Icon name="arrowRight" /></button> : undefined} />
  }
  if (run.phase === 'ready' && assessmentPreview) return <AssessmentPreviewReady pack={pack} attemptNumber={assessmentAttemptNumber} attempts={previewAttempts} maxAttempts={previewAttemptLimit} average={previewAverage(previewAttempts)} onStart={start} onExit={() => { void exitPreview() }} />
  if (run.phase === 'ready') return <ArcadePracticeIntro pack={pack} onStart={start} onBack={() => { void exitPreview() }} backLabel={exitLabel} onChooseSample={onChooseSample} />
  if (run.phase === 'finished' && assessmentPreview) {
    const attempts = previewAttempts.length >= assessmentAttemptNumber ? previewAttempts : [...previewAttempts, { correct: assessmentCorrect, total: assessmentTotal, score: assessmentScore }]
    return <AssessmentPreviewResult pack={pack} attempt={{ correct: assessmentCorrect, total: assessmentTotal, score: assessmentScore }} attemptNumber={assessmentAttemptNumber} attempts={attempts} maxAttempts={previewAttemptLimit} average={previewAverage(attempts)} onReplay={onReplay} onReset={onResetPreviewAttempts ?? onReplay} onExit={() => { void exitPreview() }} />
  }
  const result = <>
    <div className="am-topline"><span className="am-practice"><Icon name="game" />Latihan Arcade</span><div className="am-actions"><button type="button" className="ui-button" disabled={audio.unavailable} aria-pressed={!audio.muted && !audio.unavailable} onClick={audio.toggle}><Icon name={audio.muted ? 'volumeOff' : 'volume'} />{audio.unavailable ? 'Suara tidak tersedia' : audio.muted ? 'Suara mati' : 'Suara aktif'}</button>{onExit ? <button type="button" className="ui-button" onClick={() => { void exitPreview() }}>{exitLabel}</button> : <a className="ui-button" href="/?game=arcade&view=play"><Icon name="arrowLeft" />{exitLabel}</a>}</div></div>
    {run.phase === 'finished' ? <section className="am-card am-summary">
      <span className="am-emblem"><Icon name="spark" /></span><span className="ws-eyebrow">Putaran selesai</span><h1 ref={heading} tabIndex={-1}>Perjuanganmu bernilai!</h1><p>{pack.title} · {run.results.length} soal</p><strong className="am-final-score">{totalScore}<small>POIN LATIHAN</small></strong>
      <ArcadeTrainingTarget completed={run.results.filter(result => result.status === 'complete').length} total={pack.questions.length} />
      <button type="button" className="ui-button" onClick={() => setReviewOpen(true)}>Lihat pembahasan</button>{reviewOpen && <GameDialog title="Pembahasan putaran" onClose={() => setReviewOpen(false)}><ArcadeReview questions={pack.questions} results={run.results} /></GameDialog>}<p className="am-result-power">{run.powerUpsUsed} power-up dipakai · {run.charges} charge tersisa</p><ol className="am-round-list" aria-label="Hasil setiap soal">{run.results.map((item, index) => <li key={item.questionId}><span className="am-number">{index + 1}</span><div><strong>{item.title}</strong><p>{QUESTION_LABELS[pack.questions[index].type]} · {item.status === 'complete' ? 'Tuntas' : item.status === 'incorrect' ? 'Belum tepat' : 'Waktu habis'} · {item.found}/{item.total} {unitLabel(pack.questions[index])}{item.mistakes ? ` · ${item.mistakes} salah pasangan` : ''}{item.powerUpsUsed ? ` · ${item.powerUpsUsed} bantuan` : ''}</p></div><strong>+{item.score}</strong></li>)}</ol>
      <div className="am-actions"><button type="button" className="ui-button ui-button-primary" onClick={onReplay}><Icon name="refresh" />Main lagi</button>{onExit && <button type="button" className="ui-button" onClick={onExit}>Kembali ke editor</button>}</div>
    </section> : null}
    <p className="am-mode-note">Skor latihan untuk putaran ini. Belum masuk leaderboard dan tidak disimpan ke akun.</p>
  </>
  return onExit ? <GameViewport className="game-preview" label="Preview Arcade">{result}</GameViewport> : result
}
