import { useCallback, useEffect, useRef, useState } from 'react'
import { liveApi, type LiveSnapshot, type LiveTelemetryEvent } from '../../services/live-api'
import { PlayApiError } from '../../services/play-api'
import { connectLiveRealtime, liveRefreshInterval } from '../../services/live-realtime'

type NetworkInformationLike = { effectiveType?: string }

function networkType(): string | undefined {
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection
  return connection?.effectiveType
}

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
    let failureStartedAt: number | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    let pushTimer: ReturnType<typeof setTimeout> | undefined
    const pending: LiveTelemetryEvent[] = []
    let flushing = false

    const postTelemetry = (event: LiveTelemetryEvent) => {
      if (!alive) return
      const payload: LiveTelemetryEvent = {
        online: navigator.onLine,
        visibility: document.visibilityState,
        connection_type: networkType(),
        ...event,
      }
      if (!navigator.onLine) {
        pending.push(payload)
        if (pending.length > 20) pending.shift()
        return
      }
      void liveApi.telemetry(id, payload).catch(() => {
        pending.push(payload)
        if (pending.length > 20) pending.shift()
      })
    }

    const flushTelemetry = async () => {
      if (flushing || !alive || !navigator.onLine) return
      flushing = true
      while (alive && navigator.onLine && pending.length) {
        try {
          await liveApi.telemetry(id, pending[0])
          pending.shift()
        } catch {
          break
        }
      }
      flushing = false
    }

    const refresh = async () => {
      if (!alive) return
      if (running) { queued = true; return }
      running = true
      clearTimeout(timer)
      const previous = current.current
      const startedAt = Date.now()
      let retry = true
      try {
        const value = await liveApi.snapshot(id, previous?.sequence)
        if (!alive) return
        if (value) accept(value)
        else { setConnected(true); setError('') }
        if (failureStartedAt !== null) {
          postTelemetry({
            event: 'snapshot_recovered',
            latency_ms: Date.now() - startedAt,
            detail: { outage_ms: Date.now() - failureStartedAt, failures },
          })
          failureStartedAt = null
        }
        failures = 0
        void flushTelemetry()
      } catch (problem) {
        if (!alive || current.current !== previous) return
        clearTimeout(pushTimer)
        const status = problem instanceof PlayApiError ? problem.status : undefined
        const reason = problem instanceof PlayApiError
          ? problem.code ?? (status ? 'http_' + status : 'network')
          : 'unknown'
        failureStartedAt ??= Date.now()
        failures++
        setConnected(false)
        setError(status === 0 || status === 429 || (status !== undefined && status >= 500)
          ? 'Sambungan ke sesi terganggu. UtiPlay akan mencoba menghubungkan ulang.'
          : problem instanceof Error ? problem.message : 'Sesi belum dapat dihubungkan.')
        postTelemetry({
          event: 'snapshot_failed',
          reason,
          status_code: status,
          latency_ms: Date.now() - startedAt,
          detail: { failures, mode: previous?.mode ?? '', hidden: document.hidden },
        })
        if (status === 401 || status === 403 || status === 404) retry = false
      } finally {
        running = false
        const value = current.current
        const status = value?.status
        if (alive && retry && !['finished', 'expired', 'cancelled'].includes(status ?? '')) {
          const controller = value?.role === 'host'
          const largeRace = value?.mode === 'arcade-race' && value.capacity > 30 && !controller
          const normalInterval = liveRefreshInterval(realtime, !realtime || controller, document.hidden, status === 'lobby', failures)
          const interval = failures ? normalInterval + Math.random() * 500
            : queued ? 100
            : largeRace && !realtime && !document.hidden ? 2200 + Math.random() * 1200
            : normalInterval
          queued = false
          timer = setTimeout(() => { void refresh() }, interval)
        }
      }
    }
    const stopRealtime = connectLiveRealtime(() => liveApi.realtime(id), sequence => {
      if (failures || sequence <= (current.current?.sequence ?? -1)) return
      clearTimeout(pushTimer)
      pushTimer = setTimeout(() => { void refresh() }, 150 + Math.random() * 200)
    }, active => { if (realtime === active) return; realtime = active; if (!failures) void refresh() })
    refreshRef.current = refresh
    const visible = () => {
      postTelemetry({ event: document.hidden ? 'page_hidden' : 'page_visible' })
      if (!document.hidden) { void flushTelemetry(); void refresh() }
    }
    const online = () => { postTelemetry({ event: 'browser_online' }); void flushTelemetry(); void refresh() }
    const offline = () => { postTelemetry({ event: 'browser_offline', online: false }); setConnected(false); setError('Koneksi terputus. Progres terakhir tetap tersimpan di server.') }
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
