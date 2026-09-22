import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { pickASideMockPack, pickASidePracticeQuestion } from './mock-pack'
import { initialPickASideState, pickASideReducer } from './state-machine'
import { useCameraStream } from './use-camera-stream'
import type { PickASideQuestion } from './types'
import './pick-a-side.css'

function StageVideo({ stream, mirrored, noCamera }: { stream: MediaStream | null; mirrored: boolean; noCamera: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (video) video.srcObject = stream
    return () => {
      if (video) video.srcObject = null
    }
  }, [stream])

  if (noCamera) return <div className="pick-side-no-camera">Mode tanpa kamera</div>

  return (
    <video
      ref={videoRef}
      className={mirrored ? 'pick-side-video is-mirrored' : 'pick-side-video'}
      autoPlay
      muted
      playsInline
      aria-label="Tampilan langsung kamera kelas"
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
      <div className="pick-side-zones" aria-hidden="true">
        <div className="pick-zone pick-zone-a">
          <strong>A</strong>
          {revealed && <span>{question.correctOption === 'A' ? '✓ BENAR' : '× BELUM TEPAT'}</span>}
        </div>
        <div className="pick-zone-center"><span>— TENGAH —</span></div>
        <div className="pick-zone pick-zone-b">
          <strong>B</strong>
          {revealed && <span>{question.correctOption === 'B' ? '✓ BENAR' : '× BELUM TEPAT'}</span>}
        </div>
      </div>
      {phase === 'countdown' && <div className="pick-side-state-badge">BERSIAP</div>}
      {phase === 'locked' && <div className="pick-side-state-badge is-lock">KUNCI — BERHENTI</div>}
    </section>
  )
}

