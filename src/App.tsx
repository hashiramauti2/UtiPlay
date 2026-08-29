import { gameRegistry } from './games/registry'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { UtiClassSessionStatus } from './auth/UtiClassSessionStatus'
import './styles/app.css'

function App() {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view')
  const rawTeam = params.get('team')
  const explicitTeam = rawTeam === 'solar' || rawTeam === 'aurora' ? rawTeam : undefined
  const online = params.get('online') === '1'
  const matchId = params.get('match') || undefined

  if (online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (view === 'host') return <WordPullHost />
  if (view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const game = gameRegistry[0]

  return (
    <main className="shell">
      <section className="hero" aria-labelledby="app-title">
        <p className="eyebrow">UTIPLAY · FASE 5</p>
        <h1 id="app-title">Duel Rasi: Word Pull</h1>
        <p className="lede">Fondasi game hub UtiClass untuk pertandingan kosakata dua tim.</p>
        <div className="status" role="status">
          <span className="status-dot" aria-hidden="true" />
          Cosmic Guardians siap · integrasi UtiClass berjalan
        </div>
        <UtiClassSessionStatus />
        <div className="launch-actions"><a className="primary-button" href="?view=host">Buka Host Arena</a><a className="secondary-button" href="?view=controller&amp;team=aurora">Buka Controller</a></div>
      </section>

      <section className="card" aria-labelledby="registry-title">
        <div>
          <p className="eyebrow">GAME REGISTRY</p>
          <h2 id="registry-title">{game.displayName}</h2>
          <p>{game.description}</p>
        </div>
        <dl className="metadata">
          <div><dt>Slug</dt><dd>{game.slug}</dd></div>
          <div><dt>Protocol</dt><dd>{game.protocolVersion}</dd></div>
          <div><dt>Capability</dt><dd>{game.capabilities.join(' · ')}</dd></div>
        </dl>
      </section>
    </main>
  )
}

export default App
