import { lazy, Suspense, useEffect, useState } from 'react'
import { playApi, type PlaySession } from '../services/play-api'
import { LandingPage } from '../landing/LandingPage'
import { ArcadeLoading } from '../ui/ArcadeLoading'
import { useUi } from '../ui/UiContext'
import { StudioAccessDialog } from './StudioAccessDialog'
import { canAccessStudio } from './studio-access'

const StudioPage = lazy(() => import('../studio/StudioPage').then((module) => ({ default: module.StudioPage })))
type State = { status: 'loading' | 'guest' | 'unavailable' } | { status: 'ready'; session: PlaySession }

export function StudioGate() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const { leavePage } = useUi()
  useEffect(() => {
    let active = true
    void playApi.session().then((session) => {
      if (!active) return
      if (session && !canAccessStudio(session)) { leavePage('/', true); return }
      setState(session ? { status: 'ready', session } : { status: 'guest' })
    }).catch(() => { if (active) setState({ status: 'unavailable' }) })
    return () => { active = false }
  }, [leavePage])

  if (state.status === 'loading') return <ArcadeLoading message="Memeriksa akun untuk membuka Studio…" />
  if (state.status === 'ready') return <Suspense fallback={<ArcadeLoading message="Membuka UtiPlay Studio…" />}><StudioPage session={state.session} /></Suspense>
  return <>
    <LandingPage unknownGame={null} />
    <StudioAccessDialog destination={`${window.location.pathname}${window.location.search}`} unavailable={state.status === 'unavailable'} onClose={() => leavePage('/', true)} />
  </>
}