export function PickASideHost() {
  const [state, dispatch] = useReducer(pickASideReducer, initialPickASideState)
  const [roundSeconds, setRoundSeconds] = useState(8)
  const [mirrored, setMirrored] = useState(() => localStorage.getItem('utiplay.pick-a-side.mirror') !== 'false')
  const [noCamera, setNoCamera] = useState(false)
  const [directionChecked, setDirectionChecked] = useState(false)
  const [safetyChecked, setSafetyChecked] = useState(false)
  const camera = useCameraStream()
  const stopCamera = camera.stop

  const question = useMemo(
    () => state.isPractice ? pickASidePracticeQuestion : pickASideMockPack[state.currentQuestion],
    [state.currentQuestion, state.isPractice],
  )

  useEffect(() => {
    if (state.phase !== 'countdown' && state.phase !== 'answering') return
    const timer = window.setTimeout(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearTimeout(timer)
  }, [state.phase, state.countdown, state.remaining])

  useEffect(() => {
    localStorage.setItem('utiplay.pick-a-side.mirror', String(mirrored))
  }, [mirrored])

  useEffect(() => {
    if (state.phase === 'finished') stopCamera()
  }, [state.phase, stopCamera])

  const startCamera = async (deviceId?: string) => {
    const started = await camera.start(deviceId)
    if (started) {
      setNoCamera(false)
      dispatch({ type: 'CAMERA_READY' })
    }
  }

  if (state.phase === 'setup') {
    return (
      <main className="pick-side-root pick-side-setup">
        <a className="pick-side-back" href="/">← Kembali ke UtiPlay</a>
        <section className="pick-side-panel">
          <p className="pick-side-kicker">UTIPLAY · CAMERA GAME</p>
          <h1>Pick A Side</h1>
          <p>Bergerak. Memilih. Bertahan.</p>
          <div className="pick-side-config">
            <div><span>Mode</span><strong>Survival</strong><small>Guru mengelola eliminasi secara fisik.</small></div>
            <div><span>Soal lokal</span><strong>{pickASideMockPack.length}</strong><small>Vertical slice Fase 1.</small></div>
            <label>
              <span>Timer memilih</span>
              <select value={roundSeconds} onChange={(event) => setRoundSeconds(Number(event.target.value))}>
                {[5, 8, 10, 15].map((seconds) => <option key={seconds} value={seconds}>{seconds} detik</option>)}
              </select>
            </label>
          </div>
          <button className="pick-side-primary" onClick={() => dispatch({ type: 'CONTINUE_SETUP', roundSeconds, questionCount: pickASideMockPack.length })}>
            Lanjut ke Kamera
          </button>
        </section>
      </main>
    )
  }

  if (state.phase === 'permission') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel">
          <p className="pick-side-kicker">IZIN KAMERA</p>
          <h1>Kamera tetap lokal</h1>
          <p>Kamera hanya tampil di perangkat ini. UtiPlay tidak merekam atau mengunggah video.</p>
          {camera.message && <div className="pick-side-alert" role="alert">{camera.message}</div>}
          <div className="pick-side-actions">
            <button className="pick-side-primary" disabled={camera.status === 'requesting'} onClick={() => void startCamera()}>
              {camera.status === 'requesting' ? 'Meminta izin…' : 'Aktifkan Kamera'}
            </button>
            <button className="pick-side-secondary" onClick={() => { setNoCamera(true); dispatch({ type: 'USE_NO_CAMERA' }) }}>
              Lanjut Tanpa Kamera
            </button>
          </div>
        </section>
      </main>
    )
  }

  if (state.phase === 'calibration') {
    return (
      <main className="pick-side-root">
        <header className="pick-side-topbar"><strong>Pick A Side · Kalibrasi</strong><span>{noCamera ? 'Tanpa kamera' : '● Kamera aktif'}</span></header>
        <CameraStage question={pickASidePracticeQuestion} phase="calibration" stream={camera.stream} mirrored={mirrored} noCamera={noCamera} />
        <section className="pick-side-calibration">
          <div>
            <h2>Ikuti huruf di layar: A di kiri, B di kanan.</h2>
            <p>Pastikan seluruh area gerak terlihat dan bebas meja, tas, serta kabel.</p>
          </div>
          {!noCamera && (
            <div className="pick-side-device-row">
              <button className="pick-side-secondary" onClick={() => setMirrored((value) => !value)}>Mirror: {mirrored ? 'Aktif' : 'Nonaktif'}</button>
              {camera.devices.length > 1 && (
                <select aria-label="Pilih kamera" onChange={(event) => void startCamera(event.target.value)}>
                  {camera.devices.map((device, index) => <option value={device.deviceId} key={device.deviceId}>{device.label || `Kamera ${index + 1}`}</option>)}
                </select>
              )}
            </div>
          )}
          <label><input type="checkbox" checked={directionChecked} onChange={(event) => setDirectionChecked(event.target.checked)} /> A dan B sudah sesuai layar.</label>
          <label><input type="checkbox" checked={safetyChecked} onChange={(event) => setSafetyChecked(event.target.checked)} /> Area gerak aman dan cukup terang.</label>
          <button className="pick-side-primary" disabled={!directionChecked || !safetyChecked} onClick={() => dispatch({ type: 'COMPLETE_CALIBRATION' })}>Siap Bermain</button>
        </section>
      </main>
    )
  }

  if (state.phase === 'ready') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel">
          <p className="pick-side-kicker">{state.practiceComplete ? 'SIAP MAIN' : 'RONDE LATIHAN'}</p>
          <h1>{state.practiceComplete ? 'Semua kembali ke tengah' : 'Coba satu ronde dahulu'}</h1>
          <p>Berjalan ke pilihanmu. Jangan berlari atau mendorong.</p>
          <button className="pick-side-primary" onClick={() => dispatch({ type: state.practiceComplete ? 'START_MATCH' : 'START_PRACTICE' })}>
            {state.practiceComplete ? 'Mulai Game' : 'Mulai Latihan'}
          </button>
        </section>
      </main>
    )
  }

  if (state.phase === 'finished') {
    return (
      <main className="pick-side-root pick-side-setup">
        <section className="pick-side-panel pick-side-finish">
          <p className="pick-side-kicker">SELESAI</p>
          <h1>Great choices!</h1>
          <p>Kamera sudah dihentikan. Tidak ada video atau identitas siswa yang disimpan.</p>
          <div className="pick-side-actions">
            <button className="pick-side-primary" onClick={() => { setNoCamera(false); setDirectionChecked(false); setSafetyChecked(false); dispatch({ type: 'RESET' }) }}>Main Lagi</button>
            <a className="pick-side-secondary" href="/">Kembali ke UtiPlay</a>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="pick-side-root">
      <header className="pick-side-topbar">
        <strong>Pick A Side</strong>
        <span>{state.isPractice ? 'Latihan' : `Soal ${state.currentQuestion + 1}/${state.questionCount}`}</span>
        <button onClick={() => dispatch({ type: 'FINISH' })}>Akhiri</button>
      </header>
      <section className="pick-side-question">
        <div><small>PERTANYAAN</small><h1>{question.prompt}</h1></div>
        <div className="pick-side-timer" aria-label="Sisa waktu">
          {state.phase === 'countdown' ? state.countdown : state.phase === 'answering' ? state.remaining : state.phase === 'locked' ? 'LOCK' : 'HASIL'}
        </div>
      </section>
      <div className="pick-side-options"><div><b>A</b>{question.optionA}</div><div><b>B</b>{question.optionB}</div></div>
      <CameraStage question={question} phase={state.phase} stream={camera.stream} mirrored={mirrored} noCamera={noCamera} />
      <footer className="pick-side-controls">
        <p>{state.phase === 'countdown' ? 'Bersiap di tengah.' : state.phase === 'answering' ? 'Berjalan ke A atau B.' : state.phase === 'locked' ? 'KUNCI — berhenti di tempat.' : question.explanation}</p>
        {state.phase === 'answering' && <button className="pick-side-secondary" onClick={() => dispatch({ type: 'LOCK' })}>Kunci Sekarang</button>}
        {state.phase === 'locked' && <button className="pick-side-primary" onClick={() => dispatch({ type: 'REVEAL' })}>Buka Jawaban</button>}
        {state.phase === 'revealed' && <button className="pick-side-primary" onClick={() => dispatch({ type: 'NEXT' })}>{state.isPractice ? 'Selesai Latihan' : state.currentQuestion + 1 >= state.questionCount ? 'Akhiri & Rayakan' : 'Ronde Berikutnya'}</button>}
      </footer>
    </main>
  )
}
