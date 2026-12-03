import { PLAY_API_BASE_URL, playApi, type PlaySession } from './play-api'

export type UtiClassSession = {
  authenticated: true
  session_strategy: 'utiplay_first_party_session'
  user: { id: string; name: string; role: 'guru' | 'siswa' | 'admin' | 'member' }
  identity_provider?: string
}

export type MatchSnapshot = {
  protocol_version: '1.0' | 'word-pull.v1'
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

export type UtiPlayPack = {
  slug: string
  name: string
  description: string | null
  source: 'system' | 'own'
  prompt_count: number
  visual_ready_count: number
  pilot_ready: boolean
}

export type UtiPlayMatchReport = {
  match: {
    id: string
    status: MatchSnapshot['match']['status']
    pack: string
    winner_team: 'aurora' | 'solar' | null
    target_pulls: number
    setup_seconds: number | null
    duration_seconds: number | null
    started_at: string | null
    finished_at: string | null
  }
  rounds: { total: number; correct: number; timeout: number }
  attempts: { total: number; accepted: number; wrong: number; late: number }
  teams: Array<{
    team: 'aurora' | 'solar'
    display_name: string
    pull_position: number
    attempts: number
    accepted: number
    wrong: number
    late: number
  }>
  privacy: { personal_names_included: false; submitted_answers_included: false }
}

export class UtiPlayApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message)
  }
}

const API_BASE_URL = `${PLAY_API_BASE_URL}/api/v1`

function membershipRole(session: PlaySession): UtiClassSession['user']['role'] {
  const roles = session.memberships.filter((membership) => membership.status === 'active').map((membership) => membership.role)
  if (roles.includes('admin')) return 'admin'
  if (roles.includes('teacher') || roles.includes('creator')) return 'guru'
  if (roles.includes('student')) return 'siswa'
  return 'member'
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) return decodeURIComponent(cookie.slice(prefix.length))
  }
  return null
}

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

  bootstrapSession(): Promise<UtiClassSession> {
    if (!this.sessionBootstrap) {
      const bootstrap = this.session()
      this.sessionBootstrap = bootstrap
      void bootstrap.catch(() => {
        if (this.sessionBootstrap === bootstrap) this.sessionBootstrap = null
      })
    }

    return this.sessionBootstrap
  }

  async session(): Promise<UtiClassSession> {
    const session = await playApi.session()
    if (!session) throw new UtiPlayApiError(401, 'Masuk ke UtiPlay untuk melanjutkan.', 'UNAUTHENTICATED')
    return {
      authenticated: true,
      session_strategy: 'utiplay_first_party_session',
      user: { id: session.id, name: session.name, role: membershipRole(session) },
      identity_provider: session.identities.map((identity) => identity.provider).join(', '),
    }
  }

  async createMatch(packSlug: string, targetPulls = 5): Promise<MatchSnapshot> {
    return this.mutate('/utiplay/matches', { pack_slug: packSlug, target_pulls: targetPulls })
  }

  async packs(): Promise<UtiPlayPack[]> {
    if (!this.csrfToken) await this.bootstrapSession()
    const payload = await this.request<{ packs: UtiPlayPack[] }>('/utiplay/packs', {}, false, 8000, 2)
    return payload.packs
  }

  async report(matchId: string): Promise<UtiPlayMatchReport> {
    if (!this.csrfToken) await this.bootstrapSession()
    return this.request(`/utiplay/matches/${encodeURIComponent(matchId)}/report`, {}, false, 8000, 2)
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

  private async fetchCsrfCookie(): Promise<Response> {
    for (let attempt = 0; attempt <= 1; attempt++) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 400 + Math.floor(Math.random() * 200)))
      }
      try {
        const response = await fetch(`${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, {
          credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' },
        })
        if (![502, 503, 504].includes(response.status) || attempt === 1) return response
      } catch (error) {
        if (attempt === 1) throw error
      }
    }
    throw new UtiPlayApiError(0, 'Backend UtiPlay tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
  }

  private async mutate<T>(path: string, body: unknown): Promise<T> {
    await this.bootstrapSession()
    if (!this.csrfToken) {
      const response = await this.fetchCsrfCookie()
      if (!response.ok) throw new UtiPlayApiError(response.status, 'UtiPlay tidak dapat menyiapkan sesi aman.', 'CSRF_BOOTSTRAP_FAILED')
      this.csrfToken = readCookie('XSRF-TOKEN')
    }

    try {
      return await this.request<T>(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': this.csrfToken ?? '' },
        body: JSON.stringify(body),
      }, false, 8000, 2)
    } catch (error) {
      if (error instanceof UtiPlayApiError && error.status === 419) {
        this.csrfToken = null
        const response = await this.fetchCsrfCookie()
        if (response.ok) {
          this.csrfToken = readCookie('XSRF-TOKEN')
          return await this.request<T>(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': this.csrfToken ?? '' },
            body: JSON.stringify(body),
          }, false, 8000, 1)
        }
      }
      throw error
    }
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    allowNoContent = false,
    timeoutMs = 8000,
    retries = 0,
  ): Promise<T> {
    let attempt = 0
    let lastError: unknown

    while (attempt <= retries) {
      if (attempt > 0) {
        const delay = attempt * 1000 + 150
        await new Promise((resolve) => setTimeout(resolve, delay))
      }

      const timeout = new AbortController()
      const timeoutId = setTimeout(() => timeout.abort(), timeoutMs)
      let response: Response

      try {
        response = await fetch(`${API_BASE_URL}${path}`, {
          credentials: 'include',
          cache: 'no-store',
          ...init,
          signal: init.signal || timeout.signal,
          headers: { Accept: 'application/json', ...init.headers },
        })
      } catch (error) {
        clearTimeout(timeoutId)

        if (init.signal && init.signal.aborted) {
          throw error
        }

        lastError = error
        attempt++
        if (attempt > retries) {
          break
        }
        continue
      }

      clearTimeout(timeoutId)

      if (allowNoContent && response.status === 204) return null as T

      if ([502, 503, 504].includes(response.status) && attempt < retries) {
        attempt++
        continue
      }

      const payload = await response.json().catch(() => ({})) as { message?: string; code?: string; error?: { message?: string; code?: string } }

      if (!response.ok) {
        throw new UtiPlayApiError(response.status, payload.error?.message || payload.message || 'UtiPlay tidak dapat memproses request.', payload.error?.code || payload.code)
      }

      return payload as T
    }

    if (lastError instanceof DOMException && lastError.name === 'AbortError') {
      throw new UtiPlayApiError(0, 'Koneksi lambat. UtiPlay akan mencoba lagi.', 'UTIPLAY_NETWORK_TIMEOUT')
    }
    if (lastError instanceof UtiPlayApiError) {
      throw lastError
    }
    throw new UtiPlayApiError(0, 'Backend UtiPlay tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
  }
}

export const utiplayApi = new UtiPlayApiClient()
