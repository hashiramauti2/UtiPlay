import { utiplayApi, UtiPlayApiError } from './utiplay-api'

export type PickASidePack = {
  id: number
  slug: string
  name: string
  description: string | null
  subject: string
  grade_level: string
  language: string
  pilot_ready: boolean
  questions_count: number
}

export type PickASideRoundSnapshot = {
  sequence: number
  status: 'queued' | 'countdown' | 'answering' | 'locked' | 'revealed' | 'skipped'
  question_text: string
  option_a: string
  option_b: string
  media_type?: 'image' | null
  media_url?: string | null
  media_alt?: string | null
  starts_at?: string | null
  expires_at?: string | null
  locked_at?: string | null
  revealed_at?: string | null
  correct_option?: 'A' | 'B'
  explanation?: string
}

export type PickASideMatchSnapshot = {
  public_id: string
  status: 'setup' | 'ready' | 'in_progress' | 'completed' | 'cancelled'
  mode: 'survival' | 'practice'
  question_limit: number
  round_seconds: number
  observation_enabled: boolean
  current_round_sequence: number
  sequence: number
  expires_at: string | null
  started_at: string | null
  finished_at: string | null
  pack: {
    slug: string
    name: string
    subject: string
    grade_level: string
  }
  current_round: PickASideRoundSnapshot | null
  rounds: PickASideRoundSnapshot[]
}

export type CreatePickASideMatchPayload = {
  pack_slug: string
  mode?: 'survival' | 'practice'
  question_limit?: number
  round_seconds?: number
  shuffle_questions?: boolean
  observation_enabled?: boolean
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export class PickASideApiClient {
  private csrfToken: string | null = null

  async getCsrfToken(): Promise<string> {
    if (this.csrfToken) return this.csrfToken
    const session = await utiplayApi.bootstrapSession()
    this.csrfToken = session.csrf_token
    return session.csrf_token
  }

  async packs(): Promise<PickASidePack[]> {
    const payload = await this.request<{ packs: PickASidePack[] }>('/utiplay/pick-a-side/packs')
    return payload.packs
  }

  async createMatch(payload: CreatePickASideMatchPayload): Promise<PickASideMatchSnapshot> {
    const csrf = await this.getCsrfToken()
    return this.request<PickASideMatchSnapshot>('/utiplay/pick-a-side/matches', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrf,
      },
      body: JSON.stringify(payload),
    })
  }

  async snapshot(publicId: string): Promise<PickASideMatchSnapshot> {
    return this.request<PickASideMatchSnapshot>(`/utiplay/pick-a-side/matches/${encodeURIComponent(publicId)}/snapshot`)
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const timeout = new AbortController()
    const timeoutId = setTimeout(() => timeout.abort(), 8000)
    let response: Response

    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        credentials: 'include',
        cache: 'no-store',
        ...init,
        signal: init.signal || timeout.signal,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...init.headers,
        },
      })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new UtiPlayApiError(0, 'Koneksi lambat. UtiPlay akan mencoba lagi.', 'UTIPLAY_NETWORK_TIMEOUT')
      }
      throw new UtiPlayApiError(0, 'UtiClass tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
    } finally {
      clearTimeout(timeoutId)
    }

    const payload = (await response.json().catch(() => ({}))) as {
      message?: string
      code?: string
      errors?: Record<string, string[]>
    }

    if (!response.ok) {
      const message = payload.message || (payload.errors ? Object.values(payload.errors).flat().join(' ') : 'Request gagal.')
      throw new UtiPlayApiError(response.status, message, payload.code)
    }

    return payload as T
  }
}

export const pickASideApi = new PickASideApiClient()
