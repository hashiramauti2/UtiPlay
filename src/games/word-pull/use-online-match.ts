import { useCallback, useEffect, useRef, useState } from 'react'
import { UtiPlayApiError, utiplayApi, type MatchSnapshot } from '../../services/utiplay-api'
import { decidePollFailure, isRetryablePollingError, POLL_INTERVAL_MS, RECONNECT_FAILURE_THRESHOLD } from './reconnect-policy'

export type OnlineState = {
  status: 'loading' | 'guest' | 'unjoined' | 'ready' | 'reconnecting' | 'error'
  snapshot: MatchSnapshot | null
  error: string | null
}

export function useOnlineMatch(matchId?: string) {
  const [state, setState] = useState<OnlineState>({ status: 'loading', snapshot: null, error: null })
  const [authReady, setAuthReady] = useState(false)
  const mounted = useRef(true)
  const requestSequence = useRef(0)
  const latestSnapshot = useRef<MatchSnapshot | null>(null)
  const refreshInFlight = useRef(false)
  const consecutiveFailures = useRef(0)
  const nextPollAt = useRef(0)
  const sessionReady = useRef(false)
  const initialHandoff = useRef(new URL(window.location.href).searchParams.get('handoff'))
  const sessionBootstrap = useRef<Promise<unknown> | null>(null)

  const refresh = useCallback(async (force = false) => {
    if (!matchId || !sessionReady.current) return null
    if (refreshInFlight.current) return null
    if (!force && Date.now() < nextPollAt.current) return null
    refreshInFlight.current = true
    const requestId = ++requestSequence.current
    const pin = new URL(window.location.href).searchParams.get('pin') || undefined
    try {
      const snapshot = await utiplayApi.snapshot(matchId, latestSnapshot.current?.match.sequence, pin)
      consecutiveFailures.current = 0
      nextPollAt.current = 0
      if (snapshot && requestId === requestSequence.current) latestSnapshot.current = snapshot
      if (mounted.current && requestId === requestSequence.current) {
        setState((current) => ({ status: 'ready', snapshot: snapshot || current.snapshot, error: null }))
      }
      return snapshot
    } catch (error) {
      if (!mounted.current) return null
      const apiError = error instanceof UtiPlayApiError ? error : null
      if (requestId !== requestSequence.current) return null
      const message = error instanceof Error ? error.message : 'Snapshot tidak dapat dimuat.'
      const retryable = isRetryablePollingError(apiError?.status)
      let showReconnecting = false

      if (retryable) {
        const decision = decidePollFailure(consecutiveFailures.current, Boolean(latestSnapshot.current))
        consecutiveFailures.current = decision.failureCount
        nextPollAt.current = Date.now() + decision.retryDelayMs
        showReconnecting = decision.showReconnecting
      } else {
        consecutiveFailures.current = 0
        nextPollAt.current = 0
      }

      setState((current) => {
        if (apiError?.status === 401) {
          return { status: 'guest', snapshot: null, error: message }
        }
        if (apiError?.status === 403 && !current.snapshot) {
          return { status: 'unjoined', snapshot: null, error: null }
        }
        if (retryable && current.snapshot && !showReconnecting) {
          return current
        }
        return {
          status: retryable && current.snapshot ? 'reconnecting' : 'error',
          snapshot: current.snapshot,
          error: message,
        }
      })
      return null
    } finally {
      refreshInFlight.current = false
    }
  }, [matchId])

  useEffect(() => {
    mounted.current = true
    if (!matchId) return () => { mounted.current = false }
    latestSnapshot.current = null
    consecutiveFailures.current = 0
    nextPollAt.current = 0
    setState({ status: 'loading', snapshot: null, error: null })
    if (!sessionBootstrap.current) {
      const handoff = initialHandoff.current
      if (handoff) {
        const url = new URL(window.location.href)
        url.searchParams.delete('handoff')
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
        sessionBootstrap.current = utiplayApi.bootstrapSession(handoff)
      } else {
        sessionBootstrap.current = utiplayApi.bootstrapSession()
      }
    }
    void sessionBootstrap.current.then(() => {
      sessionReady.current = true
      if (mounted.current) setAuthReady(true)
      return refresh()
    }).catch((error) => {
      if (!mounted.current) return
      const message = error instanceof Error ? error.message : 'Sesi UtiClass tidak dapat dimuat.'
      setState({ status: 'guest', snapshot: null, error: message })
    })
    const interval = window.setInterval(() => void refresh(), POLL_INTERVAL_MS)
    const handleOnline = () => {
      consecutiveFailures.current = 0
      nextPollAt.current = 0
      void refresh(true)
    }
    const handleVisibility = () => {
      if (!document.hidden) void refresh(true)
    }
    const handleOffline = () => {
      consecutiveFailures.current = RECONNECT_FAILURE_THRESHOLD
      nextPollAt.current = Date.now() + POLL_INTERVAL_MS
      setState((current) => ({ ...current, status: current.snapshot ? 'reconnecting' : 'error', error: 'Koneksi terputus. Mencoba menyambungkan ulang…' }))
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      mounted.current = false
      window.clearInterval(interval)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [matchId, refresh])

  const hydrateSnapshot = useCallback((snapshot: MatchSnapshot) => {
    consecutiveFailures.current = 0
    nextPollAt.current = 0
    latestSnapshot.current = snapshot
    if (mounted.current) setState({ status: 'ready', snapshot, error: null })
  }, [])

  const run = useCallback(async (action: () => Promise<MatchSnapshot>) => {
    try {
      const snapshot = await action()
      consecutiveFailures.current = 0
      nextPollAt.current = 0
      if (mounted.current) setState({ status: 'ready', snapshot, error: null })
      return snapshot
    } catch (error) {
      const message = error instanceof Error ? error.message : 'UtiClass tidak dapat memproses aksi.'
      if (mounted.current) setState((current) => ({ ...current, status: 'error', error: message }))
      return null
    }
  }, [])

  return { ...state, authReady, refresh, run, hydrateSnapshot }
}
