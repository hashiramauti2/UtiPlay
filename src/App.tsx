import { lazy, Suspense } from 'react'
import { getGame } from './games/registry'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { AuthCallback } from './auth/AuthCallback'
import { UtiClassLaunch } from './auth/UtiClassLaunch'
import { StudioGate } from './auth/StudioGate'
import { LandingPage } from './landing/LandingPage'
import { ArcadeLoading } from './ui/ArcadeLoading'
import './styles/app.css'

const PickASideHost = lazy(() => import('./games/pick-a-side/PickASideHost').then((module) => ({ default: module.PickASideHost })))
const WordSearchGame = lazy(() => import('./games/word-search/WordSearchGame').then((module) => ({ default: module.WordSearchGame })))
const LoginPage = lazy(() => import('./auth/LoginPage').then((module) => ({ default: module.LoginPage })))

function App() {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view')
  const rawTeam = params.get('team')
  const explicitTeam = rawTeam === 'solar' || rawTeam === 'aurora' ? rawTeam : undefined
  const online = params.get('online') === '1'
  const matchId = params.get('match') || undefined
  const gameSlug = params.get('game')
  const isWordPull = !gameSlug || gameSlug === 'duel-rasi-word-pull'

  if (params.has('handoff')) return <UtiClassLaunch />

  if (window.location.pathname === '/auth/callback') {
    return <Suspense fallback={<ArcadeLoading message="Menyelesaikan masuk…" />}><AuthCallback /></Suspense>
  }

  if (view === 'studio') {
    return <StudioGate />
  }

  if (view === 'login') {
    return <Suspense fallback={<ArcadeLoading message="Membuka halaman masuk…" />}><LoginPage /></Suspense>
  }

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return <Suspense fallback={<ArcadeLoading message="Menyiapkan Pick A Side…" />}><PickASideHost /></Suspense>
  }

  if (gameSlug === 'cari-kata') {
    return <Suspense fallback={<ArcadeLoading message="Menyiapkan Cari Kata…" />}><WordSearchGame /></Suspense>
  }

  if (isWordPull && online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (isWordPull && online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (isWordPull && view === 'host') return <WordPullHost />
  if (isWordPull && view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const unknownGame = gameSlug && !getGame(gameSlug) ? gameSlug : null

  return <LandingPage unknownGame={unknownGame} />
}

export default App
