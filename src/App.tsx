import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { getGame } from './games/registry'
import { GameVisibilityProvider } from './games/GameVisibilityProvider'
import { GameAccessGate } from './games/GameAccessGate'
import type { ManagedGame } from './games/game-visibility'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { AuthCallback } from './auth/AuthCallback'
import { UtiClassLaunch } from './auth/UtiClassLaunch'
import { StudioGate } from './auth/StudioGate'
import { LandingPage } from './landing/LandingPage'
import { PageLoading } from './landing/PageLoading'
import { LoginPage } from './auth/LoginPage'
import './styles/app.css'
import './styles/runtime-viewport.css'

const PickASideHost = lazy(() => import('./games/pick-a-side/PickASideHost').then((module) => ({ default: module.PickASideHost })))
const WordSearchGame = lazy(() => import('./games/word-search/WordSearchGame').then((module) => ({ default: module.WordSearchGame })))
const ArcadeGame = lazy(() => import('./games/arcade/ArcadeGame').then((module) => ({ default: module.ArcadeGame })))
const LanguageLabPage = lazy(() => import('./games/language-lab/LanguageLabPage').then((module) => ({ default: module.LanguageLabPage })))
const LiveArenaPage = lazy(() => import('./games/live-arena/LiveArenaPage').then((module) => ({ default: module.LiveArenaPage })))
const TournamentPage = lazy(() => import('./games/live-arena/TournamentPage').then((module) => ({ default: module.TournamentPage })))
const QuizBoardPage = lazy(() => import('./games/papan-kuis/QuizBoardPage').then((module) => ({ default: module.QuizBoardPage })))
const ClassroomActionLobby = lazy(() => import('./games/classroom-action/ClassroomActionLobby').then((module) => ({ default: module.ClassroomActionLobby })))
const JoinPage = lazy(() => import('./landing/JoinPage').then((module) => ({ default: module.JoinPage })))

function gamePage(game: ManagedGame, page: ReactNode) {
  return <GameAccessGate game={game}><Suspense fallback={<PageLoading />}>{page}</Suspense></GameAccessGate>
}

function App() {
  if (new URLSearchParams(window.location.search).has('handoff')) return <UtiClassLaunch />

  return <GameVisibilityProvider><AppRoute /></GameVisibilityProvider>
}

function AppRoute() {
  const [location, setLocation] = useState(() => window.location.href)
  const url = new URL(location)
  const params = url.searchParams
  useEffect(() => {
    const sync = () => setLocation(window.location.href)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  const replaceLocation = useCallback((destination: string) => {
    window.history.replaceState(window.history.state ?? {}, '', destination)
    setLocation(window.location.href)
  }, [])
  const navigate = useCallback((destination: string) => {
    window.history.pushState({}, '', destination)
    setLocation(window.location.href)
  }, [])
  const view = params.get('view')
  const rawTeam = params.get('team')
  const explicitTeam = rawTeam === 'solar' || rawTeam === 'aurora' ? rawTeam : undefined
  const online = params.get('online') === '1'
  const matchId = params.get('match') || undefined
  const gameSlug = params.get('game')
  const isWordPull = !gameSlug || gameSlug === 'duel-rasi-word-pull'

  if (params.has('handoff')) return <UtiClassLaunch />

  if (url.pathname === '/auth/callback') {
    return <AuthCallback onAuthenticated={replaceLocation} />
  }

  if (view === 'studio') {
    return <StudioGate />
  }

  if (view === 'monitor') {
    return <StudioGate monitor />
  }

  if (view === 'login' || /^\/siswa\/?$/.test(url.pathname)) {
    return <LoginPage schoolEntry={/^\/siswa\/?$/.test(url.pathname)} />
  }

  if (!params.get('room') && !params.has('host') && view !== 'host' && (
    /^\/join\/?$/.test(url.pathname) || view === 'join' || gameSlug === 'live-tournament' || /^[BLT]\d{6}$/i.test(params.get('pin') ?? '')
  )) {
    const join = <JoinPage onNavigate={navigate} />
    return gameSlug === 'live-tournament' ? gamePage('live-tournament', join) : <Suspense fallback={<PageLoading />}>{join}</Suspense>
  }

  if (gameSlug === 'live-tournament') {
    return gamePage('live-tournament', <TournamentPage onNavigate={navigate} />)
  }

  if (gameSlug === 'classroom-action' || (!gameSlug && !view && url.hash === '#classroom-action')) {
    return gamePage('classroom-action', <ClassroomActionLobby />)
  }

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return gamePage('pick-a-side-camera-quiz', <PickASideHost />)
  }

  if (gameSlug === 'cari-kata') {
    return gamePage('cari-kata', <WordSearchGame />)
  }

  if (gameSlug === 'mystery-board' || gameSlug === 'papan-kuis-kejutan') {
    return gamePage('mystery-board', <QuizBoardPage />)
  }

  if (gameSlug === 'live-arena' || gameSlug === 'battle' || view === 'join') {
    return gamePage(gameSlug === 'battle' ? 'battle' : 'live-arena', <LiveArenaPage onNavigate={navigate} />)
  }

  if (gameSlug === 'arcade' || /^\/a\/[a-z0-9]+\/?$/i.test(url.pathname)) {
    return gamePage('arcade', <ArcadeGame />)
  }

  if (gameSlug === 'language-lab') {
    return gamePage('language-lab', <LanguageLabPage />)
  }

  if (isWordPull && online && view === 'host') return gamePage('duel-rasi-word-pull', <WordPullOnlineHost matchId={matchId} />)
  if (isWordPull && online && view === 'controller' && matchId) return gamePage('duel-rasi-word-pull', <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />)
  if (isWordPull && view === 'host') return gamePage('duel-rasi-word-pull', <WordPullHost />)
  if (isWordPull && view === 'controller') return gamePage('duel-rasi-word-pull', <WordPullController team={explicitTeam ?? 'aurora'} />)

  const unknownGame = gameSlug && !getGame(gameSlug) ? gameSlug : null

  return <LandingPage unknownGame={unknownGame} />
}

export default App
