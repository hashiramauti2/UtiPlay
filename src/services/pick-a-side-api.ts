import { createSubmissionId, utiplayApi, UtiPlayApiError } from './utiplay-api'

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
  paused_remaining_seconds?: number | null
  correct_option?: 'A' | 'B'
  explanation?: string
}

export type PickASideMatchSnapshot = {
  public_id: string
  status: 'setup' | 'ready' | 'playing' | 'paused' | 'finished' | 'cancelled'
  mode: 'survival' | 'practice'
  question_limit: number
  round_seconds: number
  observation_enabled: boolean
  current_round_sequence: number
  sequence: number
  server_now?: string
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
  command_id?: string
  mode?: 'survival' | 'practice'
  question_limit?: number
  round_seconds?: number
  shuffle_questions?: boolean
  observation_enabled?: boolean
}

export type PickASideReport = {
  match: {
    id: string
    status: string
    pack: string
    mode: string
    question_limit: number
    round_seconds: number
    setup_seconds: number | null
    duration_seconds: number | null
    started_at: string | null
    finished_at: string | null
  }
  rounds: {
    total: number
    revealed: number
    skipped: number
  }
  observations: {
    total_recorded: number
    total_left: number
    total_right: number
    total_survivors: number
  }
  privacy: {
    personal_names_included: false
    student_ids_included: false
    media_included: false
    biometric_data_included: false
    submitted_answers_included: false
    device_identifiers_included: false
  }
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
      body: JSON.stringify({
        ...payload,
        command_id: payload.command_id ?? createSubmissionId(),
      }),
    })
  }

  async snapshot(publicId: string, afterSequence?: number): Promise<PickASideMatchSnapshot | null> {
    const query = afterSequence !== undefined ? `?after_sequence=${afterSequence}` : ''
    return this.request<PickASideMatchSnapshot | null>(
      `/utiplay/pick-a-side/matches/${encodeURIComponent(publicId)}/snapshot${query}`,
      {},
      true
    )
  }

  async ready(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/ready`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async start(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/start`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async lock(matchId: string, roundSeq: number, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/lock`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async reveal(matchId: string, roundSeq: number, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/reveal`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async skip(matchId: string, roundSeq: number, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/skip`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async observation(
    matchId: string,
    roundSeq: number,
    counts: { left_count?: number; right_count?: number; survivor_count?: number },
    commandId = createSubmissionId(),
    expectedSequence?: number
  ): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/observation`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
      ...counts,
    })
  }

  async next(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/next`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async pause(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/pause`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async resume(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/resume`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async end(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/end`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async rematch(matchId: string, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rematch`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async report(matchId: string): Promise<PickASideReport> {
    return this.request<PickASideReport>(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/report`)
  }

  private async mutate<T>(path: string, body: unknown): Promise<T> {
    const csrf = await this.getCsrfToken()
    return this.request<T>(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrf,
      },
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

    if (allowNoContent && response.status === 204) {
      return null as T
    }

    const payload = (await response.json().catch(() => ({}))) as {
      message?: string
      code?: string
      errors?: Record<string, string[]>
      current_sequence?: number
    }

    if (!response.ok) {
      const message = payload.message || (payload.errors ? Object.values(payload.errors).flat().join(' ') : 'Request gagal.')
      throw new UtiPlayApiError(response.status, message, payload.code)
    }

    return payload as T
  }
}

export const pickASideApi = new PickASideApiClient()
