import { useCallback, useEffect, useRef, useState } from 'react'
import { liveApi, type LiveSnapshot } from '../../services/live-api'
import { PlayApiError } from '../../services/play-api'
import { connectLiveRealtime, liveRefreshInterval } from '../../services/live-realtime'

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
    let alive = true, running = false, queued = false, failures = 0, realtime = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let pushTimer: ReturnType<typeof setTimeout> | undefined
    const refresh = async () => {
      if (!alive) return
      if (running) { queued = true; return }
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
        const value = current.current
        const status = value?.status
        if (alive && retry && !['finished', 'expired', 'cancelled'].includes(status ?? '')) {
          const controller = value?.role === 'host'
          const largeRace = value?.mode === 'arcade-race' && value.capacity > 30 && !controller
          const normalInterval = liveRefreshInterval(realtime, !realtime || controller, document.hidden, status === 'lobby', failures)
          const interval = queued && !failures ? 100
            : largeRace && !realtime && !document.hidden && !failures ? 2200 + Math.random() * 1200
            : normalInterval
          queued = false
          timer = setTimeout(() => { void refresh() }, interval)
        }
      }
    }
    const stopRealtime = connectLiveRealtime(() => liveApi.realtime(id), sequence => {
      if (sequence <= (current.current?.sequence ?? -1)) return
      clearTimeout(pushTimer)
      pushTimer = setTimeout(() => { void refresh() }, 150 + Math.random() * 200)
    }, active => { if (realtime === active) return; realtime = active; void refresh() })
    refreshRef.current = refresh
    const visible = () => { if (!document.hidden) void refresh() }
    const online = () => { void refresh() }
    const offline = () => { setConnected(false); setError('Koneksi terputus. Progres terakhir tetap tersimpan di server.') }
    void refresh()
    window.addEventListener('online', online); window.addEventListener('offline', offline); document.addEventListener('visibilitychange', visible)
    return () => { alive = false; clearTimeout(timer); clearTimeout(pushTimer); stopRealtime(); window.removeEventListener('online', online); window.removeEventListener('offline', offline); document.removeEventListener('visibilitychange', visible) }
  }, [id, accept])
  const refresh = useCallback(() => refreshRef.current(), [])
  useEffect(() => {
    if (snapshot?.deadline == null) return
    const delay = Math.max(50, snapshot.deadline - (Date.now() - offset.current) + 75 + Math.random() * 250)
    const timer = setTimeout(() => { void refresh() }, delay)
    return () => clearTimeout(timer)
  }, [snapshot?.deadline, snapshot?.status, snapshot?.round_phase, refresh])
  const serverNow = useCallback((clientNow = Date.now()) => clientNow - offset.current, [])
  return { snapshot, error, connected, accept, refresh, serverNow }
}
