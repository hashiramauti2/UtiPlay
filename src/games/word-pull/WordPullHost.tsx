import { useMockMatch } from './use-mock-match'
import { PROMPTS, TARGET_PULLS } from './mock-match'
import { WordPullPhaserArena } from './WordPullPhaserArena'
import { TEAM_MASCOTS } from './mascots'
import { useAudioPreference } from './use-audio-preference'

export function WordPullHost() {
  const { state, dispatch } = useMockMatch(true)
  const prompt = PROMPTS[state.promptIndex]
  const phaseLabel = state.phase === 'active' ? 'LIVE' : state.phase.toUpperCase()
  const { muted, toggleMuted, playCue } = useAudioPreference()

  function startMatch() {
    playCue('start')
    dispatch({ type: 'START' })
  }

  return (
    <main className="game-shell host-view">
      <header className="topbar">
        <a className="wordmark" href="/">Uti<span>Play</span></a>
        <div className="view-switch"><a className="active" href="?view=host">Host Arena</a><a href="?view=controller&amp;team=aurora">Controller</a></div>
        <div className="topbar-actions"><button className="audio-toggle" type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>{muted ? 'Suara mati' : 'Suara aktif'}</button><span className="connection"><i /> Mock lokal</span></div>
      </header>
      <section className="arena-header">
        <div><p className="eyebrow">DUEL RASI · WORD PULL</p><h1>Host Arena</h1><p className="subcopy">Satu layar untuk memandu duel kosakata kelas.</p></div>
        <div className={`phase-badge phase-${state.phase}`} data-testid="match-phase">{phaseLabel}</div>
      </section>
      <section className="arena-card" data-testid="host-arena">
        <div className="round-meta"><span>Ronde {state.round}</span><span>{state.timeLeft}s tersisa</span></div>
        <div className="prompt-panel"><div className="prompt-art" aria-label={`Gambar: ${prompt.clue}`}>{prompt.emoji}</div><div><p className="prompt-kicker">PICTURE TO ENGLISH WORD</p><h2>{prompt.clue}</h2><p className="prompt-note">Jawaban diketik melalui Team Controller.</p></div></div>
        <WordPullPhaserArena pullPosition={state.pullPosition} phase={state.phase} />
        <div className="pull-track" aria-label={`Word Star posisi ${state.pullPosition}; target ${TARGET_PULLS} ke tiap sisi`}>
          <div className="team-label aurora-label"><strong>AURORA</strong><span>✦</span></div>
          <div className="track-line">{Array.from({ length: TARGET_PULLS * 2 + 1 }, (_, index) => { const position = index - TARGET_PULLS; return <span key={position} className={position === state.pullPosition ? 'node reached' : 'node'} /> })}<span className="star" style={{ left: `${((state.pullPosition + TARGET_PULLS) / (TARGET_PULLS * 2)) * 100}%` }}>✦</span></div>
          <div className="team-label solar-label"><strong>SOLAR</strong><span>✦</span></div>
        </div>
        <div className="mascots"><div className="mascot aurora"><img src={TEAM_MASCOTS.aurora.src} alt="Aurora, rubah penjaga nebula" /><strong>Aurora</strong><small>Controller 1</small></div><p className="arena-message" data-testid="match-message" aria-live="polite">{state.phase === 'countdown' ? <b className="countdown">{state.countdown}</b> : state.message}</p><div className="mascot solar"><img src={TEAM_MASCOTS.solar.src} alt="Solar, singa penjaga matahari" /><strong>Solar</strong><small>Controller 2</small></div></div>
        {state.phase === 'idle' || state.phase === 'victory' ? <button className="primary-button" onClick={startMatch}>{state.phase === 'victory' ? 'Main lagi' : 'Mulai pertandingan'}</button> : <button className="secondary-button" onClick={() => dispatch({ type: 'RESET' })}>Reset mock match</button>}
      </section>
      <p className="helper">Buka dua tab controller untuk simulasi kelas: <a href="?view=controller&amp;team=aurora">Aurora</a> dan <a href="?view=controller&amp;team=solar">Solar</a>.</p>
    </main>
  )
}
