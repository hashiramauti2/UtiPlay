import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { playApi } from '../services/play-api'
import { GameVisibilityContext, type GameCatalog, type GameStatus, type ManagedGame } from './game-visibility'

export function GameVisibilityProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<GameCatalog>()
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const version = useRef(0)
  const pendingSave = useRef(false)

  const refresh = useCallback(() => {
    if (pendingSave.current) return
    const request = ++version.current
    setFailed(false)
    void playApi.gameVisibility().then(result => {
      if (request !== version.current) return
      setCatalog(result)
    }).catch(() => {
      if (request !== version.current) return
      setFailed(true)
    })
  }, [])

  useEffect(() => {
    refresh()
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 30_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      window.clearInterval(poll)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [refresh])

  async function update(game: ManagedGame, status: GameStatus) {
    pendingSave.current = true
    const request = ++version.current
    setSaving(true)
    try {
      const result = await playApi.updateGameVisibility(game, status)
      if (request === version.current) {
        setCatalog(result)
        setFailed(false)
      }
    } finally {
      pendingSave.current = false
      setSaving(false)
    }
  }

  return <GameVisibilityContext.Provider value={{ catalog, failed, saving, refresh, update }}>{children}</GameVisibilityContext.Provider>
}
