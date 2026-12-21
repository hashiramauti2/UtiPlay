import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { pickASideMockPack, pickASidePracticeQuestion, rotatePickASideQuestions } from './mock-pack'
import { initialPickASideState, pickASideReducer } from './state-machine'
import {
  mapSnapshotQuestions,
  reconcilePickASideSnapshot,
  remainingSeconds,
  runAuthoritativeCommand,
  shouldAcceptSnapshot,
  StableCommandIds,
} from './online-runtime'
import { useCameraStream } from './use-camera-stream'
import { useMotionZones } from './use-motion-zones'
import { MotionZonePanel } from './MotionZonePanel'
import { useAudioPreference } from '../shared/use-audio-preference'
import { useReducedMotion } from '../shared/use-reduced-motion'
import { pickASideApi, type PickASidePack, type PickASideMatchSnapshot, type PickASideReport } from '../../services/pick-a-side-api'
import { playApi, PlayApiError, playLoginUrl } from '../../services/play-api'
import type { PickASideQuestion } from './types'
import './pick-a-side.css'

function StageVideo({
  stream,
  mirrored,
  noCamera,
  onVideoElement,
}: {
  stream: MediaStream | null
  mirrored: boolean
  noCamera: boolean
  onVideoElement?: (element: HTMLVideoElement | null) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const assignVideo = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element
    onVideoElement?.(element)
  }, [onVideoElement])

  useEffect(() => {
    const video = videoRef.current
    if (video) video.srcObject = stream
    return () => {
      if (video) video.srcObject = null
    }
  }, [stream])

  if (noCamera) {
    return (
      <div className="pick-side-no-camera" role="img" aria-label="Mode panggung grafis tanpa kamera">
        <div className="pick-side-no-camera-content">
          <span>Mode Tanpa Kamera</span>
          <small>Siswa tetap bergerak ke sisi A atau B di depan layar.</small>
        </div>
      </div>
    )
  }

  return (
    <video
      ref={assignVideo}
      className={mirrored ? 'pick-side-video is-mirrored' : 'pick-side-video'}
      autoPlay
      muted
      playsInline
      aria-label="Tampilan langsung kamera panggung kelas"
    />
  )
}

function ReadingPanel({ question, phase }: { question: PickASideQuestion; phase: 'reading' | 'thinking' }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [phase, question.id])

  return (
    <section className={`pick-side-reading-panel ${phase === 'thinking' ? 'is-thinking' : ''}`} aria-labelledby="pick-side-reading-title">
      <div className="pick-side-reading-content">
        <p className="pick-side-reading-step">{phase === 'reading' ? 'BACA SOAL' : 'PIKIRKAN JAWABANMU'}</p>
        <h1 id="pick-side-reading-title" className={question.prompt.length > 140 ? 'is-long' : undefined} ref={headingRef} tabIndex={-1}>{question.prompt}</h1>
        {phase === 'thinking' && (
          <div className="pick-side-reading-options" role="region" aria-label="Pilihan Jawaban">
            <div className="option-card option-a"><b>A</b><span>{question.optionA}</span></div>
            <div className="option-card option-b"><b>B</b><span>{question.optionB}</span></div>
          </div>
        )}
        <p className="pick-side-reading-hint">
          {phase === 'reading' ? 'Baca dulu. Tetap di tengah.' : 'Tentukan jawabanmu dalam hati. Tetap di tengah sampai aba-aba.'}
        </p>
      </div>
    </section>
  )
}

