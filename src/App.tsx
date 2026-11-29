import { lazy, Suspense, useCallback, useState } from 'react'
import { getGame } from './games/registry'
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

function App() {
  const [location, setLocation] = useState(() => window.location.href)
  const url = new URL(location)
  const params = url.searchParams
  const finishSignIn = useCallback((destination: string) => {
    window.history.replaceState({}, '', destination)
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
    return <AuthCallback onAuthenticated={finishSignIn} />
  }

  if (view === 'studio') {
    return <StudioGate />
  }

  if (view === 'login') {
    return <LoginPage />
  }

  if (!params.get('room') && !params.has('host') && view !== 'host' && (
    /^\/join\/?$/.test(url.pathname) || view === 'join' || gameSlug === 'live-tournament' || /^[BLT]\d{6}$/i.test(params.get('pin') ?? '')
  )) {
    return <Suspense fallback={<PageLoading />}><JoinPage onNavigate={finishSignIn} /></Suspense>
  }

  if (gameSlug === 'live-tournament') {
    return <Suspense fallback={<PageLoading />}><TournamentPage /></Suspense>
  }

  if (gameSlug === 'classroom-action' || (!gameSlug && !view && url.hash === '#classroom-action')) {
    return <Suspense fallback={<PageLoading />}><ClassroomActionLobby /></Suspense>
  }

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return <Suspense fallback={<PageLoading />}><PickASideHost /></Suspense>
  }

  if (gameSlug === 'cari-kata') {
    return <Suspense fallback={<PageLoading />}><WordSearchGame /></Suspense>
  }

  if (gameSlug === 'mystery-board' || gameSlug === 'papan-kuis-kejutan') {
    return <Suspense fallback={<PageLoading />}><QuizBoardPage /></Suspense>
  }

  if (gameSlug === 'live-arena' || gameSlug === 'battle' || view === 'join') {
    return <Suspense fallback={<PageLoading />}><LiveArenaPage /></Suspense>
  }

  if (gameSlug === 'arcade') {
    return <Suspense fallback={<PageLoading />}><ArcadeGame /></Suspense>
  }

  if (gameSlug === 'language-lab') {
    return <Suspense fallback={<PageLoading />}><LanguageLabPage /></Suspense>
  }

  if (isWordPull && online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (isWordPull && online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (isWordPull && view === 'host') return <WordPullHost />
  if (isWordPull && view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const unknownGame = gameSlug && !getGame(gameSlug) ? gameSlug : null

  return <LandingPage unknownGame={unknownGame} />
}

export default App
