import { useCallback, useState, type ReactNode } from 'react'
import { LandingPage } from '../landing/LandingPage'
import { ArcadeLoading } from './ArcadeLoading'
import { PageLoadingContext } from './PageLoadingContext'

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
    {active && <div className="arcade-loading-page" inert aria-hidden="true">
      <LandingPage unknownGame={null} />
    </div>}
    <ArcadeLoading active={active} message="Menyiapkan UtiPlay…" />
  </PageLoadingContext.Provider>
}
