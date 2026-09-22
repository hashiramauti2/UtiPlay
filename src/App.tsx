import { lazy, Suspense } from 'react'
import { gameRegistry, getGame } from './games/registry'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { UtiClassSessionStatus } from './auth/UtiClassSessionStatus'
import './styles/app.css'

const PickASideHost = lazy(() => import('./games/pick-a-side/PickASideHost').then((module) => ({ default: module.PickASideHost })))

function App() {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view')
  const rawTeam = params.get('team')
  const explicitTeam = rawTeam === 'solar' || rawTeam === 'aurora' ? rawTeam : undefined
  const online = params.get('online') === '1'
  const matchId = params.get('match') || undefined
  const gameSlug = params.get('game')
  const isWordPull = !gameSlug || gameSlug === 'duel-rasi-word-pull'

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return <Suspense fallback={<main className="shell"><p role="status">Menyiapkan Pick A Side…</p></main>}><PickASideHost /></Suspense>
  }

  if (isWordPull && online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (isWordPull && online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (isWordPull && view === 'host') return <WordPullHost />
  if (isWordPull && view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const unknownGame = gameSlug && !getGame(gameSlug)

  return (
    <main className="shell">
      <section className="hero" aria-labelledby="app-title">
        <p className="eyebrow">UTIPLAY · GAME HUB</p>
        <h1 id="app-title">Belajar terasa seperti bermain.</h1>
        <p className="lede">Pilih permainan kelas, gunakan identitas UtiClass yang sama, lalu mulai dalam beberapa langkah.</p>
        <div className="status" role="status">
          <span className="status-dot" aria-hidden="true" />
          {unknownGame ? `Game “${gameSlug}” tidak ditemukan · pilih dari daftar` : 'Duel Rasi dan Pick A Side tersedia'}
        </div>
        <UtiClassSessionStatus />
      </section>

      <section className="card" aria-labelledby="registry-title">
        <p className="eyebrow">GAME REGISTRY</p>
        <h2 id="registry-title">Pilih game</h2>
        {gameRegistry.map((game) => (
          <article key={game.slug} style={{ paddingBlock: '1rem', borderTop: '1px solid rgba(255,255,255,.12)' }}>
            <h3>{game.displayName}</h3>
            <p>{game.description}</p>
            <dl className="metadata">
              <div><dt>Protocol</dt><dd>{game.protocolVersion}</dd></div>
              <div><dt>Capability</dt><dd>{game.capabilities.join(' · ')}</dd></div>
            </dl>
            <div className="launch-actions">
              <a className="primary-button" href={game.slug === 'duel-rasi-word-pull' ? '?view=host' : `?game=${game.slug}&view=host`}>Buka Host</a>
              {game.capabilities.includes('controller') && <a className="secondary-button" href="?view=controller&amp;team=aurora">Buka Controller</a>}
            </div>
          </article>
        ))}
      </section>
    </main>
  )
}

export default App
