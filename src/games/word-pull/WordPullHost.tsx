import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { useEffect } from 'react'
import { useMockMatch } from './use-mock-match'
import { PROMPTS } from './mock-match'
import { WordPullPhaserArena } from './WordPullPhaserArena'
import { useAudioPreference } from './use-audio-preference'

export function WordPullHost() {
  const { state, dispatch } = useMockMatch(true)
  const prompt = PROMPTS[state.promptIndex]
  const phaseLabel = state.phase === 'active' ? 'LIVE' : state.phase.toUpperCase()
  const { muted, toggleMuted, playCue } = useAudioPreference()

  const fullscreen = useGameFullscreen()
  function toggleFullscreen() { void fullscreen.toggle() }

  useEffect(() => {
    const onPopState = () => {
      if (!window.history.state?.wordPullHostActive) dispatch({ type: 'RESET' })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [dispatch])

  function startMatch() {
    playCue('start')
    if (!window.history.state?.wordPullHostActive) {
      window.history.pushState({ ...(window.history.state ?? {}), wordPullHostActive: true }, '', window.location.href)
    }
    dispatch({ type: 'START' })
  }

  return (
    <main className="game-shell host-view arena-live">
      {fullscreen.error && <p className="runtime-fullscreen-error" role="status">{fullscreen.error}</p>}
      <header className="topbar">
        <div className="runtime-brand-lockup">
          <Brand variant="mark" className="wordmark" />
          <span>Duel Rasi · Host</span>
        </div>
        <div className="view-switch">
          <a className="active" href="?view=host">Mode latihan</a>
          <a href="?view=host&amp;online=1">Sesi kelas</a>
        </div>
        <div className="topbar-actions">
          <button className="btn-chip" type="button" onClick={toggleFullscreen} aria-label="Layar penuh" aria-pressed={fullscreen.active}>
            <Icon name="fullscreen" /> <span className="chip-label">Layar penuh</span>
          </button>
          <button className={`btn-chip ${!muted ? 'active' : ''}`} type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>
            <Icon name={muted ? 'volumeOff' : 'volume'} /> <span className="chip-label">{muted ? 'Suara mati' : 'Suara aktif'}</span>
          </button>
          <span className="connection-chip is-practice"><i /> Mode latihan</span>
        </div>
      </header>

      <section className="stage-arena-container" data-testid="host-arena">
        {/* Top HUD Bar */}
        <div className="stage-hud-bar">
          <div className="hud-info">
            <span className="hud-tag">✦ DUEL RASI</span>
            <span className="hud-pill">Ronde {state.round}</span>
            <span className="hud-pill dim">{state.phase === 'idle' ? 'Standby' : `${state.timeLeft}s tersisa`}</span>
          </div>
          <div className={`phase-badge phase-${state.phase}`} data-testid="match-phase">{phaseLabel}</div>
        </div>

        {/* Spotlight Clue Box */}
        <div className="stage-clue-box">
          <div className="prompt-art" aria-label={`Gambar: ${prompt.clue}`}>{prompt.emoji}</div>
          <div className="clue-details">
            <p className="prompt-kicker">PICTURE TO ENGLISH WORD</p>
            <h2 className="clue-text">{prompt.clue}</h2>
            <p className="prompt-note">Jawaban diketik melalui Team Controller masing-masing.</p>
          </div>
        </div>

        {/* Phaser 2D Arena Canvas */}
        <div className="stage-canvas-wrap">
          <WordPullPhaserArena pullPosition={state.pullPosition} phase={state.phase} />
        </div>

        {/* Bottom Control Dock & Status */}
        <div className="stage-dock">
          <p className="arena-message" data-testid="match-message" aria-live="polite">
            {state.phase === 'countdown' ? <b className="countdown">{state.countdown}</b> : `✦ ${state.message}`}
          </p>
          <div className="online-actions">
            {state.phase === 'idle' && (
              <button className="primary-button" onClick={startMatch}>Mulai Latihan ✦</button>
            )}
            {state.phase === 'active' && (
              <button className="secondary-button" onClick={() => dispatch({ type: 'RESET' })}>Ulangi Latihan</button>
            )}
            {state.phase === 'victory' && (
              <button className="primary-button" onClick={startMatch}>✦ Main Lagi</button>
            )}
          </div>
        </div>
      </section>

      <p className="helper">Mode latihan berjalan di perangkat ini dan tidak membuat laporan UtiClass. Buka controller <a href="?view=controller&amp;team=aurora">Aurora</a> dan <a href="?view=controller&amp;team=solar">Solar</a>.</p>
    </main>
  )
}
