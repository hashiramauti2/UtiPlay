import { useEffect, useState } from 'react'
import { playApi } from '../services/play-api'
import { liveApi, type MyRace } from '../services/live-api'

export function useRaceResume(enabled: boolean) {
  const [race, setRace] = useState<MyRace | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    let loading = false

    const refresh = async () => {
      if (loading) return
      loading = true
      try {
        const session = await playApi.session()
        const current = alive && session?.status === 'active' ? await liveApi.myRace() : null
        if (alive) setRace(current)
      } catch {
        if (alive) setRace(null)
      } finally {
        loading = false
      }
    }

    void refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      alive = false
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [enabled])

  return enabled ? race : null
}
