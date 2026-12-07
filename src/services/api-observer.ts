export type ApiFailureKind = 'network' | 'timeout' | 'server' | 'rate_limit' | 'auth' | 'client'

export type ApiFailure = {
  kind: ApiFailureKind
  status: number | null
  endpoint: string
  latency_ms: number
  retry_count: number
}

type Listener = (failure: ApiFailure) => void

let listener: Listener | null = null

/** The arcade presence hook subscribes while a game page is open. */
export function watchApiFailures(next: Listener): () => void {
  listener = next
  return () => { if (listener === next) listener = null }
}

export function publishApiFailure(failure: ApiFailure) {
  try { listener?.(failure) } catch { /* diagnostics must never break gameplay */ }
}

export function classifyApiFailure(status: number | null, timedOut: boolean): ApiFailureKind {
  if (status === null) return timedOut ? 'timeout' : 'network'
  if (status >= 500) return 'server'
  if (status === 429) return 'rate_limit'
  if (status === 401 || status === 403) return 'auth'
  return 'client'
}
