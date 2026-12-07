import { useEffect, useRef } from 'react'
import { watchApiFailures, type ApiFailure } from '../../services/api-observer'
import { PlayApiError } from '../../services/play-api'
import { sendPresence, type PresenceHeartbeat } from '../../services/presence-api'

type NetworkInformation = {
  type?: string
  effectiveType?: string
  rtt?: number
  downlink?: number
}

const HEARTBEAT_MS = 15_000
const RETRY_MS = 5_000

function newSessionKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
    const value = Math.floor(Math.random() * 16)
    return (token === 'x' ? value : (value & 0x3) | 0x8).toString(16)
  })
}

function networkInfo() {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection
  return {
    connection_type: connection?.type ?? null,
    effective_type: connection?.effectiveType ?? null,
    rtt_ms: connection?.rtt ?? null,
    downlink_kbps: connection?.downlink == null ? null : Math.round(connection.downlink * 1000),
  }
}

/**
 * Reports that a student has the arcade (or another solo game) open.
 *
 * Failures captured by the API client are batched into the next accepted
 * heartbeat. When the API is unreachable the batch is kept until a heartbeat
 * succeeds, so the teacher can still see what happened after a dropout.
 */
export function useArcadePresence(context: string | null, mode: string | null) {
  const sessionKey = useRef(newSessionKey())
  const failures = useRef<ApiFailure[]>([])

  useEffect(() => watchApiFailures((failure) => {
    if (failures.current.length < 20) failures.current.push(failure)
  }), [])

  useEffect(() => {
    let alive = true
    let inFlight = false
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let latency: number | null = null
    let previousFailed = false
    let offlineSince: number | null = navigator.onLine ? null : Date.now()

    const schedule = (delay = HEARTBEAT_MS) => {
      clearTimeout(timer)
      if (alive && !stopped) timer = setTimeout(() => { void send('heartbeat') }, delay)
    }

    const send = async (event: PresenceHeartbeat['event']) => {
      if (!alive || stopped) return
      if (inFlight) {
        schedule(1_000)
        return
      }
      if (!navigator.onLine && event !== 'browser_online') {
        schedule(RETRY_MS)
        return
      }

      const offlineFailure = offlineSince === null ? null : {
        kind: 'offline' as const,
        status: null,
        endpoint: 'navigator.onLine',
        latency_ms: Math.max(0, Math.round(Date.now() - offlineSince)),
        retry_count: 0,
      }
      const queued = failures.current.slice(0, 10)
      const batch = offlineFailure ? [offlineFailure, ...queued] : queued
      const startedAt = performance.now()
      inFlight = true
      try {
        await sendPresence({
          session_key: sessionKey.current,
          game: 'arcade',
          context: context?.slice(0, 80) ?? null,
          mode,
          event,
          recovered: previousFailed && event === 'heartbeat',
          latency_ms: latency,
          online: navigator.onLine,
          visibility: document.visibilityState,
          ...networkInfo(),
          failures: batch,
        })
        if (!alive) return
        failures.current.splice(0, queued.length)
        offlineSince = null
        latency = Math.max(0, Math.round(performance.now() - startedAt))
        previousFailed = false
        schedule()
      } catch (error) {
        if (error instanceof PlayApiError && (error.status === 401 || error.status === 403)) {
          stopped = true
          return
        }
        previousFailed = true
        schedule(RETRY_MS)
      } finally {
        inFlight = false
      }
    }

    const onOnline = () => { void send('browser_online') }
    const onOffline = () => {
      offlineSince ??= Date.now()
      schedule(RETRY_MS)
    }
    const onVisibility = () => { void send(document.hidden ? 'page_hidden' : 'page_visible') }

    void send('start')
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      alive = false
      clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [context, mode])
}
