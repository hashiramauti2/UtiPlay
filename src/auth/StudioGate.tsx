import { lazy, Suspense, useEffect, useState } from 'react'
import { playApi, type PlaySession } from '../services/play-api'
import { LandingPage } from '../landing/LandingPage'
import { PageLoading } from '../landing/PageLoading'
import { useUi } from '../ui/UiContext'
import { StudioAccessDialog } from './StudioAccessDialog'
import { canOpenStudio } from './studio-access'

const StudioPage = lazy(() => import('../studio/StudioPage').then((module) => ({ default: module.StudioPage })))
const LiveMonitorPage = lazy(() => import('../studio/LiveMonitorPage').then((module) => ({ default: module.LiveMonitorPage })))
type State = { status: 'loading' | 'guest' | 'unavailable' } | { status: 'ready'; session: PlaySession }

export function StudioGate({ monitor = false }: { monitor?: boolean }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const { leavePage } = useUi()
  useEffect(() => {
    let active = true
    void playApi.session().then((session) => {
      if (!active) return
      if (session && !canOpenStudio(session)) { leavePage('/', true); return }
      setState(session ? { status: 'ready', session } : { status: 'guest' })
    }).catch(() => { if (active) setState({ status: 'unavailable' }) })
    return () => { active = false }
  }, [leavePage])

  if (state.status === 'loading') return <PageLoading />
  if (state.status === 'ready') return <Suspense fallback={<PageLoading />}>{monitor
    ? <LiveMonitorPage session={state.session} />
    : <StudioPage session={state.session} />}</Suspense>
  return <>
    <LandingPage unknownGame={null} />
    <StudioAccessDialog destination={`${window.location.pathname}${window.location.search}`} unavailable={state.status === 'unavailable'} onClose={() => leavePage('/', true)} />
  </>
}
