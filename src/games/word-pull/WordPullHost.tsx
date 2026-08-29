import { useMockMatch } from './use-mock-match'
import { PROMPTS } from './mock-match'
import { WordPullPhaserArena } from './WordPullPhaserArena'
import { useAudioPreference } from './use-audio-preference'

export function WordPullHost() {
  const { state, dispatch } = useMockMatch(true)
  const prompt = PROMPTS[state.promptIndex]
  const phaseLabel = state.phase === 'active' ? 'LIVE' : state.phase.toUpperCase()
  const { muted, toggleMuted, playCue } = useAudioPreference()

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {})
    } else {
      void document.exitFullscreen().catch(() => {})
    }
  }

  function startMatch() {
    playCue('start')
    dispatch({ type: 'START' })
  }

  return (
    <main className={`game-shell host-view ${state.phase !== 'idle' ? 'arena-live' : ''}`}>
      <header className="topbar">
        <a className="wordmark" href="/">Uti<span>Play</span></a>
        <div className="view-switch">
          <a className="active" href="?view=host">Host Arena</a>
          <a href="?view=controller&amp;team=aurora">Controller</a>
        </div>
        <div className="topbar-actions">
          <button className="btn-chip" type="button" onClick={toggleFullscreen} aria-label="Layar penuh">
            ⛶ Layar penuh
          </button>
          <button className={`btn-chip ${!muted ? 'active' : ''}`} type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>
            {muted ? '🔇 Suara mati' : '🔊 Suara aktif'}
          </button>
          <span className="connection-chip"><i /> Mock lokal</span>
        </div>
      </header>
      {state.phase === 'idle' ? (
        <>
          <section className="arena-header">
            <div><p className="eyebrow">DUEL RASI · WORD PULL</p><h1>Host Arena</h1><p className="subcopy">Satu layar untuk memandu duel kosakata kelas.</p></div>
            <div className={`phase-badge phase-${state.phase}`} data-testid="match-phase">{phaseLabel}</div>
          </section>
          <section className="arena-card" data-testid="host-arena">
            <div className="prompt-panel"><div className="prompt-art" aria-label={`Gambar: ${prompt.clue}`}>{prompt.emoji}</div><div><p className="prompt-kicker">PICTURE TO ENGLISH WORD</p><h2>{prompt.clue}</h2><p className="prompt-note">Jawaban diketik melalui Team Controller.</p></div></div>
            <WordPullPhaserArena pullPosition={state.pullPosition} phase={state.phase} />
            <p className="arena-message" data-testid="match-message" aria-live="polite">{state.message}</p>
            <div className="online-actions"><button className="primary-button" onClick={startMatch}>Mulai pertandingan</button></div>
          </section>
        </>
      ) : (
        <section className="stage-arena-container" data-testid="host-arena">
          <div className="stage-hud-bar">
            <div className="hud-info">
              <span className="hud-tag">✦ DUEL RASI</span>
              <span className="hud-pill">Ronde {state.round}</span>
              <span className="hud-pill dim">{state.timeLeft}s tersisa</span>
            </div>
            <div className={`phase-badge phase-${state.phase}`} data-testid="match-phase">{phaseLabel}</div>
          </div>

          <div className="stage-clue-box">
            <div className="prompt-art" aria-label={`Gambar: ${prompt.clue}`}>{prompt.emoji}</div>
            <div className="clue-details">
              <p className="prompt-kicker">PICTURE TO ENGLISH WORD</p>
              <h2 className="clue-text">{prompt.clue}</h2>
              <p className="prompt-note">Jawaban diketik melalui Team Controller masing-masing.</p>
            </div>
          </div>

          <div className="stage-canvas-wrap">
            <WordPullPhaserArena pullPosition={state.pullPosition} phase={state.phase} />
          </div>

          <div className="stage-dock">
            <p className="arena-message" data-testid="match-message" aria-live="polite">
              {state.phase === 'countdown' ? <b className="countdown">{state.countdown}</b> : `✦ ${state.message}`}
            </p>
            <div className="online-actions">
              {state.phase === 'victory' ? (
                <button className="primary-button" onClick={startMatch}>✦ Main Lagi</button>
              ) : (
                <button className="secondary-button" onClick={() => dispatch({ type: 'RESET' })}>Reset Mock</button>
              )}
            </div>
          </div>
        </section>
      )}
      <p className="helper">Buka dua tab controller untuk simulasi kelas: <a href="?view=controller&amp;team=aurora">Aurora</a> dan <a href="?view=controller&amp;team=solar">Solar</a>.</p>
    </main>
  )
}
