export const POLL_INTERVAL_MS = 1000
export const RECONNECT_FAILURE_THRESHOLD = 2
export const MAX_POLL_BACKOFF_MS = 8000

export type PollFailureDecision = {
  failureCount: number
  retryDelayMs: number
  showReconnecting: boolean
}

export function isRetryablePollingError(status?: number): boolean {
  return status === undefined || status === 0 || status === 408 || status === 425 || status === 429 || status >= 500
}

export function decidePollFailure(previousFailures: number, hasSnapshot: boolean): PollFailureDecision {
  const failureCount = previousFailures + 1
  const retryDelayMs = Math.min(POLL_INTERVAL_MS * 2 ** (failureCount - 1), MAX_POLL_BACKOFF_MS)

  return {
    failureCount,
    retryDelayMs,
    showReconnecting: !hasSnapshot || failureCount >= RECONNECT_FAILURE_THRESHOLD,
  }
}
