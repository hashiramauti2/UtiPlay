import { PLAY_API_BASE_URL, PlayApiError } from './play-api'

export type PickASidePack = {
  id: string
  slug: string
  name: string
  description: string | null
  subject: string | null
  grade_level: string | null
  language: string
  pilot_ready: boolean
  questions_count: number
}

export type PickASideRoundSnapshot = {
  sequence: number
  status: 'queued' | 'reading' | 'thinking' | 'countdown' | 'answering' | 'locked' | 'revealed' | 'skipped'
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
  protocol_version?: 'pick-a-side.v1'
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
    subject: string | null
    grade_level: string | null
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

function createSubmissionId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()

  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null

  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) return decodeURIComponent(cookie.slice(prefix.length))
  }
  return null
}

export class PickASideApiClient {
  private csrfToken: string | null = null

  async getCsrfToken(force = false): Promise<string> {
    if (this.csrfToken && !force) return this.csrfToken
    if (typeof document === 'undefined') return ''

    const response = await fetch(`${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      throw new PlayApiError(response.status, 'UtiPlay tidak dapat menyiapkan sesi aman. Muat ulang lalu coba lagi.', 'CSRF_BOOTSTRAP_FAILED')
    }

    this.csrfToken = readCookie('XSRF-TOKEN')
    return this.csrfToken ?? ''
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
        'X-XSRF-TOKEN': csrf,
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

  async showOptions(matchId: string, roundSeq: number, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/show-options`, {
      command_id: commandId,
      expected_sequence: expectedSequence,
    })
  }

  async beginChoosing(matchId: string, roundSeq: number, commandId = createSubmissionId(), expectedSequence?: number): Promise<PickASideMatchSnapshot> {
    return this.mutate(`/utiplay/pick-a-side/matches/${encodeURIComponent(matchId)}/rounds/${roundSeq}/begin-choosing`, {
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
    try {
      return await this.request<T>(path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': csrf,
        },
        body: JSON.stringify(body),
      }, false, 15000, 2)
    } catch (error) {
      if (error instanceof PlayApiError && error.status === 419) {
        this.csrfToken = null
        const freshCsrf = await this.getCsrfToken(true)
        return await this.request<T>(path, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': freshCsrf,
          },
          body: JSON.stringify(body),
        }, false, 15000, 1)
      }
      throw error
    }
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    allowNoContent = false,
    timeoutMs = 15000,
    retries = 2,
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

      try {
        const response = await fetch(`${PLAY_API_BASE_URL}/api/v1${path}`, {
          credentials: 'include',
          cache: 'no-store',
          ...init,
          signal: init.signal || timeout.signal,
          headers: {
            Accept: 'application/json',
            ...init.headers,
          },
        })

        clearTimeout(timeoutId)

        if (allowNoContent && response.status === 204) {
          return null as T
        }

        if ([502, 503, 504].includes(response.status) && attempt < retries) {
          attempt++
          continue
        }

        const payload = (await response.json().catch(() => ({}))) as {
          message?: string
          code?: string
          errors?: Record<string, string[]>
          current_sequence?: number
          error?: { code?: string; message?: string; details?: Record<string, string[]> }
        }

        if (!response.ok) {
          const details = payload.error?.details ?? payload.errors
          const message = payload.error?.message
            || payload.message
            || (details ? Object.values(details).flat().join(' ') : 'Request gagal.')
          throw new PlayApiError(response.status, message, payload.error?.code ?? payload.code, details)
        }

        return payload as T
      } catch (error) {
        clearTimeout(timeoutId)

        if (error instanceof PlayApiError && error.status >= 400 && error.status < 500) {
          throw error
        }

        if (init.signal && init.signal.aborted) {
          throw error
        }

        lastError = error
        attempt++
        if (attempt > retries) {
          break
        }
      }
    }

    if (lastError instanceof DOMException && lastError.name === 'AbortError') {
      throw new PlayApiError(0, 'Koneksi lambat. UtiPlay akan mencoba lagi.', 'UTIPLAY_NETWORK_TIMEOUT')
    }
    if (lastError instanceof PlayApiError) {
      throw lastError
    }
    throw new PlayApiError(0, 'Backend UtiPlay tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
  }
}

export const pickASideApi = new PickASideApiClient()
