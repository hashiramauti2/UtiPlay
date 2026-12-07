import { useEffect, useState, type ReactNode } from 'react'
import type { LiveSnapshot } from '../../services/live-api'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import type { useGameFullscreen } from '../shared/use-game-fullscreen'
import { RACE_PROJECTOR_SCENE } from './game-definition'
import { LiveProjector } from './LiveProjector'
import { LiveDiagnosticsButton } from './LiveDiagnostics'
import { RaceProjectorGlyph } from './RaceProjectorGlyph'
import { RaceLeaderboard, RacePodium } from './RaceLeaderboard'
import './race-arena-theme.css'
import './race-results.css'

const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

export function RaceHostStage({ snapshot, remaining, connected, disabled, fullscreen, message, qr, joinUrl, onEnd, recap }: {
  snapshot: LiveSnapshot
  remaining: number
  connected: boolean
  disabled: boolean
  fullscreen: ReturnType<typeof useGameFullscreen>
  message: ReactNode
  qr: string
  joinUrl: string
  onEnd: () => void
  recap: ReactNode
}) {
  const [recapOpen, setRecapOpen] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  useEffect(() => {
    const scene = new Image()
    scene.onload = () => setSceneReady(true)
    scene.src = RACE_PROJECTOR_SCENE
    return () => { scene.onload = null }
  }, [])
  const countdown = snapshot.status === 'countdown'
  const finished = snapshot.status === 'finished'
  const running = snapshot.status === 'active'
  const closed = snapshot.status === 'cancelled' || snapshot.status === 'expired'
  const duration = snapshot.race_seconds ?? 0
  const seconds = Math.min(Math.ceil(remaining / 1000), countdown ? 3 : duration || Infinity)
  const durationMs = duration * 1000
  const progress = durationMs ? Math.min(100, 100 * remaining / durationMs) : 0

  return <LiveProjector mode="Arcade Race" title={snapshot.title} fullscreen={fullscreen}
    className={(running ? 'race-projector-playing' : finished ? 'race-projector-results race-arena-theme' : '') + (sceneReady ? ' race-scene-ready' : '')}
    invite={countdown || running ? { pin: snapshot.pin, qr, url: joinUrl, rejoin: true } : undefined}
    titleIcon={running && <Icon className="race-controller-icon" name="game" />}
    headerActions={<LiveDiagnosticsButton roomId={snapshot.id} label="Koneksi" />}
    message={<>{!connected && <p className="race-stale" role="status"><Icon name="alert" />Tampilan sesi terakhir tetap terlihat.</p>}{message}</>}
    footer={<>
      {running && <button type="button" className="ui-button race-end-button" disabled={disabled} onClick={onEnd}><RaceProjectorGlyph name="finish-flag" />Akhiri sesi</button>}
      {finished && <button type="button" className="ui-button ui-button-primary" onClick={() => setRecapOpen(true)}><Icon name="studio" />Buka rekap kelas</button>}
      {(finished || closed) && <a className="ui-button" href="/?game=live-arena">Kembali ke Live Arena</a>}
    </>}>
    {countdown && <section className="race-countdown" aria-label="Hitung mundur mulai">
      <h1>Bersiap untuk balapan</h1>
      <strong key={seconds}>{seconds || 'Siap!'}</strong>
      <p>{snapshot.participants.length} peserta · {snapshot.count} soal</p>
    </section>}
    {running && <>
      <h1 className="race-scene-title"><span>Pantau Arcade Race</span></h1>
      <div className="race-session-hud">
        <div className="race-session-clock">
          <RaceProjectorGlyph name="hourglass" />
          <span>Sisa waktu sesi</span>
          <strong role="timer" className={seconds <= 30 ? 'is-urgent' : undefined}>{clock(seconds)}</strong>
        </div>
        <p className="race-session-finished"><RaceProjectorGlyph name="players" />{snapshot.participants.filter(player => player.finished).length}/{snapshot.participants.length} peserta selesai</p>
        <div className="race-session-track" aria-hidden="true"><span style={{ width: progress + '%' }} /></div>
      </div>
      {durationMs > 0 && remaining > durationMs - 1600 && <div className="race-start-flash" aria-hidden="true">Mulai!</div>}
      <RaceLeaderboard participants={snapshot.participants} questionCount={snapshot.count} finished={false} />
    </>}
    {closed && <section className="race-countdown"><h1>{snapshot.status === 'cancelled' ? 'Race dibatalkan' : 'Sesi kedaluwarsa'}</h1></section>}
    {finished && <><RacePodium participants={snapshot.participants} /><RaceLeaderboard participants={snapshot.participants} questionCount={snapshot.count} finished /></>}
    {recapOpen && finished && <GameDialog title="Rekap kelas" onClose={() => setRecapOpen(false)}>{recap}</GameDialog>}
  </LiveProjector>
}