function CameraStage({
  question,
  phase,
  stream,
  mirrored,
  noCamera,
  hideOptions = false,
  countdown = 3,
  onVideoElement,
}: {
  question: PickASideQuestion
  phase: string
  stream: MediaStream | null
  mirrored: boolean
  noCamera: boolean
  hideOptions?: boolean
  countdown?: number
  onVideoElement?: (element: HTMLVideoElement | null) => void
}) {
  const revealed = phase === 'revealed' && Boolean(question.correctOption)
  const sideClass = revealed && question.correctOption
    ? `is-revealed correct-${question.correctOption.toLowerCase()}`
    : ''

  return (
    <section className={`pick-side-stage ${sideClass}`} aria-hidden={hideOptions || undefined}>
      <StageVideo stream={stream} mirrored={mirrored} noCamera={noCamera} onVideoElement={onVideoElement} />

      {/* Framing guides and zone division */}
      <div className="pick-side-zones">
        <div className="pick-zone pick-zone-a">
          <div className="pick-zone-header">
            <strong>A</strong>
            {!hideOptions && <span className="pick-zone-tag">{question.optionA}</span>}
          </div>
          <div className="pick-zone-guide pick-zone-guide-left" />
          {revealed && (
            <div className="pick-zone-outcome">
              <span className={`outcome-badge ${question.correctOption === 'A' ? 'is-correct' : 'is-wrong'}`}>
                {question.correctOption === 'A' ? '✓ BENAR' : '× BELUM TEPAT'}
              </span>
            </div>
          )}
        </div>

        <div className="pick-zone-center">
          <div className="pick-zone-guide-center" />
          <span className="pick-center-label">— TENGAH —</span>
          {revealed && (
            <span className="center-uncommitted-badge">— BELUM MEMILIH</span>
          )}
        </div>

        <div className="pick-zone pick-zone-b">
          <div className="pick-zone-header">
            <strong>B</strong>
            {!hideOptions && <span className="pick-zone-tag">{question.optionB}</span>}
          </div>
          <div className="pick-zone-guide pick-zone-guide-right" />
          {revealed && (
            <div className="pick-zone-outcome">
              <span className={`outcome-badge ${question.correctOption === 'B' ? 'is-correct' : 'is-wrong'}`}>
                {question.correctOption === 'B' ? '✓ BENAR' : '× BELUM TEPAT'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Prominent Stage Badges */}
      {phase === 'countdown' && (
        <div className="pick-side-state-badge is-countdown" role="status">
          <span>{countdown}</span>
          <small>Bersiap di tengah</small>
        </div>
      )}
      {phase === 'locked' && (
        <div className="pick-side-state-badge is-lock" role="alert">
          <span>KUNCI — BERHENTI</span>
        </div>
      )}
      {phase === 'resetting' && (
        <div className="pick-side-state-badge is-resetting" role="status">
          <span>KEMBALI KE TENGAH</span>
          <small>Bersiap untuk soal berikutnya</small>
        </div>
      )}
    </section>
  )
}

export function PickASideHost() {
  const utiClassLaunchUrl = playLoginUrl()
  const [state, dispatch] = useReducer(pickASideReducer, initialPickASideState)
  const stateRef = useRef(state)
  stateRef.current = state
  const [roundSeconds, setRoundSeconds] = useState(8)
  const [selectedMode, setSelectedMode] = useState<'survival' | 'practice'>('survival')
  const [mirrored, setMirrored] = useState(() => {
    if (typeof window === 'undefined') return true
    return localStorage.getItem('utiplay.pick-a-side.mirror') !== 'false'
  })
  const [noCamera, setNoCamera] = useState(() => {
    if (typeof window === 'undefined') return false
    return sessionStorage.getItem('utiplay.pick-a-side.no-camera') === 'true'
  })
  const [directionChecked, setDirectionChecked] = useState(false)
  const [safetyChecked, setSafetyChecked] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null)
  const [motionEnabled, setMotionEnabled] = useState(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('utiplay.pick-a-side.motion') === 'true'
  })
  const [autoLockEnabled, setAutoLockEnabled] = useState(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('utiplay.pick-a-side.auto-lock') === 'true'
  })

  // Phase 3 & 4: Online Match, Lifecycle & Report State
  const [onlineMatch, setOnlineMatch] = useState<PickASideMatchSnapshot | null>(null)
  const [isRestoringMatch, setIsRestoringMatch] = useState(false)
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [backendPacks, setBackendPacks] = useState<PickASidePack[]>([])
  const [selectedPackSlug, setSelectedPackSlug] = useState<string>('english-ix-quick-review')
  const [questionLimit, setQuestionLimit] = useState<number>(5)
  const [isCreatingMatch, setIsCreatingMatch] = useState(false)
  const [authError, setAuthError] = useState<{ status: number; message: string } | null>(null)
  const [useLocalDemo, setUseLocalDemo] = useState(false)
  const [questions, setQuestions] = useState<PickASideQuestion[]>(() => [...pickASideMockPack])
  const [isMutating, setIsMutating] = useState(false)
  const [isReconnecting, setIsReconnecting] = useState(false)
  const [onlineError, setOnlineError] = useState<string | null>(null)
  const [clockNow, setClockNow] = useState(() => Date.now())
  const [reportData, setReportData] = useState<PickASideReport | null>(null)
  const [isLoadingReport, setIsLoadingReport] = useState(false)
  const [obsSurvivors, setObsSurvivors] = useState<string>('')
  const [obsLeft, setObsLeft] = useState<string>('')
  const [obsRight, setObsRight] = useState<string>('')
  const onlineMatchRef = useRef<PickASideMatchSnapshot | null>(null)
  const serverClockOffsetRef = useRef(0)
  const commandIdsRef = useRef(new StableCommandIds())
  const commandBusyRef = useRef(false)
  const popRestoreTokenRef = useRef(0)

  const camera = useCameraStream()
  const audio = useAudioPreference()
  const prefersReducedMotion = useReducedMotion()
  const motion = useMotionZones({
    video: videoElement,
    stream: camera.stream,
    enabled: motionEnabled && !noCamera,
    mirrored,
  })
  const stopCamera = camera.stop

  const writeOnlineMatchHistory = useCallback((matchId: string, mode: 'push' | 'replace') => {
    const url = new URL(window.location.href)
    url.searchParams.set('game', 'pick-a-side-camera-quiz')
    url.searchParams.set('view', 'host')
    url.searchParams.set('match', matchId)
    const nextState = { ...(window.history.state ?? {}), pickASideActive: 'online', pickASideMatch: matchId }
    const destination = `${url.pathname}${url.search}${url.hash}`
    if (mode === 'push') window.history.pushState(nextState, '', destination)
    else window.history.replaceState(nextState, '', destination)
  }, [])

  const activateOfflinePractice = useCallback(() => {
    setUseLocalDemo(true)
    setSelectedMode('practice')
    setQuestions([...pickASideMockPack])
    setOnlineError(null)
  }, [])

  const question = useMemo(() => {
    if (state.isPractice) return pickASidePracticeQuestion
    if (questions[state.currentQuestion]) return questions[state.currentQuestion]
    if (!onlineMatchRef.current) return pickASideMockPack[0]

    return {
      id: 'server-question-loading',
      prompt: 'Memuat pertanyaan dari UtiPlay…',
      optionA: '—',
      optionB: '—',
      correctOption: null,
      explanation: '',
    }
  }, [questions, state.currentQuestion, state.isPractice])

  const applyServerSnapshot = useCallback((snapshot: PickASideMatchSnapshot) => {
    const currentSnapshot = onlineMatchRef.current
    setIsReconnecting(false)
    if (!shouldAcceptSnapshot(currentSnapshot, snapshot)) return false

    setClockNow(Date.now())
    if (snapshot.server_now) {
      const serverNow = Date.parse(snapshot.server_now)
      if (Number.isFinite(serverNow)) serverClockOffsetRef.current = serverNow - Date.now()
    }

    onlineMatchRef.current = snapshot
    setOnlineMatch(snapshot)
    setRoundSeconds(snapshot.round_seconds)
    setSelectedMode(snapshot.mode)
    setQuestionLimit(snapshot.question_limit)
    setSelectedPackSlug(snapshot.pack.slug)
    setQuestions(mapSnapshotQuestions(snapshot))

    const reconciled = reconcilePickASideSnapshot(stateRef.current, snapshot)
    stateRef.current = reconciled
    dispatch({ type: 'SYNC_SERVER', state: reconciled })
    return true
  }, [])

  // Match restoration from URL ?match= and backend packs loading
  useEffect(() => {
    let isCancelled = false
    const searchParams = new URLSearchParams(window.location.search)
    const matchId = searchParams.get('match')

    if (matchId) {
      setIsRestoringMatch(true)
    }

    void (async () => {
      try {
        const session = await playApi.session()
        if (!session) {
          throw new PlayApiError(401, 'Sesi UtiPlay belum aktif. Masuk dengan Google atau UtiClass untuk melanjutkan.', 'UNAUTHENTICATED')
        }
        if (isCancelled) return
        setAuthError(null)

        if (matchId) {
          try {
            const snapshot = await pickASideApi.snapshot(matchId)
            if (isCancelled || !snapshot) return
            if (new URLSearchParams(window.location.search).get('match') !== matchId) return
            applyServerSnapshot(snapshot)

            if (snapshot.status === 'finished') {
              setIsLoadingReport(true)
              try {
                const report = await pickASideApi.report(snapshot.public_id)
                if (!isCancelled) setReportData(report)
              } catch (reportError) {
                // A report outage does not invalidate the restored match.
                if (!isCancelled) setOnlineError(reportError instanceof Error ? reportError.message : 'Laporan server belum dapat dimuat. Muat ulang untuk mencoba lagi.')
              } finally {
                if (!isCancelled) setIsLoadingReport(false)
              }
            }
          } catch (error) {
            if (isCancelled) return
            setRestoreError(error instanceof Error ? error.message : 'Match tidak ditemukan atau kedaluwarsa.')
            searchParams.delete('match')
            const cleanQuery = searchParams.toString()
            const cleanState = { ...(window.history.state ?? {}) }
            delete cleanState.pickASideActive
            delete cleanState.pickASideMatch
            window.history.replaceState(
              cleanState,
              '',
              `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`,
            )
          } finally {
            if (!isCancelled) setIsRestoringMatch(false)
          }
        }

        const packs = await pickASideApi.packs()
        if (isCancelled) return
        setBackendPacks(packs)
        if (packs.length > 0) {
          const defaultPack = packs.find((pack) => pack.pilot_ready) || packs[0]
          setSelectedPackSlug(defaultPack.slug)
        }
      } catch (error) {
        if (isCancelled) return
        if (error instanceof PlayApiError && (error.status === 401 || error.status === 403)) {
          setAuthError({
            status: error.status,
            message: error.message || 'Sesi UtiPlay belum aktif atau akun Anda bukan Guru/Admin.',
          })
        } else {
          setOnlineError(error instanceof Error ? error.message : 'Bank soal UtiPlay belum dapat dimuat.')
        }
        if (matchId) setIsRestoringMatch(false)
      }
    })()

    return () => {
      isCancelled = true
    }
  }, [applyServerSnapshot])

  // Browser/device Back returns from an active match to setup; Forward restores
  // an online match from the URL so the history entry stays shareable.
  useEffect(() => {
    const resetToSetup = () => {
      stopCamera()
      onlineMatchRef.current = null
      setOnlineMatch(null)
      setReportData(null)
      setOnlineError(null)
      setRestoreError(null)
      setIsLoadingReport(false)
      setIsReconnecting(false)
      setNoCamera(false)
      setDirectionChecked(false)
      setSafetyChecked(false)
      setObsSurvivors('')
      setObsLeft('')
      setObsRight('')
      dispatch({ type: 'RESET' })
    }

    const onPopState = () => {
      const matchId = new URLSearchParams(window.location.search).get('match')
      if (matchId) {
        if (onlineMatchRef.current?.public_id === matchId) return
        const token = ++popRestoreTokenRef.current
        setIsRestoringMatch(true)
        setRestoreError(null)
        setOnlineError(null)
        setReportData(null)
        setIsLoadingReport(false)
        void (async () => {
          try {
            const snapshot = await pickASideApi.snapshot(matchId)
            if (token !== popRestoreTokenRef.current) return
            if (!snapshot) throw new Error('Match tidak ditemukan atau kedaluwarsa.')
            applyServerSnapshot(snapshot)
            if (snapshot.status === 'finished') {
              setIsLoadingReport(true)
              try {
                const report = await pickASideApi.report(snapshot.public_id)
                if (token === popRestoreTokenRef.current) setReportData(report)
              } catch (error) {
                if (token === popRestoreTokenRef.current) {
                  setOnlineError(error instanceof Error ? error.message : 'Laporan server belum dapat dimuat.')
                }
              } finally {
                if (token === popRestoreTokenRef.current) setIsLoadingReport(false)
              }
            }
          } catch (error) {
            if (token !== popRestoreTokenRef.current) return
            setRestoreError(error instanceof Error ? error.message : 'Match tidak ditemukan atau kedaluwarsa.')
            const url = new URL(window.location.href)
            url.searchParams.delete('match')
            const cleanState = { ...(window.history.state ?? {}) }
            delete cleanState.pickASideActive
            delete cleanState.pickASideMatch
            window.history.replaceState(cleanState, '', `${url.pathname}${url.search}${url.hash}`)
            resetToSetup()
          } finally {
            if (token === popRestoreTokenRef.current) setIsRestoringMatch(false)
          }
        })()
        return
      }
      popRestoreTokenRef.current += 1
      setIsRestoringMatch(false)
      if (onlineMatchRef.current || stateRef.current.phase !== 'setup') resetToSetup()
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [applyServerSnapshot, stopCamera])

  // Sync mirror preference
  useEffect(() => {
    localStorage.setItem('utiplay.pick-a-side.mirror', String(mirrored))
  }, [mirrored])

  useEffect(() => {
    sessionStorage.setItem('utiplay.pick-a-side.no-camera', String(noCamera))
  }, [noCamera])

  useEffect(() => {
    localStorage.setItem('utiplay.pick-a-side.motion', String(motionEnabled))
  }, [motionEnabled])

  useEffect(() => {
    localStorage.setItem('utiplay.pick-a-side.auto-lock', String(autoLockEnabled))
  }, [autoLockEnabled])

  useEffect(() => {
    if (!motionEnabled) setAutoLockEnabled(false)
  }, [motionEnabled])

  // A recommendation belongs to the round where it was detected. Clearing it
  // when movement starts prevents an old zone from auto-locking the next round.
  const clearMotionDecision = motion.clearDecision
  useEffect(() => {
    if (state.phase === 'answering') clearMotionDecision()
  }, [clearMotionDecision, state.currentQuestion, state.phase])

  // Cleanup camera when match finishes
  useEffect(() => {
    if (state.phase === 'finished') stopCamera()
  }, [state.phase, stopCamera])

  // Fullscreen state synchronization
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen()
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        }
      }
    } catch {
      // Fullscreen API may be blocked or unsupported; fallback silently
    }
  }, [])

  // Wake lock during active gameplay
  useEffect(() => {
    let wakeLockSentinel: { release: () => Promise<void> } | null = null
    const shouldWakeLock = ['reading', 'thinking', 'countdown', 'answering', 'locked', 'revealed', 'resetting'].includes(state.phase)

    if (shouldWakeLock && 'wakeLock' in navigator) {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          wakeLockSentinel = lock
        })
        .catch(() => {})
    }

    return () => {
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {})
      }
    }
  }, [state.phase])

  // Offline practice timer. Online rounds are derived from server timestamps below.
  useEffect(() => {
    if (state.phase !== 'countdown' && state.phase !== 'answering' && state.phase !== 'resetting') return
    if (onlineMatch && !state.isPractice) return
    const timer = window.setTimeout(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearTimeout(timer)
  }, [state.phase, state.countdown, state.remaining, state.isPractice, onlineMatch])

  useEffect(() => {
    if (!onlineMatch || state.isPractice || !['countdown', 'answering'].includes(state.phase)) return
    const timer = window.setInterval(() => setClockNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [onlineMatch, state.isPractice, state.phase])

  const visiblePhase = state.phase === 'paused' ? (state.pausedPhase ?? 'locked') : state.phase
  const isReadingStage = visiblePhase === 'reading' || visiblePhase === 'thinking'
  const serverRound = onlineMatch?.current_round
  const serverNowIso = new Date(clockNow + serverClockOffsetRef.current).toISOString()
  const serverSeconds = remainingSeconds(
    serverRound?.expires_at,
    serverNowIso,
    serverRound?.paused_remaining_seconds ?? 0,
  )
  const visibleCountdown = onlineMatch && !state.isPractice && visiblePhase === 'countdown'
    ? serverSeconds
    : state.countdown
  const visibleRemaining = onlineMatch && !state.isPractice && visiblePhase === 'answering'
    ? serverSeconds
    : state.remaining

  const { playTick, playLock, playReveal, playFinish } = audio
  useEffect(() => {
    if (state.phase === 'countdown' || state.phase === 'answering') playTick()
    else if (state.phase === 'locked') playLock()
    else if (state.phase === 'revealed') playReveal(true)
    else if (state.phase === 'finished') playFinish()
  }, [state.phase, visibleCountdown, visibleRemaining, playTick, playLock, playReveal, playFinish])

  // R1: every online transition is accepted and reconciled by UtiPlay before the UI advances.
  const executeServerCommand = useCallback(async (
    intent: string,
    command: (match: PickASideMatchSnapshot, commandId: string) => Promise<PickASideMatchSnapshot>,
  ): Promise<PickASideMatchSnapshot | null> => {
    const current = onlineMatchRef.current
    if (!current || commandBusyRef.current) return null
    if (isReconnecting) return null

    commandBusyRef.current = true
    setOnlineError(null)

    const result = await runAuthoritativeCommand(
      commandIdsRef.current,
      intent,
      (commandId) => command(current, commandId),
      applyServerSnapshot,
    )
    commandBusyRef.current = false

    if (result.ok) return result.snapshot

    const error = result.error
    const apiError = error instanceof PlayApiError ? error : null

    if (apiError?.status === 409) {
      commandIdsRef.current.abandon(intent)
      try {
        const latest = await pickASideApi.snapshot(current.public_id)
        if (latest) applyServerSnapshot(latest)
        setOnlineError('State berubah di server. Tampilan sudah diselaraskan; periksa fase lalu coba lagi.')
      } catch (snapshotError) {
        if (snapshotError instanceof PlayApiError && snapshotError.status === 0) {
          setIsReconnecting(true)
        } else {
          setOnlineError('Terjadi konflik state dan snapshot terbaru belum dapat dimuat. Coba lagi saat koneksi stabil.')
        }
      }
    } else {
      if (apiError && [401, 403, 410].includes(apiError.status)) {
        commandIdsRef.current.abandon(intent)
      }
      if (apiError?.status === 0) {
        setIsReconnecting(true)
      } else {
        setOnlineError(
          apiError?.message
          || (error instanceof Error ? error.message : 'Perintah belum dikonfirmasi server. State tidak berubah.'),
        )
      }
    }

    return null
  }, [applyServerSnapshot, isReconnecting])

  const handleCompleteCalibration = useCallback(async () => {
    if (!onlineMatchRef.current) {
      dispatch({ type: 'COMPLETE_CALIBRATION' })
      return
    }

    setIsMutating(true)
    const matchId = onlineMatchRef.current.public_id
    await executeServerCommand(`ready:${matchId}`, (match, commandId) =>
      pickASideApi.ready(match.public_id, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand])

  const handleStartMatch = useCallback(async () => {
    if (!state.practiceComplete) {
      dispatch({ type: 'START_PRACTICE' })
      return
    }

    if (!onlineMatchRef.current) {
      dispatch({ type: 'START_MATCH' })
      return
    }

    setIsMutating(true)
    const matchId = onlineMatchRef.current.public_id
    await executeServerCommand(`start:${matchId}`, (match, commandId) =>
      pickASideApi.start(match.public_id, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand, state.practiceComplete])

  const handleReadingAdvance = useCallback(async () => {
    if (commandBusyRef.current) return
    if (state.phase !== 'reading' && state.phase !== 'thinking') return
    if (!onlineMatchRef.current || state.isPractice) {
      dispatch({ type: state.phase === 'reading' ? 'SHOW_OPTIONS' : 'BEGIN_CHOOSING' })
      return
    }

    setIsMutating(true)
    const matchId = onlineMatchRef.current.public_id
    const roundSequence = state.currentQuestion + 1
    const action = state.phase === 'reading' ? 'showOptions' : 'beginChoosing'
    await executeServerCommand(`${action}:${matchId}:${roundSequence}`, (match, commandId) =>
      pickASideApi[action](match.public_id, roundSequence, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand, state.currentQuestion, state.isPractice, state.phase])

  const handleLock = useCallback(async () => {
    if (state.phase !== 'answering') return
    if (!onlineMatchRef.current || state.isPractice) {
      dispatch({ type: 'LOCK' })
      return
    }

    setIsMutating(true)
    const roundSequence = state.currentQuestion + 1
    const matchId = onlineMatchRef.current.public_id
    await executeServerCommand(`lock:${matchId}:${roundSequence}`, (match, commandId) =>
      pickASideApi.lock(match.public_id, roundSequence, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand, state.currentQuestion, state.isPractice, state.phase])

  // Auto-lock is opt-in. Detection only supplies the signal; LOCK still flows
  // through the same authoritative handler used by the manual button.
  useEffect(() => {
    if (!motionEnabled || !autoLockEnabled) return
    if (state.phase !== 'answering' || !motion.zone) return
    if (isMutating || isReconnecting) return
    void handleLock()
  }, [autoLockEnabled, handleLock, isMutating, isReconnecting, motion.zone, motionEnabled, state.phase])

  const handleReveal = useCallback(async () => {
    if (state.phase !== 'locked') return
    if (!onlineMatchRef.current || state.isPractice) {
      dispatch({ type: 'REVEAL' })
      return
    }

    setIsMutating(true)
    const roundSequence = state.currentQuestion + 1
    const matchId = onlineMatchRef.current.public_id
    const updated = await executeServerCommand(`reveal:${matchId}:${roundSequence}`, (match, commandId) =>
      pickASideApi.reveal(match.public_id, roundSequence, commandId, match.sequence))
    if (updated) {
      const revealedRound = updated.rounds.find((round) => round.sequence === roundSequence)
      if (!revealedRound?.correct_option) {
        setOnlineError('Server belum mengirim kunci jawaban Reveal. Jawaban tidak akan ditebak dari data lokal.')
      }
    }
    setIsMutating(false)
  }, [executeServerCommand, state.currentQuestion, state.isPractice, state.phase])

  const handlePause = useCallback(async () => {
    const current = onlineMatchRef.current
    if (!current || state.isPractice || current.status !== 'playing') return
    setIsMutating(true)
    await executeServerCommand(`pause:${current.public_id}:${current.sequence}`, (match, commandId) =>
      pickASideApi.pause(match.public_id, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand, state.isPractice])

  const handleResume = useCallback(async () => {
    const current = onlineMatchRef.current
    if (!current || current.status !== 'paused') return
    setIsMutating(true)
    await executeServerCommand(`resume:${current.public_id}:${current.sequence}`, (match, commandId) =>
      pickASideApi.resume(match.public_id, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand])

  const handleSkip = useCallback(async () => {
    const current = onlineMatchRef.current
    if (!current || state.isPractice || !['reading', 'thinking', 'countdown', 'answering', 'locked'].includes(state.phase)) return
    setIsMutating(true)
    const roundSequence = state.currentQuestion + 1
    await executeServerCommand(`skip:${current.public_id}:${roundSequence}`, (match, commandId) =>
      pickASideApi.skip(match.public_id, roundSequence, commandId, match.sequence))
    setIsMutating(false)
  }, [executeServerCommand, state.currentQuestion, state.isPractice, state.phase])

  const handleSaveObservation = useCallback(async (): Promise<boolean> => {
    const current = onlineMatchRef.current
    if (!current || state.isPractice || current.mode !== 'survival' || !current.observation_enabled) return true

    const counts: { survivor_count?: number; left_count?: number; right_count?: number } = {}
    if (obsSurvivors !== '') counts.survivor_count = parseInt(obsSurvivors, 10)
    if (obsLeft !== '') counts.left_count = parseInt(obsLeft, 10)
    if (obsRight !== '') counts.right_count = parseInt(obsRight, 10)
    if (Object.keys(counts).length === 0) return true

    const roundSequence = state.currentQuestion + 1
    const countKey = `${counts.left_count ?? ''}:${counts.right_count ?? ''}:${counts.survivor_count ?? ''}`
    const updated = await executeServerCommand(
      `observation:${current.public_id}:${roundSequence}:${countKey}`,
      (match, commandId) => pickASideApi.observation(
        match.public_id,
        roundSequence,
        counts,
        commandId,
        match.sequence,
      ),
    )
    return Boolean(updated)
  }, [executeServerCommand, obsLeft, obsRight, obsSurvivors, state.currentQuestion, state.isPractice])

  const handleNext = useCallback(async () => {
    if (!['revealed', 'skipped'].includes(state.phase)) return

    if (state.isPractice) {
      dispatch({ type: 'NEXT' })
      return
    }

    const current = onlineMatchRef.current
    if (!current) {
      dispatch({ type: 'NEXT' })
      return
    }

    setIsMutating(true)
    if (!(await handleSaveObservation())) {
      setIsMutating(false)
      return
    }

    const isLastQuestion = state.currentQuestion + 1 >= state.questionCount
    const latest = onlineMatchRef.current
    if (!latest) {
      setIsMutating(false)
      return
    }
    const updated = isLastQuestion
      ? await executeServerCommand(`end:${latest.public_id}`, (match, commandId) =>
          pickASideApi.end(match.public_id, commandId, match.sequence))
      : await executeServerCommand(`next:${latest.public_id}:${latest.current_round_sequence}`, (match, commandId) =>
          pickASideApi.next(match.public_id, commandId, match.sequence))

    if (updated) {
      setObsSurvivors('')
      setObsLeft('')
      setObsRight('')
      if (updated.status === 'finished') {
        setIsLoadingReport(true)
        try {
          setReportData(await pickASideApi.report(updated.public_id))
        } catch (error) {
          setOnlineError(error instanceof Error ? error.message : 'Laporan server belum dapat dimuat.')
        } finally {
          setIsLoadingReport(false)
        }
      }
    }
    setIsMutating(false)
  }, [executeServerCommand, handleSaveObservation, state.currentQuestion, state.isPractice, state.phase, state.questionCount])

  const handleFinish = useCallback(async () => {
    const current = onlineMatchRef.current
    if (!current || state.isPractice) {
      dispatch({ type: 'FINISH' })
      return
    }

    setIsMutating(true)
    const updated = await executeServerCommand(`end:${current.public_id}`, (match, commandId) =>
      pickASideApi.end(match.public_id, commandId, match.sequence))
    if (updated) {
      setIsLoadingReport(true)
      try {
        setReportData(await pickASideApi.report(updated.public_id))
      } catch (error) {
        setOnlineError(error instanceof Error ? error.message : 'Laporan server belum dapat dimuat.')
      } finally {
        setIsLoadingReport(false)
      }
    }
    setIsMutating(false)
  }, [executeServerCommand, state.isPractice])

  const handleRematch = useCallback(async () => {
    if (!onlineMatch) {
      if (window.history.state?.pickASideActive === 'demo') {
        setQuestions((current) => rotatePickASideQuestions(current, state.questionCount))
        window.history.back()
        return
      }
      setNoCamera(false)
      setDirectionChecked(false)
      setSafetyChecked(false)
      setQuestions((current) => rotatePickASideQuestions(current, state.questionCount))
      dispatch({ type: 'RESET' })
      return
    }
    setIsMutating(true)
    const matchId = onlineMatch.public_id
    const newSnapshot = await executeServerCommand(`rematch:${matchId}`, (match, commandId) =>
      pickASideApi.rematch(match.public_id, commandId, match.sequence))
    if (newSnapshot) {
      setReportData(null)
      writeOnlineMatchHistory(newSnapshot.public_id, 'replace')
      setDirectionChecked(false)
      setSafetyChecked(false)
      if (noCamera) dispatch({ type: 'USE_NO_CAMERA' })
    }
    setIsMutating(false)
  }, [executeServerCommand, noCamera, onlineMatch, state.questionCount, writeOnlineMatchHistory])

  // 1-second conditional polling loop for background sync
  useEffect(() => {
    if (!onlineMatch || isRestoringMatch || state.isPractice || ['setup', 'finished'].includes(state.phase)) return

    const interval = setInterval(async () => {
      try {
        const current = onlineMatchRef.current
        if (!current) return
        const latest = await pickASideApi.snapshot(current.public_id, current.sequence)
        setIsReconnecting(false)
        if (latest) {
          applyServerSnapshot(latest)
          if (latest.status === 'finished' && state.phase !== 'finished') {
            setIsLoadingReport(true)
            const rep = await pickASideApi.report(latest.public_id)
            setReportData(rep)
            setIsLoadingReport(false)
          }
        }
      } catch (err) {
        console.warn('PickASide background polling error:', err)
        if (err instanceof PlayApiError && err.status === 0) {
          setIsReconnecting(true)
        }
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [applyServerSnapshot, onlineMatch, isRestoringMatch, state.isPractice, state.phase])

  // Keyboard navigation & accessibility shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      // Avoid capturing keystrokes when user is typing inside an input/select
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName)) {
        return
      }

      if (event.code === 'KeyM') {
        event.preventDefault()
        setMirrored((prev) => !prev)
        return
      }

      if (event.code === 'KeyF') {
        event.preventDefault()
        void toggleFullscreen()
        return
      }

      if (event.code === 'KeyS') {
        event.preventDefault()
        audio.toggleMute()
        return
      }

      if (isMutating || isReconnecting) return

      if (event.code === 'KeyP' && onlineMatchRef.current && !state.isPractice) {
        event.preventDefault()
        if (state.phase === 'paused') void handleResume()
        else void handlePause()
        return
      }

      if (event.code === 'KeyK' && onlineMatchRef.current && !state.isPractice) {
        event.preventDefault()
        void handleSkip()
        return
      }

      if (event.code === 'Space' || event.code === 'Enter') {
        // Let native controls handle activation without also advancing the round.
        if ((event.target as HTMLElement)?.closest('button, a, summary')) return
        event.preventDefault()
        if (state.phase === 'ready') {
          void handleStartMatch()
        } else if (state.phase === 'reading' || state.phase === 'thinking') {
          void handleReadingAdvance()
        } else if (state.phase === 'answering') {
          void handleLock()
        } else if (state.phase === 'locked') {
          void handleReveal()
        } else if (state.phase === 'revealed') {
          void handleNext()
        } else if (state.phase === 'skipped') {
          void handleNext()
        } else if (state.phase === 'paused') {
          void handleResume()
        } else if (state.phase === 'resetting') {
          dispatch({ type: 'SKIP_RESET' })
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.phase, state.isPractice, audio, toggleFullscreen, handleStartMatch, handleReadingAdvance, handleLock, handleReveal, handleNext, handlePause, handleResume, handleSkip, isMutating, isReconnecting])


  const startCamera = async (targetDeviceId?: string) => {
    const started = await camera.start(targetDeviceId)
    if (started) {
      setNoCamera(false)
      dispatch({ type: 'CAMERA_READY' })
    }
  }

  const handleMotionEnabledChange = useCallback((next: boolean) => {
    setMotionEnabled(next)
    if (!next) setAutoLockEnabled(false)
  }, [])

  const handleAutoLockChange = useCallback((next: boolean) => {
    setAutoLockEnabled(next)
  }, [])

  const handleMotionLock = useCallback(() => {
    void handleLock()
  }, [handleLock])

  const handleContinueSetup = async () => {
    if (useLocalDemo) {
      if (window.history.state?.pickASideActive !== 'demo') {
        const nextState = { ...(window.history.state ?? {}), pickASideActive: 'demo' }
        delete nextState.pickASideMatch
        window.history.pushState(nextState, '', window.location.href)
      }
      dispatch({
        type: 'CONTINUE_SETUP',
        roundSeconds,
        questionCount: Math.min(questionLimit, pickASideMockPack.length),
      })
      return
    }

    if (authError || backendPacks.length === 0) {
      setOnlineError('Bank soal UtiPlay belum siap. Masuk kembali atau gunakan mode latihan.')
      return
    }

    setIsCreatingMatch(true)
    setOnlineError(null)
    try {
      const snapshot = await pickASideApi.createMatch({
        pack_slug: selectedPackSlug,
        mode: selectedMode,
        question_limit: questionLimit,
        round_seconds: roundSeconds,
        shuffle_questions: false,
        observation_enabled: selectedMode === 'survival',
      })

      applyServerSnapshot(snapshot)
      if (noCamera) dispatch({ type: 'USE_NO_CAMERA' })

      writeOnlineMatchHistory(snapshot.public_id, 'push')

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat sesi match online.'
      setOnlineError(`Sesi kelas belum dapat dibuat: ${msg} Pengaturanmu tetap aman; coba lagi.`)
    } finally {
      setIsCreatingMatch(false)
    }
  }

  // Topbar reusable toolbar
  const renderToolbar = (showDeviceSelector = true) => (
    <div className="pick-side-toolbar" role="toolbar" aria-label="Kontrol Guru">
      {onlineMatch && (
        <span className="pick-side-match-badge" title={`Sesi UtiPlay resmi: ${onlineMatch.public_id}`}>
          ● Match #{onlineMatch.public_id.slice(0, 8)}
        </span>
      )}
      {!onlineMatch && useLocalDemo && (
        <span className="pick-side-match-badge is-offline" title="Mode latihan · hasil tidak tersimpan di UtiPlay">
          ○ Mode latihan
        </span>
      )}

      {onlineMatch && !state.isPractice && onlineMatch.status === 'playing' && (
        <button
          type="button"
          className="pick-side-tool-btn"
          disabled={isMutating || isReconnecting}
          onClick={() => void handlePause()}
          title="Jeda permainan (P)"
        >
          ⏸ Jeda
        </button>
      )}

      {onlineMatch && !state.isPractice && onlineMatch.status === 'paused' && (
        <button
          type="button"
          className="pick-side-tool-btn"
          disabled={isMutating || isReconnecting}
          onClick={() => void handleResume()}
          title="Lanjutkan permainan (P)"
        >
          ▶ Lanjut
        </button>
      )}

      {onlineMatch && !state.isPractice && ['reading', 'thinking', 'countdown', 'answering', 'locked'].includes(state.phase) && (
        <button
          type="button"
          className="pick-side-tool-btn"
          disabled={isMutating || isReconnecting}
          onClick={() => void handleSkip()}
          title="Lewati soal tanpa eliminasi (K)"
        >
          Lewati Soal
        </button>
      )}

      {showDeviceSelector && !noCamera && !camera.stream && (
        <button
          type="button"
          className="pick-side-tool-btn"
          onClick={() => void startCamera()}
          title="Aktifkan kembali kamera setelah refresh"
        >
          Aktifkan Kamera
        </button>
      )}

      {showDeviceSelector && !camera.stream && !noCamera && (
        <button
          type="button"
          className="pick-side-tool-btn"
          onClick={() => { camera.stop(); setNoCamera(true) }}
          title="Lanjutkan sesi tanpa kamera"
        >
          Tanpa Kamera
        </button>
      )}

      <button
        type="button"
        className="pick-side-tool-btn"
        onClick={() => audio.toggleMute()}
        title={audio.muted ? 'Aktifkan Suara (S)' : 'Senyapkan Suara (S)'}
        aria-label={audio.muted ? 'Aktifkan Suara' : 'Senyapkan Suara'}
      >
        <Icon name={audio.muted ? 'volumeOff' : 'volume'} />{audio.muted ? 'Mati' : 'Suara'}
      </button>

      {!noCamera && (
        <button
          type="button"
          className="pick-side-tool-btn"
          onClick={() => setMirrored((prev) => !prev)}
          title="Ubah Mirror Kamera (M)"
          aria-label={`Mirror kamera ${mirrored ? 'aktif' : 'nonaktif'}`}
        >
          <Icon name="mirror" />{mirrored ? 'Cermin aktif' : 'Cermin nonaktif'}
        </button>
      )}

      {showDeviceSelector && !noCamera && camera.devices.length > 1 && (
        <select
          className="pick-side-device-select"
          value={camera.activeDeviceId || ''}
          onChange={(event) => void camera.switchDevice(event.target.value)}
          aria-label="Pilih Perangkat Kamera"
        >
          {camera.devices.map((device, index) => (
            <option value={device.deviceId} key={device.deviceId}>
              {device.label || `Kamera ${index + 1}`}
            </option>
          ))}
        </select>
      )}

      <button
        type="button"
        className="pick-side-tool-btn"
        onClick={() => void toggleFullscreen()}
        title="Layar Penuh (F)"
        aria-label={isFullscreen ? 'Keluar Layar Penuh' : 'Masuk Layar Penuh'}
      >
        <Icon name={isFullscreen ? 'minimize' : 'fullscreen'} />{isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
      </button>
    </div>
  )

  // 1. SETUP PHASE
  if (state.phase === 'setup') {
    const selectedPack = backendPacks.find((p) => p.slug === selectedPackSlug)

    return (
      <main className="pick-side-root pick-side-setup pick-side-setup-screen">
        <header className="pick-side-setup-header">
          <Brand className="pick-side-wordmark" />
          <a className="pick-side-back" href="/?game=classroom-action"><Icon name="arrowLeft" />Classroom Action</a>
        </header>

        <div className="pick-side-setup-shell">
          <aside className="pick-side-setup-visual">
            <p className="pick-side-kicker">WHOLE CLASS · MOVEMENT GAME</p>
            <h1>Pick A Side</h1>
            <p className="pick-side-tagline">Bergerak. Memilih. Bertahan.</p>
            <div className="pick-side-mini-stage" aria-hidden="true">
              <div className="mini-stage-question">Choose the correct answer</div>
              <div className="mini-stage-options">
                <div><b>A</b><span>Past tense</span></div>
                <i>TENGAH</i>
                <div><b>B</b><span>Present tense</span></div>
              </div>
            </div>
            <div className="pick-side-setup-facts">
              <span><b>01</b> Tampilkan di proyektor</span>
              <span><b>02</b> Siswa bergerak ke A atau B</span>
              <span><b>03</b> Bahas jawaban bersama</span>
            </div>
          </aside>

          <section className="pick-side-panel pick-side-setup-panel">
            <div className="pick-side-step-label"><span>01</span> PERSIAPAN SESI</div>
            <h2>Siapkan permainan kelas</h2>
            <p className="pick-side-setup-copy">Pilih format, materi, dan waktu berpikir sebelum menyiapkan kamera.</p>

            {isRestoringMatch && (
              <div className="pick-side-alert is-restoring" role="status">
                <span>Memulihkan sesi kelas dari UtiPlay…</span>
              </div>
            )}

            {restoreError && (
              <div className="pick-side-alert" role="alert">
                <span>{restoreError}</span>
              </div>
            )}

            {onlineError && (
              <div className="pick-side-alert" role="alert">
                <span>{onlineError}</span>
              </div>
            )}

            {authError && !useLocalDemo && (
              <div className="pick-side-alert-auth" role="status">
                <span className="pick-side-auth-icon"><Icon name="user" /></span>
                <div>
                  <strong>Masuk untuk memakai sesi kelas</strong>
                  <p>Masuk dengan Google atau UtiClass untuk bermain dan menyimpan ringkasan permainan.</p>
                </div>
                <div className="pick-side-auth-actions">
                  <a href={utiClassLaunchUrl} className="pick-side-login-link">
                    Masuk ke UtiPlay
                  </a>
                  <button
                    type="button"
                    className="pick-side-demo-btn"
                    onClick={activateOfflinePractice}
                  >
                    Coba mode latihan
                  </button>
                </div>
              </div>
            )}

            <div className="pick-side-config">
              <div>
                <span>Format permainan</span>
                {useLocalDemo ? (
                  <strong>Mode latihan</strong>
                ) : (
                  <select
                    value={selectedMode}
                    onChange={(event) => setSelectedMode(event.target.value as 'survival' | 'practice')}
                    aria-label="Pilih mode permainan"
                    disabled={Boolean(authError)}
                  >
                    <option value="survival">Survival</option>
                    <option value="practice">Practice</option>
                  </select>
                )}
                <small>
                  {useLocalDemo
                    ? 'Tanpa eliminasi dan tidak membuat laporan.'
                    : selectedMode === 'survival'
                    ? 'Guru mengawasi eliminasi fisik kelas.'
                    : 'Tanpa eliminasi; fokus latihan dan pembahasan.'}
                </small>
              </div>
              <div>
                <span>Bank soal</span>
                {backendPacks.length > 0 && !useLocalDemo ? (
                  <select
                    value={selectedPackSlug}
                    onChange={(event) => setSelectedPackSlug(event.target.value)}
                    aria-label="Pilih bank soal resmi"
                  >
                    {backendPacks.map((pack) => (
                      <option key={pack.slug} value={pack.slug}>
                        {pack.name} · {pack.questions_count} soal{pack.pilot_ready ? ' · siap' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <>
                    <strong>{pickASideMockPack.length} soal latihan</strong>
                    <small>Tersedia di perangkat ini.</small>
                  </>
                )}
              </div>
              <label>
                <span>Jumlah soal</span>
                <select
                  value={questionLimit}
                  onChange={(event) => setQuestionLimit(Number(event.target.value))}
                  aria-label="Pilih jumlah soal untuk match ini"
                  disabled={Boolean(authError) && !useLocalDemo}
                >
                  {[5, 10, 15, 20].map((limit) => (
                    <option
                      key={limit}
                      value={limit}
                      disabled={useLocalDemo
                        ? limit > pickASideMockPack.length
                        : selectedPack
                          ? limit > selectedPack.questions_count
                          : limit > pickASideMockPack.length}
                    >
                      {limit} soal
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Waktu berpikir</span>
                <select
                  value={roundSeconds}
                  onChange={(event) => setRoundSeconds(Number(event.target.value))}
                  aria-label="Pilih durasi waktu berpikir tiap ronde"
                  disabled={Boolean(authError) && !useLocalDemo}
                >
                  {[5, 8, 10, 15].map((seconds) => (
                    <option key={seconds} value={seconds}>
                      {seconds} detik
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pick-side-setup-actions">
              <button
                type="button"
                className="pick-side-primary"
                disabled={isCreatingMatch || isRestoringMatch || (Boolean(authError) && !useLocalDemo)}
                onClick={() => void handleContinueSetup()}
              >
                {isCreatingMatch ? 'Menyiapkan sesi…' : 'Lanjutkan persiapan'}
              </button>
              {!useLocalDemo && !authError && (
                <button
                  type="button"
                  className="pick-side-secondary"
                  disabled={isCreatingMatch || isRestoringMatch}
                  onClick={activateOfflinePractice}
                >
                  Coba mode latihan
                </button>
              )}
            </div>
          </section>
        </div>
      </main>
    )
  }

  // 2. PERMISSION PHASE
  if (state.phase === 'permission') {
    return (
      <main className="pick-side-root pick-side-setup pick-side-transition-screen">
        <Brand className="pick-side-transition-brand" />
        <section className="pick-side-panel pick-side-transition-panel">
          <div className="pick-side-transition-step"><span>02</span> PERANGKAT KELAS</div>
          <div className="pick-side-transition-icon"><Icon name="monitor" /></div>
          <h1>Kamera tetap lokal</h1>
          <p className="pick-side-transition-copy">Kamera hanya menjadi cermin panggung di perangkat ini. UtiPlay tidak merekam atau mengunggah video.</p>
          <div className="pick-side-privacy-grid">
            <span><b>LOKAL</b> Video tidak keluar dari perangkat</span>
            <span><b>OPSIONAL</b> Permainan tetap bisa berjalan tanpa kamera</span>
          </div>
          {camera.message && (
            <div className="pick-side-alert" role="alert">
              <strong>Info: </strong>{camera.message}
            </div>
          )}
          <div className="pick-side-actions">
            <button
              type="button"
              className="pick-side-primary"
              disabled={camera.status === 'requesting'}
              onClick={() => void startCamera()}
            >
              {camera.status === 'requesting' ? 'Meminta izin…' : 'Aktifkan Kamera'}
            </button>
            <button
              type="button"
              className="pick-side-secondary"
              onClick={() => {
                camera.stop()
                setNoCamera(true)
                dispatch({ type: 'USE_NO_CAMERA' })
              }}
            >
              Lanjut Tanpa Kamera
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 3. CALIBRATION PHASE
  if (state.phase === 'calibration') {
    return (
      <main className="pick-side-root pick-side-calibration-screen">
        <header className="pick-side-topbar">
          <div className="pick-side-brand">
            <Brand variant="mark" linked={false} />
            <strong>Pick A Side · Kalibrasi</strong>
            <span className="pick-side-status-pill">
              {noCamera ? 'Tanpa kamera' : '● Kamera aktif'}
            </span>
          </div>
          {renderToolbar(true)}
        </header>

        <CameraStage
          question={pickASidePracticeQuestion}
          phase="calibration"
          stream={camera.stream}
          mirrored={mirrored}
          noCamera={noCamera}
          onVideoElement={setVideoElement}
        />

        {camera.stream && !noCamera && (
          <MotionZonePanel
            decision={motion}
            enabled={motionEnabled}
            autoLock={autoLockEnabled}
            canLock={false}
            showLock={false}
            variant="calibration"
            onEnabledChange={handleMotionEnabledChange}
            onAutoLockChange={handleAutoLockChange}
            onLockZone={handleMotionLock}
          />
        )}

        <section className="pick-side-calibration">
          {onlineError && (
            <div className="pick-side-alert" role="alert">
              <span>{onlineError}</span>
            </div>
          )}
          <div className="pick-side-calib-guide">
            <h2>Ikuti huruf di layar: A di kiri, B di kanan.</h2>
            <p>Pastikan seluruh area gerak terlihat dan bebas meja, tas, serta kabel.</p>
          </div>

          <div className="pick-side-checklist">
            <label className="pick-side-checkbox-label">
              <input
                type="checkbox"
                checked={directionChecked}
                onChange={(event) => setDirectionChecked(event.target.checked)}
              />
              <span>A dan B sudah sesuai layar fisik kelas.</span>
            </label>
            <label className="pick-side-checkbox-label">
              <input
                type="checkbox"
                checked={safetyChecked}
                onChange={(event) => setSafetyChecked(event.target.checked)}
              />
              <span>Area gerak aman, cukup terang, dan tidak licin.</span>
            </label>
          </div>

          <div className="pick-side-calib-action">
            <button
              type="button"
              className="pick-side-primary"
              disabled={!directionChecked || !safetyChecked || isMutating || isReconnecting}
              onClick={() => void handleCompleteCalibration()}
            >
              {isMutating ? 'Menyiapkan…' : 'Siap Bermain'}
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 4. READY PHASE
  if (state.phase === 'ready') {
    return (
      <main className="pick-side-root pick-side-setup pick-side-transition-screen">
        <Brand className="pick-side-transition-brand" />
        <section className="pick-side-panel pick-side-transition-panel pick-side-ready-panel">
          <div className="pick-side-transition-step"><span>04</span> {state.practiceComplete ? 'SIAP MAIN' : 'RONDE PEMANASAN'}</div>
          <div className="pick-side-ready-stage" aria-hidden="true">
            <strong>A</strong><span>TENGAH</span><strong>B</strong>
          </div>
          <h1>{state.practiceComplete ? 'Semua kembali ke tengah' : 'Coba satu ronde pemanasan'}</h1>
          <p className="pick-side-safety-callout">
            Baca soal, pikirkan jawaban, lalu berjalan setelah aba-aba. Jangan berlari atau mendorong.
          </p>
          {onlineError && (
            <div className="pick-side-alert" role="alert">
              <span>{onlineError}</span>
            </div>
          )}
          <div className="pick-side-actions">
            <button
              type="button"
              className="pick-side-primary"
              disabled={isMutating || isReconnecting}
              onClick={() => void handleStartMatch()}
            >
              {isMutating
                ? 'Memulai…'
                : state.practiceComplete
                  ? 'Mulai Game (Spasi)'
                  : 'Mulai Pemanasan (Spasi)'}
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 5. FINISHED SUMMARY PHASE
  if (state.phase === 'finished') {
    return (
      <main className="pick-side-root pick-side-setup pick-side-transition-screen">
        <Brand className="pick-side-transition-brand" />
        <section className="pick-side-panel pick-side-transition-panel pick-side-finish">
          <div className="pick-side-transition-step"><span><Icon name="check" /></span> SESI SELESAI</div>
          <h1>Great choices!</h1>
          <p>Kamera sudah dihentikan. Tidak ada video atau identitas siswa yang disimpan.</p>

          {onlineError && (
            <div className="pick-side-alert" role="alert">
              <span>{onlineError}</span>
            </div>
          )}

          {isLoadingReport && (
            <div className="pick-side-alert is-restoring" role="status">
              <span>Menyusun ringkasan match resmi dari UtiPlay...</span>
            </div>
          )}

          {reportData && (
            <div className="pick-side-report-summary">
              <div className="report-stat-grid">
                <div className="report-stat-item">
                  <span>Total Ronde</span>
                  <strong>{reportData.rounds.total}</strong>
                </div>
                <div className="report-stat-item">
                  <span>Ronde Selesai</span>
                  <strong>{reportData.rounds.revealed}</strong>
                </div>
                {reportData.observations.total_survivors > 0 && (
                  <div className="report-stat-item">
                    <span>Siswa Bertahan</span>
                    <strong>{reportData.observations.total_survivors}</strong>
                  </div>
                )}
                <div className="report-stat-item">
                  <span>Mode</span>
                  <strong style={{ fontSize: '1rem', textTransform: 'capitalize' }}>{reportData.match.mode}</strong>
                </div>
              </div>
              <p className="report-privacy-note">
                ✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).
              </p>
            </div>
          )}

          {!onlineMatch && !reportData && (
            <div className="pick-side-report-summary">
              <div className="report-stat-grid">
                <div className="report-stat-item">
                  <span>Total Ronde</span>
                  <strong>{state.questionCount}</strong>
                </div>
                <div className="report-stat-item">
                  <span>Ronde Selesai</span>
                  <strong>{state.currentQuestion + 1}</strong>
                </div>
                <div className="report-stat-item">
                  <span>Mode</span>
                  <strong style={{ fontSize: '1rem' }}>Mode latihan</strong>
                </div>
              </div>
              <p className="report-privacy-note">
                ✓ Latihan selesai dan hasil tidak disimpan di UtiPlay. Privasi aman (kamera tidak direkam).
              </p>
            </div>
          )}

          <div className="pick-side-actions">
            <button
              type="button"
              className="pick-side-primary"
              disabled={isMutating || isReconnecting}
              onClick={() => void handleRematch()}
            >
              {isMutating ? 'Menyiapkan…' : onlineMatch ? 'Main Lagi (Rematch)' : 'Main Lagi'}
            </button>
            <a className="pick-side-secondary" href="/?game=classroom-action">
              Kembali ke Classroom Action
            </a>
          </div>
        </section>
      </main>
    )
  }

  // 6. ACTIVE GAME LOOP
  return (
    <main className={`pick-side-root pick-side-active ${isReadingStage ? 'is-reading' : ''} ${prefersReducedMotion ? 'reduced-motion' : ''}`}>
      <header className="pick-side-topbar">
        <div className="pick-side-brand">
          <Brand variant="mark" linked={false} />
          <strong>Pick A Side</strong>
          <span className="pick-side-round-pill">
            {state.isPractice ? 'Pemanasan' : `Soal ${state.currentQuestion + 1}/${state.questionCount}`}
          </span>
        </div>

        {renderToolbar(true)}

        <button
          type="button"
          className="pick-side-quit-btn"
          disabled={isMutating || isReconnecting}
          onClick={() => void handleFinish()}
          title="Akhiri permainan sekarang"
        >
          Akhiri
        </button>
      </header>

      {isReconnecting && (
        <div className="pick-side-alert is-restoring" role="alert">
          <span>Koneksi UtiPlay terputus sementara. Kamera tetap lokal; kontrol game dikunci sampai tersambung.</span>
        </div>
      )}

      {onlineError && (
        <div className="pick-side-alert" role="alert">
          <span>{onlineError}</span>
        </div>
      )}

      {!isReadingStage && <section className="pick-side-question" aria-label="Pertanyaan dan Timer">
        <div className="pick-side-prompt" role="region" aria-label="Pertanyaan">
          <small>PERTANYAAN</small>
          <h1 title={question.prompt}>{question.prompt}</h1>
        </div>
        <div
          className={`pick-side-timer ${visiblePhase === 'answering' && visibleRemaining <= 3 ? 'is-urgent' : ''}`}
          aria-label="Sisa waktu"
          role="timer"
        >
          {state.phase === 'paused'
            ? 'PAUSE'
            : visiblePhase === 'countdown'
              ? visibleCountdown
              : visiblePhase === 'answering'
                ? visibleRemaining
                : visiblePhase === 'locked'
                ? 'LOCK'
                  : visiblePhase === 'skipped'
                    ? 'LEWAT'
                    : visiblePhase === 'resetting'
                      ? visibleCountdown
                      : 'HASIL'}
        </div>
      </section>}

      <div className="pick-side-play-area">
        <CameraStage
          question={question}
          phase={visiblePhase}
          stream={camera.stream}
          mirrored={mirrored}
          noCamera={noCamera}
          hideOptions={isReadingStage}
          countdown={visibleCountdown}
          onVideoElement={setVideoElement}
        />
        {isReadingStage && <ReadingPanel question={question} phase={visiblePhase} />}
      </div>

      {camera.stream && !noCamera && (
        <MotionZonePanel
          decision={motion}
          enabled={motionEnabled}
          autoLock={autoLockEnabled}
          canLock={state.phase === 'answering' && !isMutating && !isReconnecting}
          showLock={state.phase === 'answering'}
          onEnabledChange={handleMotionEnabledChange}
          onAutoLockChange={handleAutoLockChange}
          onLockZone={handleMotionLock}
        />
      )}

      <footer className="pick-side-controls">
        <div className="pick-side-instruction" role="status" aria-live="polite">
          <p>
            {state.phase === 'paused'
              ? isReadingStage ? 'Permainan dijeda. Lanjutkan untuk membaca dan berpikir.' : `Permainan dijeda. Sisa waktu ${serverSeconds} detik.`
              : visiblePhase === 'reading' || visiblePhase === 'thinking'
                ? 'Waktu memilih belum dimulai.'
                : visiblePhase === 'countdown'
                ? 'Bersiap di tengah.'
                : visiblePhase === 'answering'
                  ? 'Berjalan ke A atau B.'
                  : visiblePhase === 'locked'
                    ? 'KUNCI — berhenti di tempat.'
                    : visiblePhase === 'skipped'
                      ? 'Soal dilewati. Tidak ada siswa yang dieliminasi.'
                      : visiblePhase === 'resetting'
                        ? 'Kembali ke tengah.'
                        : question.explanation}
          </p>
        </div>

        <div className="pick-side-action-buttons">
          {(state.phase === 'reading' || state.phase === 'thinking') && (
            <button
              type="button"
              className="pick-side-primary"
              disabled={isMutating || isReconnecting}
              onClick={() => void handleReadingAdvance()}
            >
              {isMutating ? 'Menyiapkan…' : state.phase === 'reading' ? 'Tampilkan Pilihan (Spasi)' : 'Mulai Memilih (Spasi)'}
            </button>
          )}
          {state.phase === 'answering' && (
            <button
              type="button"
              className="pick-side-secondary"
              disabled={isMutating || isReconnecting}
              onClick={() => void handleLock()}
            >
              {isMutating ? 'Mengunci…' : 'Kunci Sekarang (Spasi)'}
            </button>
          )}
          {state.phase === 'locked' && (
            <button
              type="button"
              className="pick-side-primary"
              disabled={isMutating || isReconnecting}
              onClick={() => void handleReveal()}
            >
              {isMutating ? 'Membuka Jawaban…' : 'Buka Jawaban (Spasi)'}
            </button>
          )}
          {(state.phase === 'revealed' || state.phase === 'skipped') && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {!state.isPractice
                && state.phase === 'revealed'
                && onlineMatch?.mode === 'survival'
                && onlineMatch.observation_enabled && (
                <div className="pick-side-obs-container" aria-label="Observasi Ronde">
                  <span className="pick-side-obs-label">Observasi:</span>
                  <div className="pick-side-obs-inputs">
                    <label>
                      <span>A:</span>
                      <input
                        type="number"
                        min="0"
                        max="200"
                        placeholder="0"
                        value={obsLeft}
                        onChange={(e) => setObsLeft(e.target.value)}
                        aria-label="Jumlah siswa di sisi A"
                      />
                    </label>
                    <label>
                      <span>B:</span>
                      <input
                        type="number"
                        min="0"
                        max="200"
                        placeholder="0"
                        value={obsRight}
                        onChange={(e) => setObsRight(e.target.value)}
                        aria-label="Jumlah siswa di sisi B"
                      />
                    </label>
                    <label>
                      <span>Lolos:</span>
                      <input
                        type="number"
                        min="0"
                        max="200"
                        placeholder="0"
                        value={obsSurvivors}
                        onChange={(e) => setObsSurvivors(e.target.value)}
                        aria-label="Jumlah siswa bertahan"
                      />
                    </label>
                  </div>
                </div>
              )}
              <button
                type="button"
                className="pick-side-primary"
                disabled={isMutating || isReconnecting}
                onClick={() => void handleNext()}
              >
                {isMutating
                  ? 'Menyimpan…'
                  : state.isPractice
                    ? 'Selesai Pemanasan (Spasi)'
                    : state.phase === 'skipped'
                      ? 'Lanjut Tanpa Eliminasi (Spasi)'
                      : state.currentQuestion + 1 >= state.questionCount
                        ? 'Akhiri & Rayakan (Spasi)'
                        : 'Ronde Berikutnya (Spasi)'}
              </button>
            </div>
          )}
          {state.phase === 'resetting' && (
            <button
              type="button"
              className="pick-side-secondary"
              onClick={() => dispatch({ type: 'SKIP_RESET' })}
            >
              Lanjut Sekarang (Spasi)
            </button>
          )}
        </div>
      </footer>
    </main>
  )
}
