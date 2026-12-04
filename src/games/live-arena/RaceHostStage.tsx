import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { LiveSnapshot } from '../../services/live-api'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { GameViewport } from '../shared/GameViewport'
import type { useGameFullscreen } from '../shared/use-game-fullscreen'
import { RaceProjectorGlyph } from './RaceProjectorGlyph'
import { RaceLeaderboard, RacePodium } from './RaceLeaderboard'
import './race-host.css'

const raceScene = '/assets/live-arena/race-projector-scene.svg'

const clock = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')

export function RaceHostStage({ snapshot, remaining, connected, disabled, fullscreen, message, qr, joinUrl, onStart, onEnd, onCancel, recap }: {
  snapshot: LiveSnapshot
  remaining: number
  connected: boolean
  disabled: boolean
  fullscreen: ReturnType<typeof useGameFullscreen>
  message: ReactNode
  qr: string
  joinUrl: string
  onStart: () => void
  onEnd: () => void
  onCancel: () => void
  recap: ReactNode
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const [recapOpen, setRecapOpen] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  useEffect(() => {
    const scene = new Image()
    scene.onload = () => setSceneReady(true)
    scene.src = raceScene
    return () => { scene.onload = null }
  }, [])
  const linkInput = useRef<HTMLInputElement>(null)
  const waiting = snapshot.status === 'lobby'
  const countdown = snapshot.status === 'countdown'
  const finished = snapshot.status === 'finished'
  const running = snapshot.status === 'active'
  const canShare = waiting || countdown || running
  const closed = snapshot.status === 'cancelled' || snapshot.status === 'expired'
  const duration = snapshot.race_seconds ?? 0
  const seconds = Math.min(Math.ceil(remaining / 1000), countdown ? 3 : duration || Infinity)
  const durationMs = duration * 1000
  const progress = durationMs ? Math.min(100, 100 * remaining / durationMs) : 0
  const joiningNote = waiting ? 'Masukkan PIN atau scan QR di UtiPlay.' : 'Pakai akun UtiPlay yang sama untuk melanjutkan sesi.'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl)
      setCopyStatus('Tautan disalin.')
    } catch {
      linkInput.current?.focus()
      linkInput.current?.select()
      setCopyStatus('Salin tautan dari kolom.')
    }
  }

  return <GameViewport className={'race-projector' + (running ? ' race-projector-playing' : finished ? ' race-projector-results' : '') + (sceneReady ? ' race-scene-ready' : '')}
    label="Layar guru Arcade Race">
    <header className="race-projector-header">
      <a href="/" aria-label="Beranda UtiPlay"><Brand variant="landscape" linked={false} /></a>
      <div className="race-projector-title">
        {running && <Icon className="race-controller-icon" name="game" />}
        <div><strong>Arcade Race</strong><span title={snapshot.title}>{snapshot.title}</span></div>
      </div>
      <div className="race-projector-actions">
        {canShare && <button className="ui-button race-share-button" type="button" onClick={() => { setCopyStatus(''); setShareOpen(true) }}>
          <Icon name="scan" /><span>PIN &amp; QR</span><strong>{snapshot.pin}</strong>
        </button>}
        <button className="ui-button race-fullscreen-button" type="button" aria-pressed={fullscreen.active} disabled={fullscreen.pending} onClick={() => void fullscreen.toggle()}>
          <Icon name={fullscreen.active && !running ? 'minimize' : 'fullscreen'} /><span>{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</span>
        </button>
      </div>
    </header>

    <main className="race-projector-main">
      <div className="race-stage-messages">
        {!connected && <p className="race-stale" role="status"><Icon name="alert" />Sambungan terputus. Peringkat terakhir tetap terlihat.</p>}
        {fullscreen.error && <p className="race-stale" role="status">{fullscreen.error}</p>}
        {message}
      </div>
      {waiting && <div className="race-lobby-stage">
        <section className="race-join-tile" aria-labelledby="race-lobby-title">
          <h1 id="race-lobby-title">Lobby Arcade Race</h1>
          <strong className="live-pin-display">{snapshot.pin}</strong>
          {qr && <img src={qr} width={300} height={300} alt="QR untuk bergabung Arcade Race" />}
          <p>{joiningNote}</p>
        </section>
        <section className="race-roster" aria-labelledby="race-roster-title">
          <h2 id="race-roster-title"><Icon name="users" />Peserta ({snapshot.participants.length}/{snapshot.capacity})</h2>
          {snapshot.participants.length ? <ul aria-label="Daftar peserta">{snapshot.participants.map(player => <li key={player.id}><Icon name="check" />{player.name}</li>)}</ul> : <p>Menunggu peserta bergabung…</p>}
        </section>
      </div>}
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
    </main>

    <footer className="race-projector-footer">
      {waiting && <>
        <button type="button" className="ui-button ui-button-primary" disabled={disabled || !snapshot.participants.length} onClick={onStart}><Icon name="rocket" />Mulai Arcade Race</button>
        <button type="button" className="ui-button" disabled={disabled} onClick={onCancel}>Batalkan room</button>
      </>}
      {running && <button type="button" className="ui-button race-end-button" disabled={disabled} onClick={onEnd}><RaceProjectorGlyph name="finish-flag" />Akhiri sesi</button>}
      {finished && <button type="button" className="ui-button ui-button-primary" onClick={() => setRecapOpen(true)}>Buka rekap kelas</button>}
      {(finished || closed) && <a className="ui-button" href="/?game=live-arena">Kembali ke Live Arena</a>}
    </footer>

    {shareOpen && canShare && <GameDialog title="PIN & QR Arcade Race" onClose={() => setShareOpen(false)}>
      <div className="race-share-dialog">
        <strong className="live-pin-display">{snapshot.pin}</strong>
        {qr && <img src={qr} width={300} height={300} alt="QR untuk bergabung Arcade Race" />}
        <p>{joiningNote}</p>
        {!waiting && <p>Peserta baru hanya dapat bergabung sebelum sesi dimulai.</p>}
        <label htmlFor="race-join-link">Tautan peserta</label>
        <div><input id="race-join-link" ref={linkInput} value={joinUrl} readOnly onFocus={event => event.currentTarget.select()} />
          <button type="button" className="ui-button" onClick={() => void copy()}><Icon name="share" />Salin tautan</button></div>
        {copyStatus && <p role="status">{copyStatus}</p>}
      </div>
    </GameDialog>}
    {recapOpen && finished && <GameDialog title="Rekap kelas" onClose={() => setRecapOpen(false)}>{recap}</GameDialog>}
  </GameViewport>
}
