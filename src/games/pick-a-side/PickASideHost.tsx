import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { pickASideMockPack, pickASidePracticeQuestion } from './mock-pack'
import { initialPickASideState, pickASideReducer } from './state-machine'
import { useCameraStream } from './use-camera-stream'
import { useAudioPreference } from '../shared/use-audio-preference'
import { useReducedMotion } from '../shared/use-reduced-motion'
import { pickASideApi, type PickASidePack, type PickASideMatchSnapshot } from '../../services/pick-a-side-api'
import { UtiPlayApiError } from '../../services/utiplay-api'
import type { PickASideQuestion } from './types'
import './pick-a-side.css'

function StageVideo({
  stream,
  mirrored,
  noCamera,
}: {
  stream: MediaStream | null
  mirrored: boolean
  noCamera: boolean
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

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
      ref={videoRef}
      className={mirrored ? 'pick-side-video is-mirrored' : 'pick-side-video'}
      autoPlay
      muted
      playsInline
      aria-label="Tampilan langsung kamera panggung kelas"
    />
  )
}

function CameraStage({
  question,
  phase,
  stream,
  mirrored,
  noCamera,
}: {
  question: PickASideQuestion
  phase: string
  stream: MediaStream | null
  mirrored: boolean
  noCamera: boolean
}) {
  const revealed = phase === 'revealed'
  const sideClass = revealed ? `is-revealed correct-${question.correctOption.toLowerCase()}` : ''

  return (
    <section className={`pick-side-stage ${sideClass}`} aria-live="polite">
      <StageVideo stream={stream} mirrored={mirrored} noCamera={noCamera} />

      {/* Framing guides and zone division */}
      <div className="pick-side-zones" aria-hidden="true">
        <div className="pick-zone pick-zone-a">
          <div className="pick-zone-header">
            <strong>A</strong>
            <span className="pick-zone-tag">{question.optionA}</span>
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
            <span className="pick-zone-tag">{question.optionB}</span>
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
          <span>BERSIAP</span>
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
  const [state, dispatch] = useReducer(pickASideReducer, initialPickASideState)
  const [roundSeconds, setRoundSeconds] = useState(8)
  const [mirrored, setMirrored] = useState(() => {
    if (typeof window === 'undefined') return true
    return localStorage.getItem('utiplay.pick-a-side.mirror') !== 'false'
  })
  const [noCamera, setNoCamera] = useState(false)
  const [directionChecked, setDirectionChecked] = useState(false)
  const [safetyChecked, setSafetyChecked] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Phase 3: Online Match & Backend Packs State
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

  const camera = useCameraStream()
  const audio = useAudioPreference()
  const prefersReducedMotion = useReducedMotion()
  const stopCamera = camera.stop

  const question = useMemo(
    () => (state.isPractice ? pickASidePracticeQuestion : (questions[state.currentQuestion] || pickASideMockPack[0])),
    [questions, state.currentQuestion, state.isPractice],
  )

  // Match restoration from URL ?match= and backend packs loading
  useEffect(() => {
    let isCancelled = false
    const searchParams = new URLSearchParams(window.location.search)
    const matchId = searchParams.get('match')

    if (matchId) {
      setIsRestoringMatch(true)
      pickASideApi
        .snapshot(matchId)
        .then((snapshot) => {
          if (isCancelled) return
          setOnlineMatch(snapshot)
          setRoundSeconds(snapshot.round_seconds)
          setQuestionLimit(snapshot.question_limit)
          setSelectedPackSlug(snapshot.pack.slug)

          if (snapshot.rounds && snapshot.rounds.length > 0) {
            const mapped: PickASideQuestion[] = snapshot.rounds.map((r) => {
              const mock = pickASideMockPack.find(
                (m) => m.prompt === r.question_text || m.id === `ps-00${r.sequence}`
              )
              return {
                id: `round-${r.sequence}`,
                prompt: r.question_text,
                optionA: r.option_a,
                optionB: r.option_b,
                correctOption: r.correct_option || mock?.correctOption || 'A',
                explanation: r.explanation || mock?.explanation || '',
              }
            })
            setQuestions(mapped)
          }

          if (snapshot.status === 'ready' || snapshot.status === 'in_progress') {
            dispatch({
              type: 'CONTINUE_SETUP',
              roundSeconds: snapshot.round_seconds,
              questionCount: snapshot.question_limit,
            })
            dispatch({ type: 'COMPLETE_CALIBRATION' })
          } else {
            dispatch({
              type: 'CONTINUE_SETUP',
              roundSeconds: snapshot.round_seconds,
              questionCount: snapshot.question_limit,
            })
          }
        })
        .catch((err) => {
          if (isCancelled) return
          setRestoreError(err instanceof Error ? err.message : 'Match tidak ditemukan atau kedaluwarsa.')
          searchParams.delete('match')
          const newUrl = `${window.location.pathname}?${searchParams.toString()}`
          window.history.replaceState({}, '', newUrl)
        })
        .finally(() => {
          if (!isCancelled) setIsRestoringMatch(false)
        })
    }

    pickASideApi
      .packs()
      .then((packs) => {
        if (isCancelled) return
        setBackendPacks(packs)
        if (packs.length > 0) {
          const defaultPack = packs.find((p) => p.pilot_ready) || packs[0]
          setSelectedPackSlug(defaultPack.slug)
        }
      })
      .catch((err) => {
        if (isCancelled) return
        if (err instanceof UtiPlayApiError && (err.status === 401 || err.status === 403)) {
          setAuthError({
            status: err.status,
            message: err.message || 'Sesi UtiClass belum aktif atau akun Anda bukan Guru/Admin.',
          })
        }
      })

    return () => {
      isCancelled = true
    }
  }, [])

  // Sync mirror preference
  useEffect(() => {
    localStorage.setItem('utiplay.pick-a-side.mirror', String(mirrored))
  }, [mirrored])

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
    const shouldWakeLock = ['countdown', 'answering', 'locked', 'revealed', 'resetting'].includes(state.phase)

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

  // Audio cues on state transitions
  useEffect(() => {
    if (state.phase === 'countdown' || state.phase === 'answering') {
      audio.playTick()
    } else if (state.phase === 'locked') {
      audio.playLock()
    } else if (state.phase === 'revealed') {
      audio.playReveal(true)
    } else if (state.phase === 'finished') {
      audio.playFinish()
    }
  }, [state.phase, state.countdown, state.remaining, audio])

  // Ticking timer for countdown, answering, and resetting
  useEffect(() => {
    if (state.phase !== 'countdown' && state.phase !== 'answering' && state.phase !== 'resetting') return
    const timer = window.setTimeout(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearTimeout(timer)
  }, [state.phase, state.countdown, state.remaining])

  // Keyboard navigation & accessibility shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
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

      if (event.code === 'Space' || event.code === 'Enter') {
        event.preventDefault()
        if (state.phase === 'answering') {
          dispatch({ type: 'LOCK' })
        } else if (state.phase === 'locked') {
          dispatch({ type: 'REVEAL' })
        } else if (state.phase === 'revealed') {
          dispatch({ type: 'NEXT' })
        } else if (state.phase === 'resetting') {
          dispatch({ type: 'SKIP_RESET' })
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [state.phase, audio, toggleFullscreen])

  const startCamera = async (targetDeviceId?: string) => {
    const started = await camera.start(targetDeviceId)
    if (started) {
      setNoCamera(false)
      dispatch({ type: 'CAMERA_READY' })
    }
  }

  const handleContinueSetup = async () => {
    if (useLocalDemo || authError || backendPacks.length === 0) {
      dispatch({
        type: 'CONTINUE_SETUP',
        roundSeconds,
        questionCount: Math.min(questionLimit, pickASideMockPack.length),
      })
      return
    }

    setIsCreatingMatch(true)
    try {
      const snapshot = await pickASideApi.createMatch({
        pack_slug: selectedPackSlug,
        mode: 'survival',
        question_limit: questionLimit,
        round_seconds: roundSeconds,
        shuffle_questions: false,
      })

      setOnlineMatch(snapshot)

      if (snapshot.rounds && snapshot.rounds.length > 0) {
        const mapped: PickASideQuestion[] = snapshot.rounds.map((r) => {
          const mock = pickASideMockPack.find(
            (m) => m.prompt === r.question_text || m.id === `ps-00${r.sequence}`
          )
          return {
            id: `round-${r.sequence}`,
            prompt: r.question_text,
            optionA: r.option_a,
            optionB: r.option_b,
            correctOption: r.correct_option || mock?.correctOption || 'A',
            explanation: r.explanation || mock?.explanation || '',
          }
        })
        setQuestions(mapped)
      }

      const searchParams = new URLSearchParams(window.location.search)
      searchParams.set('game', 'pick-a-side-camera-quiz')
      searchParams.set('view', 'host')
      searchParams.set('match', snapshot.public_id)
      window.history.replaceState({}, '', `${window.location.pathname}?${searchParams.toString()}`)

      dispatch({
        type: 'CONTINUE_SETUP',
        roundSeconds: snapshot.round_seconds,
        questionCount: snapshot.question_limit,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat sesi match online.'
      alert(`Gagal membuat sesi match UtiClass: ${msg}\nMelanjutkan dengan mode demo lokal.`)
      dispatch({
        type: 'CONTINUE_SETUP',
        roundSeconds,
        questionCount: pickASideMockPack.length,
      })
    } finally {
      setIsCreatingMatch(false)
    }
  }

  // Topbar reusable toolbar
  const renderToolbar = (showDeviceSelector = true) => (
    <div className="pick-side-toolbar" role="toolbar" aria-label="Kontrol Guru">
      {onlineMatch && (
        <span className="pick-side-match-badge" title={`Sesi UtiClass resmi: ${onlineMatch.public_id}`}>
          ● Match #{onlineMatch.public_id.slice(0, 8)}
        </span>
      )}
      {!onlineMatch && useLocalDemo && (
        <span className="pick-side-match-badge is-offline" title="Mode Demo Lokal">
          ○ Demo Lokal
        </span>
      )}

      <button
        type="button"
        className="pick-side-tool-btn"
        onClick={() => audio.toggleMute()}
        title={audio.muted ? 'Aktifkan Suara (S)' : 'Senyapkan Suara (S)'}
        aria-label={audio.muted ? 'Aktifkan Suara' : 'Senyapkan Suara'}
      >
        {audio.muted ? '🔇 Mute' : '🔊 Suara'}
      </button>

      {!noCamera && (
        <button
          type="button"
          className="pick-side-tool-btn"
          onClick={() => setMirrored((prev) => !prev)}
          title="Ubah Mirror Kamera (M)"
          aria-label={`Mirror kamera ${mirrored ? 'aktif' : 'nonaktif'}`}
        >
          {mirrored ? '↔ Mirror On' : '→ Mirror Off'}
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
        {isFullscreen ? '✖ Keluar Fullscreen' : '⛶ Fullscreen'}
      </button>
    </div>
  )

  // 1. SETUP PHASE
  if (state.phase === 'setup') {
    const selectedPack = backendPacks.find((p) => p.slug === selectedPackSlug)

    return (
      <main className="pick-side-root pick-side-setup">
        <a className="pick-side-back" href="/">← Kembali ke UtiPlay</a>
        <section className="pick-side-panel">
          <p className="pick-side-kicker">UTIPLAY · CAMERA QUIZ</p>
          <h1>Pick A Side</h1>
          <p className="pick-side-tagline">Bergerak. Memilih. Bertahan.</p>

          {isRestoringMatch && (
            <div className="pick-side-alert is-restoring" role="status">
              <span>Memulihkan sesi match dari server...</span>
            </div>
          )}

          {restoreError && (
            <div className="pick-side-alert" role="alert">
              <span>{restoreError}</span>
            </div>
          )}

          {authError && !useLocalDemo && (
            <div className="pick-side-alert-auth" role="alert">
              <strong>Sesi UtiClass Diperlukan</strong>
              <span>{authError.message}</span>
              <div className="pick-side-auth-actions">
                <a href="/utiplay/launch" className="pick-side-login-link">
                  Masuk via UtiClass
                </a>
                <button
                  type="button"
                  className="pick-side-demo-btn"
                  onClick={() => {
                    setUseLocalDemo(true)
                  }}
                >
                  Gunakan Mode Demo Lokal
                </button>
              </div>
            </div>
          )}

          <div className="pick-side-config">
            <div>
              <span>Mode Permainan</span>
              <strong>Survival</strong>
              <small>Guru mengawasi eliminasi fisik kelas.</small>
            </div>
            <div>
              <span>Bank Soal</span>
              {backendPacks.length > 0 && !useLocalDemo ? (
                <select
                  value={selectedPackSlug}
                  onChange={(e) => setSelectedPackSlug(e.target.value)}
                  aria-label="Pilih bank soal resmi"
                >
                  {backendPacks.map((pack) => (
                    <option key={pack.slug} value={pack.slug}>
                      {pack.name} ({pack.questions_count} Soal{pack.pilot_ready ? ' · Pilot' : ''})
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <strong>{pickASideMockPack.length} Soal</strong>
                  <small>Lokal tanpa backend.</small>
                </>
              )}
            </div>
            <label>
              <span>Jumlah Soal</span>
              <select
                value={questionLimit}
                onChange={(e) => setQuestionLimit(Number(e.target.value))}
                aria-label="Pilih jumlah soal untuk match ini"
              >
                {[5, 10, 15, 20].map((limit) => (
                  <option
                    key={limit}
                    value={limit}
                    disabled={selectedPack ? limit > selectedPack.questions_count : limit > pickASideMockPack.length}
                  >
                    {limit} Soal
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Waktu Berpikir</span>
              <select
                value={roundSeconds}
                onChange={(event) => setRoundSeconds(Number(event.target.value))}
                aria-label="Pilih durasi waktu berpikir tiap ronde"
              >
                {[5, 8, 10, 15].map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {seconds} detik
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            className="pick-side-primary"
            disabled={isCreatingMatch || isRestoringMatch}
            onClick={() => void handleContinueSetup()}
          >
            {isCreatingMatch ? 'Menyiapkan Match…' : 'Lanjut ke Kamera'}
          </button>
        </section>
      </main>
    )
  }

  // 2. PERMISSION PHASE
  if (state.phase === 'permission') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel">
          <p className="pick-side-kicker">IZIN KAMERA</p>
          <h1>Kamera tetap lokal</h1>
          <p>Kamera hanya tampil di perangkat ini. UtiPlay tidak merekam atau mengunggah video.</p>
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
      <main className="pick-side-root">
        <header className="pick-side-topbar">
          <div className="pick-side-brand">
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
        />

        <section className="pick-side-calibration">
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
              disabled={!directionChecked || !safetyChecked}
              onClick={() => dispatch({ type: 'COMPLETE_CALIBRATION' })}
            >
              Siap Bermain
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 4. READY PHASE
  if (state.phase === 'ready') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel">
          <p className="pick-side-kicker">{state.practiceComplete ? 'SIAP MAIN' : 'RONDE LATIHAN'}</p>
          <h1>{state.practiceComplete ? 'Semua kembali ke tengah' : 'Coba satu ronde dahulu'}</h1>
          <p className="pick-side-safety-callout">
            Berjalan ke pilihanmu. Jangan berlari atau mendorong.
          </p>
          <div className="pick-side-actions">
            <button
              type="button"
              className="pick-side-primary"
              onClick={() =>
                dispatch({
                  type: state.practiceComplete ? 'START_MATCH' : 'START_PRACTICE',
                })
              }
            >
              {state.practiceComplete ? 'Mulai Game (Spasi)' : 'Mulai Latihan (Spasi)'}
            </button>
          </div>
        </section>
      </main>
    )
  }

  // 5. FINISHED SUMMARY PHASE
  if (state.phase === 'finished') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel pick-side-finish">
          <p className="pick-side-kicker">SELESAI</p>
          <h1>Great choices!</h1>
          <p>Kamera sudah dihentikan. Tidak ada video atau identitas siswa yang disimpan.</p>
          <div className="pick-side-actions">
            <button
              type="button"
              className="pick-side-primary"
              onClick={() => {
                setNoCamera(false)
                setDirectionChecked(false)
                setSafetyChecked(false)
                dispatch({ type: 'RESET' })
              }}
            >
              Main Lagi
            </button>
            <a className="pick-side-secondary" href="/">
              Kembali ke UtiPlay
            </a>
          </div>
        </section>
      </main>
    )
  }

  // 6. ACTIVE GAME LOOP (countdown, answering, locked, revealed, resetting)
  return (
    <main className={`pick-side-root ${prefersReducedMotion ? 'reduced-motion' : ''}`}>
      <header className="pick-side-topbar">
        <div className="pick-side-brand">
          <strong>Pick A Side</strong>
          <span className="pick-side-round-pill">
            {state.isPractice ? 'Latihan' : `Soal ${state.currentQuestion + 1}/${state.questionCount}`}
          </span>
        </div>

        {renderToolbar(true)}

        <button
          type="button"
          className="pick-side-quit-btn"
          onClick={() => dispatch({ type: 'FINISH' })}
          title="Akhiri permainan sekarang"
        >
          Akhiri
        </button>
      </header>

      <section className="pick-side-question">
        <div className="pick-side-prompt">
          <small>PERTANYAAN</small>
          <h1>{question.prompt}</h1>
        </div>
        <div
          className={`pick-side-timer ${state.phase === 'answering' && state.remaining <= 3 ? 'is-urgent' : ''}`}
          aria-label="Sisa waktu"
          role="timer"
        >
          {state.phase === 'countdown'
            ? state.countdown
            : state.phase === 'answering'
              ? state.remaining
              : state.phase === 'locked'
                ? 'LOCK'
                : state.phase === 'resetting'
                  ? state.countdown
                  : 'HASIL'}
        </div>
      </section>

      <div className="pick-side-options">
        <div className={`option-card option-a ${state.phase === 'revealed' && question.correctOption === 'A' ? 'is-winner' : ''}`}>
          <b>A</b>
          <span>{question.optionA}</span>
        </div>
        <div className={`option-card option-b ${state.phase === 'revealed' && question.correctOption === 'B' ? 'is-winner' : ''}`}>
          <b>B</b>
          <span>{question.optionB}</span>
        </div>
      </div>

      <CameraStage
        question={question}
        phase={state.phase}
        stream={camera.stream}
        mirrored={mirrored}
        noCamera={noCamera}
      />

      <footer className="pick-side-controls">
        <div className="pick-side-instruction">
          <p>
            {state.phase === 'countdown'
              ? 'Bersiap di tengah.'
              : state.phase === 'answering'
                ? 'Berjalan ke A atau B.'
                : state.phase === 'locked'
                  ? 'KUNCI — berhenti di tempat.'
                  : state.phase === 'resetting'
                    ? 'Kembali ke tengah.'
                    : question.explanation}
          </p>
        </div>

        <div className="pick-side-action-buttons">
          {state.phase === 'answering' && (
            <button
              type="button"
              className="pick-side-secondary"
              onClick={() => dispatch({ type: 'LOCK' })}
            >
              Kunci Sekarang (Spasi)
            </button>
          )}
          {state.phase === 'locked' && (
            <button
              type="button"
              className="pick-side-primary"
              onClick={() => dispatch({ type: 'REVEAL' })}
            >
              Buka Jawaban (Spasi)
            </button>
          )}
          {state.phase === 'revealed' && (
            <button
              type="button"
              className="pick-side-primary"
              onClick={() => dispatch({ type: 'NEXT' })}
            >
              {state.isPractice
                ? 'Selesai Latihan (Spasi)'
                : state.currentQuestion + 1 >= state.questionCount
                  ? 'Akhiri & Rayakan (Spasi)'
                  : 'Ronde Berikutnya (Spasi)'}
            </button>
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
