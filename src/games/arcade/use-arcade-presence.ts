import { useEffect, useRef, useState } from 'react'
import { watchApiFailures, type ApiFailure } from '../../services/api-observer'
import { PlayApiError } from '../../services/play-api'
import { sendPresence, type ArcadeActivityProgress, type PresenceHeartbeat } from '../../services/presence-api'
import type { ArcadeFlow, ArcadeQuestion } from './content'

type NetworkInformation = {
  type?: string
  effectiveType?: string
  rtt?: number
  downlink?: number
}

const HEARTBEAT_MS = 15_000
const RETRY_MS = 5_000
const PROGRESS_INTERVAL_MS = 3_000
const MAX_FAILURES_PER_HEARTBEAT = 10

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
export function useArcadePresence(context: string, mode: string, progress: ArcadeActivityProgress | null) {
  const [sessionKey] = useState(newSessionKey)
  const failures = useRef<ApiFailure[]>([])
  const activity = useRef({ context, mode, progress })
  const scheduleUpdate = useRef<(() => void) | null>(null)

  useEffect(() => {
    activity.current = { context, mode, progress }
    scheduleUpdate.current?.()
  }, [context, mode, progress])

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
    let lastSentAt = -Infinity
    let offlineSince: number | null = navigator.onLine ? null : Date.now()

    const schedule = (delay = HEARTBEAT_MS) => {
      clearTimeout(timer)
      if (alive && !stopped) timer = setTimeout(() => { void send('heartbeat') }, delay)
    }

    const requestUpdate = () => {
      if (!inFlight && !previousFailed && navigator.onLine) {
        schedule(Math.max(0, PROGRESS_INTERVAL_MS - (performance.now() - lastSentAt)))
      }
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
        latency_ms: Math.min(600_000, Math.max(0, Date.now() - offlineSince)),
        retry_count: 0,
      }
      const queued = failures.current.slice(0, MAX_FAILURES_PER_HEARTBEAT - (offlineFailure ? 1 : 0))
      const batch = offlineFailure ? [offlineFailure, ...queued] : queued
      const sentActivity = activity.current
      clearTimeout(timer)
      const startedAt = lastSentAt = performance.now()
      inFlight = true
      try {
        await sendPresence({
          session_key: sessionKey,
          game: 'arcade',
          ...sentActivity,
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
        if (alive && activity.current !== sentActivity) requestUpdate()
      }
    }

    const onOnline = () => { void send('browser_online') }
    const onOffline = () => {
      offlineSince ??= Date.now()
      schedule(RETRY_MS)
    }
    const onVisibility = () => { void send(document.hidden ? 'page_hidden' : 'page_visible') }

    scheduleUpdate.current = requestUpdate
    void send('start')
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      alive = false
      scheduleUpdate.current = null
      clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [sessionKey])
}

export type ArcadeProgressReporter = (progress: ArcadeActivityProgress | null) => void

export function useReportArcadeProgress(report: ArcadeProgressReporter | undefined, run: {
  phase: ArcadeActivityProgress['phase']
  packId?: string | null
  title: string
  mode: ArcadeFlow['mode'] | null | undefined
  index: number
  count: number
  settled: number
  score: number
  correct: number
  incorrect: number
  timedOut: number
  question: ArcadeQuestion | undefined
} | null) {
  const { phase, packId, title: packTitle, mode, index = 0, count = 0, settled = 0, score = 0, correct = 0, incorrect = 0, timedOut = 0, question } = run ?? {}
  const inRound = phase === 'playing' || phase === 'paused' || phase === 'round-result'
  const showGrade = mode !== 'assessment' || (!inRound && phase !== 'ready')
  const title = inRound ? question?.title : undefined
  const type = inRound ? question?.type : undefined

  useEffect(() => {
    if (!report || !phase || !packTitle || count < 1) return
    report({
      phase,
      ...(packId ? { pack_id: packId } : {}),
      pack_title: [...packTitle].slice(0, 160).join(''),
      flow: mode ?? null,
      question_number: inRound ? index + 1 : null,
      question_total: count,
      question_title: title ? [...title].slice(0, 160).join('') : null,
      question_type: type ?? null,
      settled,
      ...(showGrade ? { score, correct, incorrect, timed_out: timedOut } : {}),
    })
  }, [report, phase, packId, packTitle, mode, inRound, index, count, title, type, settled, showGrade, score, correct, incorrect, timedOut])

  useEffect(() => () => report?.(null), [report])
}
