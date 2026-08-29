import { describe, expect, it } from 'vitest'
import {
  decidePollFailure,
  isRetryablePollingError,
  MAX_POLL_BACKOFF_MS,
  RECONNECT_FAILURE_THRESHOLD,
} from '../games/word-pull/reconnect-policy'

describe('online match reconnect policy', () => {
  it('keeps one transient polling failure invisible when a snapshot is available', () => {
    expect(decidePollFailure(0, true)).toEqual({
      failureCount: 1,
      retryDelayMs: 1000,
      showReconnecting: false,
    })
  })

  it('shows reconnecting after repeated failures', () => {
    const decision = decidePollFailure(RECONNECT_FAILURE_THRESHOLD - 1, true)

    expect(decision.failureCount).toBe(RECONNECT_FAILURE_THRESHOLD)
    expect(decision.showReconnecting).toBe(true)
  })

  it('backs polling off exponentially with an eight-second cap', () => {
    expect(decidePollFailure(1, true).retryDelayMs).toBe(2000)
    expect(decidePollFailure(4, true).retryDelayMs).toBe(MAX_POLL_BACKOFF_MS)
  })

  it('only retries network, throttling, and server failures as connection problems', () => {
    expect(isRetryablePollingError(0)).toBe(true)
    expect(isRetryablePollingError(429)).toBe(true)
    expect(isRetryablePollingError(503)).toBe(true)
    expect(isRetryablePollingError(401)).toBe(false)
    expect(isRetryablePollingError(403)).toBe(false)
    expect(isRetryablePollingError(404)).toBe(false)
  })
})
