import { useCallback, useEffect, useRef, useState } from 'react'
import { liveApi, type LiveSnapshot } from '../../services/live-api'
import { PlayApiError } from '../../services/play-api'

export function useLiveRoom(id: string) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const current = useRef<LiveSnapshot | null>(null)
  const offset = useRef(0)
  const refreshRef = useRef<() => Promise<void>>(async () => {})
  const accept = useCallback((value: LiveSnapshot) => {
    if (value.id !== id || (current.current && value.sequence < current.current.sequence)) return
    current.current = value; offset.current = Date.now() - value.server_now
    setSnapshot(value); setConnected(true); setError('')
  }, [id])
  useEffect(() => {
    let alive = true, running = false, failures = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = async () => {
      if (!alive || running) return
      running = true
      clearTimeout(timer)
      let retry = true
      try {
        const value = await liveApi.snapshot(id, current.current?.sequence)
        if (!alive) return
        if (value) accept(value)
        else { setConnected(true); setError('') }
        failures = 0
      } catch (problem) {
        if (!alive) return
        failures++
        setConnected(false); setError(problem instanceof Error ? problem.message : 'Sesi belum dapat dihubungkan.')
        if (problem instanceof PlayApiError && [401, 403, 404].includes(problem.status)) retry = false
      } finally {
        running = false
        const status = current.current?.status
        if (alive && retry && !['finished', 'expired', 'cancelled'].includes(status ?? '')) {
          const interval = failures ? Math.min(10000, 1000 * 2 ** (failures - 1)) : document.hidden ? 5000 : status === 'lobby' ? 2000 : 1000
          timer = setTimeout(() => { void refresh() }, interval)
        }
      }
    }
    refreshRef.current = refresh
    const visible = () => { if (!document.hidden) void refresh() }
    const online = () => { void refresh() }
    const offline = () => { setConnected(false); setError('Koneksi terputus. Progres terakhir tetap tersimpan di server.') }
    void refresh()
    window.addEventListener('online', online); window.addEventListener('offline', offline); document.addEventListener('visibilitychange', visible)
    return () => { alive = false; clearTimeout(timer); window.removeEventListener('online', online); window.removeEventListener('offline', offline); document.removeEventListener('visibilitychange', visible) }
  }, [id, accept])
  const refresh = useCallback(() => refreshRef.current(), [])
  const serverNow = useCallback((clientNow = Date.now()) => clientNow - offset.current, [])
  return { snapshot, error, connected, accept, refresh, serverNow }
}
