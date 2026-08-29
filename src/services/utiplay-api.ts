export type UtiClassSession = {
  authenticated: true
  csrf_token: string
  session_strategy: 'one_time_handoff_session'
  user: { id: number; name: string; role: 'guru' | 'siswa' | 'admin' }
}

export type MatchSnapshot = {
  protocol_version: '1.0'
  server_time: string
  match: {
    id: string
    status: 'lobby' | 'countdown' | 'playing' | 'paused' | 'finished' | 'cancelled'
    sequence: number
    target_pulls: number
    pull_position: number
    winner_team: 'aurora' | 'solar' | null
    expires_at: string
    countdown_ends_at: string | null
  }
  join: { pin: string } | null
  pack: { slug: string; name: string }
  viewer: { role: 'host' | 'controller'; team: 'aurora' | 'solar' | null }
  teams: Array<{
    team: 'aurora' | 'solar'
    display_name: string
    occupied: boolean
    is_ready: boolean
    cooldown_until: string | null
  }>
  round: null | {
    id: number
    sequence: number
    status: 'queued' | 'active' | 'resolved_correct' | 'resolved_timeout'
    starts_at: string | null
    expires_at: string | null
    prompt?: { type: 'picture_to_word'; asset_id: string; image_url: string; alt_text: string }
    resolution?: { winning_team: 'aurora' | 'solar' | null; answer: string }
  }
  last_resolution: null | {
    round_sequence: number
    status: 'resolved_correct' | 'resolved_timeout'
    winning_team: 'aurora' | 'solar' | null
    answer: string
  }
}

export class UtiPlayApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message)
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export function createSubmissionId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  const bytes = new Uint8Array(16)
  if (typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index++) bytes[index] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export class UtiPlayApiClient {
  private csrfToken: string | null = null
  private sessionBootstrap: Promise<UtiClassSession> | null = null

  bootstrapSession(handoff?: string | null): Promise<UtiClassSession> {
    if (!this.sessionBootstrap) {
      const bootstrap = handoff ? this.exchangeHandoff(handoff) : this.session()
      this.sessionBootstrap = bootstrap
      void bootstrap.catch(() => {
        if (this.sessionBootstrap === bootstrap) this.sessionBootstrap = null
      })
    }

    return this.sessionBootstrap
  }

  async session(): Promise<UtiClassSession> {
    const payload = await this.request<UtiClassSession>('/utiplay/session')
    this.csrfToken = payload.csrf_token
    return payload
  }

  async exchangeHandoff(handoff: string): Promise<UtiClassSession> {
    const payload = await this.request<UtiClassSession>('/utiplay/session/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ handoff }),
    })
    this.csrfToken = payload.csrf_token
    return payload
  }

  async createMatch(packSlug = 'starter-picture-words', targetPulls = 5): Promise<MatchSnapshot> {
    return this.mutate('/utiplay/matches', { pack_slug: packSlug, target_pulls: targetPulls })
  }

  async snapshot(matchId: string, afterSequence?: number, pin?: string): Promise<MatchSnapshot | null> {
    const params = new URLSearchParams()
    if (afterSequence !== undefined) params.set('after_sequence', String(afterSequence))
    if (pin) params.set('pin', pin)
    const query = params.toString() ? `?${params.toString()}` : ''
    return this.request(`/utiplay/matches/${encodeURIComponent(matchId)}/snapshot${query}`, {}, true)
  }

  async join(matchId: string, team: 'aurora' | 'solar', pin: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/join`, { team, pin })
  }

  async ready(matchId: string, ready: boolean): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/ready`, { ready })
  }

  async start(matchId: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/start`, {})
  }

  async pause(matchId: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/pause`, {})
  }

  async resume(matchId: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/resume`, {})
  }

  async end(matchId: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/end`, {})
  }

  async rematch(matchId: string): Promise<MatchSnapshot> {
    return this.mutate(`/utiplay/matches/${encodeURIComponent(matchId)}/rematch`, {})
  }

  async attempt(matchId: string, roundId: number, roundSequence: number, answer: string, submissionId = createSubmissionId()) {
    return this.mutate<{
      attempt: { submission_id: string; result: 'accepted' | 'wrong' | 'late'; submitted_at: string }
      snapshot: MatchSnapshot
    }>(`/utiplay/matches/${encodeURIComponent(matchId)}/rounds/${roundId}/attempts`, {
      submission_id: submissionId,
      round_sequence: roundSequence,
      answer,
    })
  }

  private async mutate<T>(path: string, body: unknown): Promise<T> {
    if (!this.csrfToken) await this.bootstrapSession()

    return this.request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': this.csrfToken ?? '' },
      body: JSON.stringify(body),
    })
  }

  private async request<T>(path: string, init: RequestInit = {}, allowNoContent = false): Promise<T> {
    const timeout = new AbortController()
    const timeoutId = setTimeout(() => timeout.abort(), 8000)
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        credentials: 'include',
        cache: 'no-store',
        ...init,
        signal: init.signal || timeout.signal,
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...init.headers },
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new UtiPlayApiError(0, 'Koneksi lambat. UtiPlay akan mencoba lagi.', 'UTIPLAY_NETWORK_TIMEOUT')
      }
      throw new UtiPlayApiError(0, 'UtiClass tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
    } finally {
      clearTimeout(timeoutId)
    }
    if (allowNoContent && response.status === 204) return null as T
    const payload = await response.json().catch(() => ({})) as { message?: string; code?: string }

    if (!response.ok) {
      throw new UtiPlayApiError(response.status, payload.message || 'UtiClass tidak dapat memproses request.', payload.code)
    }

    return payload as T
  }
}

export const utiplayApi = new UtiPlayApiClient()
