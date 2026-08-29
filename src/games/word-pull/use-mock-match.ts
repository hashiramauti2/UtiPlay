import { useCallback, useEffect, useReducer } from 'react'
import { INITIAL_MATCH_STATE, MatchAction, MatchState, reduceMatch } from './mock-match'

const STATE_KEY = 'utiplay:word-pull:mock-state'
const ACTION_KEY = 'utiplay:word-pull:mock-action'

type StoredAction = { id: string; action: MatchAction }

export function useMockMatch(isHost: boolean) {
  const [state, dispatchLocal] = useReducer(reduceMatch, INITIAL_MATCH_STATE, () => {
    try {
      const stored = window.localStorage.getItem(STATE_KEY)
      if (!stored) return INITIAL_MATCH_STATE
      const parsed = JSON.parse(stored) as Partial<MatchState>
      return { ...INITIAL_MATCH_STATE, ...parsed, cooldowns: { ...INITIAL_MATCH_STATE.cooldowns, ...parsed.cooldowns } }
    } catch {
      return INITIAL_MATCH_STATE
    }
  })
  const cooldowns = state.cooldowns ?? INITIAL_MATCH_STATE.cooldowns

  const dispatch = useCallback((action: MatchAction) => {
    dispatchLocal(action)
    const payload: StoredAction = { id: `${Date.now()}-${Math.random()}`, action }
    try {
      window.localStorage.setItem(ACTION_KEY, JSON.stringify(payload))
    } catch {
      // The active tab remains usable when private browsing denies shared storage.
    }
  }, [])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== ACTION_KEY || !event.newValue) return
      try { dispatchLocal((JSON.parse(event.newValue) as StoredAction).action) } catch { /* ignore malformed local state */ }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  useEffect(() => {
    try { window.localStorage.setItem(STATE_KEY, JSON.stringify(state)) } catch { /* ignore unavailable storage */ }
  }, [state])

  useEffect(() => {
    if (!isHost || !['countdown', 'active', 'wrong'].includes(state.phase)) return
    const timer = window.setInterval(() => dispatch({ type: 'TICK' }), 1000)
    return () => window.clearInterval(timer)
  }, [dispatch, isHost, state.phase])

  useEffect(() => {
    if (!isHost || !['correct', 'timeout'].includes(state.phase)) return
    const timer = window.setTimeout(() => dispatch({ type: 'ADVANCE' }), 2500)
    return () => window.clearTimeout(timer)
  }, [dispatch, isHost, state.phase])

  useEffect(() => {
    if (!isHost || !cooldowns.aurora) return
    const timer = window.setTimeout(() => dispatch({ type: 'COOLDOWN_END', team: 'aurora' }), 2000)
    return () => window.clearTimeout(timer)
  }, [cooldowns.aurora, dispatch, isHost])

  useEffect(() => {
    if (!isHost || !cooldowns.solar) return
    const timer = window.setTimeout(() => dispatch({ type: 'COOLDOWN_END', team: 'solar' }), 2000)
    return () => window.clearTimeout(timer)
  }, [cooldowns.solar, dispatch, isHost])

  return { state, dispatch }
}
