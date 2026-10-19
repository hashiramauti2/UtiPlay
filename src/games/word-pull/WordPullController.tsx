import { useVisualViewport } from '../shared/use-visual-viewport'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { FormEvent, useState } from 'react'
import { INITIAL_MATCH_STATE, normalizeAnswer, PROMPTS, type TeamId } from './mock-match'
import { useMockMatch } from './use-mock-match'
import { TEAM_MASCOTS } from './mascots'
import { useAudioPreference } from './use-audio-preference'

const teamNames: Record<TeamId, string> = { aurora: 'Aurora', solar: 'Solar' }

export function WordPullController({ team }: { team: TeamId }) {
  const viewport = useVisualViewport<HTMLElement>()
  const { state, dispatch } = useMockMatch(false)
  const [answer, setAnswer] = useState('')
  const { muted, toggleMuted, playCue } = useAudioPreference()
  const prompt = PROMPTS[state.promptIndex]
  const cooldowns = state.cooldowns ?? INITIAL_MATCH_STATE.cooldowns
  const canAttempt = (state.phase === 'active' || state.phase === 'wrong') && !cooldowns[team]
  const canSubmit = canAttempt && answer.trim().length > 0
  const statusLabel = cooldowns[team] ? 'Cooldown 2 detik' : state.phase === 'active' || state.phase === 'wrong' ? 'Giliran menjawab' : state.phase === 'countdown' ? `Mulai dalam ${state.countdown}` : state.phase === 'victory' ? `${teamNames[state.winner ?? team]} menang` : state.phase.toUpperCase()
  const controllerMessage = state.phase === 'wrong' ? cooldowns[team] ? 'Jawaban belum tepat. Tunggu cooldown, lalu coba lagi pada gambar yang sama.' : 'Tim lawan sedang cooldown—tim kamu masih dapat menjawab.' : state.message

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    playCue(normalizeAnswer(answer) === normalizeAnswer(prompt.answer) ? 'pull' : 'wrong')
    dispatch({ type: 'SUBMIT', team, answer })
    setAnswer('')
  }

  return (
    <main ref={viewport} className={`game-shell controller-view team-${team}`}>
      <header className="topbar">
        <div className="runtime-brand-lockup">
          <Brand variant="mark" className="wordmark" />
          <span>Duel Rasi</span>
        </div>
        <div className="view-switch">
          <a href="?view=host">Host</a>
          <a className="active" href={`?view=controller&team=${team}`}>Controller</a>
        </div>
        <div className="topbar-actions">
          <button className={`btn-chip ${!muted ? 'active' : ''}`} type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Aktifkan suara' : 'Matikan suara'}>
            <Icon name={muted ? 'volumeOff' : 'volume'} /> <span className="chip-label">{muted ? 'Suara mati' : 'Suara aktif'}</span>
          </button>
          <span className="connection-chip is-practice"><i /> Mode latihan</span>
        </div>
      </header>
      <section className="controller-card">
        <div className="controller-heading"><img src={TEAM_MASCOTS[team].src} alt={`${TEAM_MASCOTS[team].name}, ${TEAM_MASCOTS[team].role}`} /><div><p className="eyebrow">TEAM CONTROLLER</p><h1>Tim {teamNames[team]}</h1><p className="subcopy">Masukkan kata bahasa Inggris yang sesuai dengan gambar di arena.</p></div></div>
        <div className="controller-status"><span className={`team-orb ${team}`} /> <strong>{statusLabel}</strong><span>{state.timeLeft}s</span></div>
        <div className="controller-prompt"><span className="controller-emoji">{prompt.emoji}</span><p>{prompt.clue}</p></div>
        <form onSubmit={submit} className="answer-form"><label htmlFor="answer">Jawabanmu</label><div className="answer-row"><input id="answer" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Ketik kata Inggris…" autoComplete="off" disabled={!canAttempt} /><button className="primary-button" type="submit" disabled={!canSubmit}>Tarik Word Star</button></div></form>
        <p className="controller-message" data-testid="controller-message" aria-live="polite"><Icon name={state.phase === 'wrong' ? 'close' : state.phase === 'correct' ? 'check' : 'spark'} /> {controllerMessage}</p>
        <p className="controller-hint">Jawaban tercepat yang benar menggerakkan bintang satu langkah. Hasil latihan offline tidak tersimpan di UtiClass.</p>
      </section>
    </main>
  )
}
