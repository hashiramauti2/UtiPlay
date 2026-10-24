import { useCallback, useState, type ReactNode } from 'react'
import { LandingPage } from '../landing/LandingPage'
import { SessionChecksContext } from '../auth/SessionChecksContext'
import { ArcadeLoading } from './ArcadeLoading'
import { PageLoadingContext } from './PageLoadingContext'
import { PageMotion } from './PageMotion'

export function PageLoadingProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Set<string>>(() => new Set())
  const setLoading = useCallback((id: string, loading: boolean) => {
    setPending((current) => {
      if (current.has(id) === loading) return current
      const next = new Set(current)
      if (loading) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const active = pending.size > 0

  return <PageLoadingContext.Provider value={setLoading}>
    {children}
    <PageMotion paused={active} />
    {active && <div className="arcade-loading-page" inert aria-hidden="true">
      {/* The visual backdrop must not create a guest session alongside OAuth redirects. */}
      <SessionChecksContext.Provider value={false}>
        <LandingPage unknownGame={null} />
      </SessionChecksContext.Provider>
    </div>}
    <ArcadeLoading active={active} message="Menyiapkan UtiPlay…" />
  </PageLoadingContext.Provider>
}
