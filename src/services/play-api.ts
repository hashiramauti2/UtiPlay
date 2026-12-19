import type { GameCatalog, GameStatus, ManagedGame } from '../games/game-visibility'
import { classifyApiFailure, publishApiFailure } from './api-observer'

type AccountProvider = 'uticlass' | 'google' | 'utiverse'

export type PlaySession = {
  student_profile?: { source: 'maba'; source_record_id: string; name: string; nisn: string | null; class_name: string | null; verified_at: string } | null
  school_student?: { id: string; name: string; class_id: string | null; class_name: string | null } | null
  id: string
  name: string
  avatar_url?: string | null
  profile_provider?: AccountProvider | null
  auth_provider?: AccountProvider | 'password' | null
  school_session?: boolean
  email: string | null
  status: string
  capabilities?: { studio: boolean; superadmin?: boolean }
  identities: Array<{ provider: string; issuer: string; subject: string; email: string | null }>
  memberships: Array<{
    organization: { id: string; name: string; slug: string; type: string }
    role: 'admin' | 'creator' | 'teacher' | 'student' | 'member'
    status: string
  }>
}

export type AccountMergeCount = { key: string; label: string; count: number }

export type AccountMergePreview = {
  target: { id: string; name: string; email: string | null; class_name: string | null }
  source: { id: string; name: string; email: string | null; providers: string[] }
  counts: AccountMergeCount[]
  conflicts: AccountMergeCount[]
}

export type PackStatus = 'draft' | 'published' | 'archived'
export type PackVisibility = 'private' | 'unlisted' | 'organization' | 'public'
export type LibraryScope = 'public' | 'organization'

export type StudioQuestion = {
  id: string
  position: number
  question_text: string
  option_a: string
  option_b: string
  correct_option?: 'A' | 'B'
  explanation?: string | null
  media_type: string
  media_url: string | null
  media_alt: string | null
  difficulty: number
  is_active: boolean
}

export type StudioPack = {
  id: string
  slug: string
  name: string
  description: string | null
  subject: string | null
  grade_level: string | null
  language: string
  status: PackStatus
  visibility: PackVisibility
  owner: { id: string; name: string } | null
  organization: { id: string; name: string; slug: string } | null
  questions_count: number | null
  active_questions_count: number | null
  is_owner: boolean
  can_edit: boolean
  can_publish: boolean
  published_at: string | null
  archived_at: string | null
  updated_at: string | null
  questions?: StudioQuestion[]
}

export type PackInput = {
  name?: string
  description?: string | null
  subject?: string | null
  grade_level?: string | null
  language?: string
  visibility?: PackVisibility
  organization_id?: string | null
}

export type QuestionInput = {
  question_text?: string
  option_a?: string
  option_b?: string
  correct_option?: 'A' | 'B'
  explanation?: string | null
  difficulty?: number
  is_active?: boolean
}

export type WordPullReadiness = {
  ready: boolean
  active_prompt_count: number
  visual_ready_count: number
  issues: string[]
}

export type WordPullPrompt = {
  public_id: string
  asset_source: 'builtin' | 'upload'
  asset_reference: string | null
  image_url: string
  mime_type: string | null
  file_size: number | null
  image_width: number | null
  image_height: number | null
  alt_text: string
  canonical_answer: string
  accepted_aliases: string[]
  category: string | null
  difficulty: number
  is_active: boolean
  position: number | null
  updated_at: string | null
}

export type WordPullPack = {
  public_id: string
  slug: string
  name: string
  description: string | null
  status: PackStatus
  is_active: boolean
  source: 'system' | 'teacher'
  is_owner: boolean
  can_edit: boolean
  can_delete: boolean
  prompts_count: number
  active_prompt_count: number
  visual_ready_count: number
  readiness: WordPullReadiness
  published_at: string | null
  archived_at: string | null
  updated_at: string | null
  prompts?: WordPullPrompt[]
}

export type WordPullPackSummary = { total: number; draft: number; published: number; archived: number }

export type WordPullPackList = {
  data: WordPullPack[]
  summary: WordPullPackSummary
  filters: { status: string; search: string }
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

export type WordPullPreset = { key: string; url: string }

export type WordSearchPackInput = {
  name: string
  description: string | null
  subject: string | null
  grade_level: string | null
  difficulty: 'easy' | 'medium' | 'hard'
  words: string[]
}
export type WordSearchPackSummary = Omit<WordSearchPackInput, 'words'> & { id: string; words_count: number; updated_at: string | null }
export type WordSearchPack = WordSearchPackSummary & { words: string[] }
export type WordSearchPackList = { data: WordSearchPackSummary[]; meta: { current_page: number; last_page: number; total: number } }

export type WordPullPackInput = { name?: string; description?: string | null; is_system?: boolean }

export type WordPullPromptInput = {
  asset_source: 'builtin' | 'upload'
  preset_key?: string
  alt_text: string
  canonical_answer: string
  accepted_aliases?: string[]
  category?: string | null
  difficulty?: number
  is_active?: boolean
  upload?: File
}

export class PlayApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: Record<string, string[]>, public payload?: unknown) {
    super(message)
  }
}

export const PLAY_API_BASE_URL = (import.meta.env.VITE_PLAY_API_BASE_URL || 'http://127.0.0.1:8010').replace(/\/$/, '')
const ACCOUNT_CHECK_TIMEOUT_MS = 15_000
const DEFAULT_TIMEOUT_MS = 15_000
const LIVE_POLL_TIMEOUT_MS = 8_000

export function profileSettingsUrl(session: PlaySession): string | null {
  if (session.profile_provider === 'utiverse') return 'https://account.utiverse.app/account'
  if (session.profile_provider === 'google') return 'https://myaccount.google.com/personal-info'
  if (session.profile_provider !== 'uticlass') return null
  const issuer = session.identities.find((identity) => identity.provider === 'uticlass')?.issuer
  if (!issuer) return null
  try {
    const url = new URL('/settings?tab=profile', issuer)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch { return null }
}

export function utiClassLoginUrl(returnTo?: string): string {
  const query = returnTo === undefined ? '' : `?return_to=${encodeURIComponent(providerLoginReturnTo(returnTo))}`
  return `${PLAY_API_BASE_URL}/auth/uticlass/redirect${query}`
}

const ARCADE_SHORT_RETURN = /^\/a\/([a-z0-9]+)\/?(?:\?.*)?$/i

export function safeLoginReturnTo(value: string | null | undefined, fallback = '/'): string {
  if (!value || value.length > 2048 || (value !== '/' && !value.startsWith('/?') && value !== '/join' && !value.startsWith('/join?') && !ARCADE_SHORT_RETURN.test(value))) return fallback
  if (new URLSearchParams(value.split('?')[1]).get('view') === 'login') return fallback
  return value
}

export function playLoginUrl(returnTo = `${window.location.pathname}${window.location.search}`): string {
  return `/?view=login&return_to=${encodeURIComponent(safeLoginReturnTo(returnTo))}`
}

export function schoolLoginUrl(returnTo?: string): string {
  return playLoginUrl(returnTo) + '&school=1'
}

export function googleLoginUrl(returnTo: string): string {
  return `${PLAY_API_BASE_URL}/auth/google/redirect?return_to=${encodeURIComponent(providerLoginReturnTo(returnTo))}`
}

export function utiverseLoginUrl(returnTo: string, mode?: 'silent' | 'school', expectedSubject?: string): string {
  const destination = encodeURIComponent(providerLoginReturnTo(returnTo))
  return `${PLAY_API_BASE_URL}/auth/utiverse/redirect?return_to=${destination}${mode ? '&mode=' + mode : ''}${expectedSubject ? `&expected_subject=${encodeURIComponent(expectedSubject)}` : ''}`
}

export function parseUtiverseSubjectHint(value: string | null): string | undefined {
  return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : undefined
}

export function utiverseLinkUrl(returnTo: string): string {
  return `${PLAY_API_BASE_URL}/auth/utiverse/link?return_to=${encodeURIComponent(providerLoginReturnTo(returnTo))}`
}

export function utiClassLinkUrl(returnTo: string): string {
  return `${PLAY_API_BASE_URL}/auth/uticlass/link?return_to=${encodeURIComponent(providerLoginReturnTo(returnTo))}`
}

export function accountLinkReturnTo(): string {
  const path = window.location.pathname
  if (path === '/' || ARCADE_SHORT_RETURN.test(path)) return `${path}${window.location.search}`
  return '/'
}

function providerLoginReturnTo(value: string): string {
  const destination = safeLoginReturnTo(value)
  if (destination === '/join' || destination.startsWith('/join?')) {
    // Existing API providers accept root query routes. The join alias reopens /join after login.
    const params = new URLSearchParams(destination.split('?')[1])
    params.set('view', 'join')
    return '/?' + params.toString()
  }
  const shortMatch = destination.match(ARCADE_SHORT_RETURN)
  if (shortMatch) {
    // Existing API providers accept root query routes. Translate /a/<code> to its canonical pack query.
    const params = new URLSearchParams(destination.split('?')[1])
    params.set('game', 'arcade')
    params.set('view', 'play')
    params.set('pack', shortMatch[1].toLowerCase())
    return '/?' + params.toString()
  }
  return destination
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const cookie = part.trim()
    if (cookie.startsWith(prefix)) return decodeURIComponent(cookie.slice(prefix.length))
  }
  return null
}

function normalizedAliases(input: WordPullPromptInput): string[] {
  return (input.accepted_aliases ?? []).map((alias) => alias.trim()).filter((alias) => alias !== '')
}

function toJsonObject(input: WordPullPromptInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    asset_source: input.asset_source,
    alt_text: input.alt_text,
    canonical_answer: input.canonical_answer,
    accepted_aliases: normalizedAliases(input),
    difficulty: input.difficulty ?? 1,
    is_active: input.is_active ?? true,
  }

  if (input.preset_key) payload.preset_key = input.preset_key
  if (input.category) payload.category = input.category

  return payload
}

function toFormData(input: WordPullPromptInput): FormData {
  const form = new FormData()
  form.append('asset_source', input.asset_source)
  if (input.preset_key) form.append('preset_key', input.preset_key)
  form.append('alt_text', input.alt_text)
  form.append('canonical_answer', input.canonical_answer)
  for (const alias of normalizedAliases(input)) form.append('accepted_aliases[]', alias)
  if (input.category) form.append('category', input.category)
  form.append('difficulty', String(input.difficulty ?? 1))
  form.append('is_active', (input.is_active ?? true) ? '1' : '0')
  if (input.upload) form.append('upload', input.upload)

  return form
}

export class PlayApiClient {
  private csrfToken: string | null = null
  private sessionBootstrap: Promise<PlaySession | null> | null = null

  session(): Promise<PlaySession | null> {
    if (!this.sessionBootstrap) {
      const bootstrap = this.request<{ data: PlaySession }>('/api/v1/auth/session', {}, false, ACCOUNT_CHECK_TIMEOUT_MS, 1, false)
        .then((payload) => payload.data)
        .catch((error: unknown) => {
          if (error instanceof PlayApiError && error.status === 401) return null
          throw error
        })
      this.sessionBootstrap = bootstrap
      void bootstrap.catch(() => {
        if (this.sessionBootstrap === bootstrap) this.sessionBootstrap = null
      })
    }

    return this.sessionBootstrap
  }

  refreshSession(): void {
    this.sessionBootstrap = null
    this.csrfToken = null
  }

  async authProviders(): Promise<{ google: boolean; uticlass: boolean; utiverse?: boolean; utiverse_probe?: string | null; school_login?: boolean }> {
    const payload = await this.request<{ data: { google: boolean; uticlass: boolean; utiverse?: boolean; utiverse_probe?: string | null; school_login?: boolean } }>('/api/v1/auth/providers', {}, false, ACCOUNT_CHECK_TIMEOUT_MS)
    return payload.data
  }

  async utiverseAvailable(): Promise<boolean> {
    const payload = await this.request<{ data: { available: boolean } }>('/api/v1/auth/utiverse/availability', {}, false, 5000, 0)
    return payload.data.available
  }

  async logout(returnTo?: string): Promise<string | null> {
    const query = returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''
    const payload = await this.mutate<{ logout_url?: string | null } | null>(
      `/api/v1/auth/session${query}`, undefined, 'DELETE', true,
    )
    this.refreshSession()
    return payload?.logout_url ?? null
  }

  async mergePreview(): Promise<AccountMergePreview> {
    const payload = await this.request<{ data: AccountMergePreview }>('/api/v1/auth/merge')
    return payload.data
  }

  async mergeConfirm(): Promise<void> {
    await this.mutate<{ data: { merged: boolean } }>('/api/v1/auth/merge', {}, 'POST')
    this.refreshSession()
  }

  async mergeCancel(): Promise<void> {
    await this.mutate<{ data: { cancelled: boolean } }>('/api/v1/auth/merge', undefined, 'DELETE')
  }

  async library(scope: LibraryScope = 'public'): Promise<StudioPack[]> {
    const payload = await this.request<{ data: StudioPack[] }>(`/api/v1/utiplay/library?scope=${scope}`, {}, true)
    return payload.data
  }

  async myPacks(status: 'all' | PackStatus = 'all'): Promise<StudioPack[]> {
    const payload = await this.request<{ data: StudioPack[] }>(`/api/v1/utiplay/my-packs?status=${status}`)
    return payload.data
  }

  async pack(packId: string): Promise<StudioPack> {
    const payload = await this.request<{ data: StudioPack }>(`/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}`, {}, true)
    return payload.data
  }

  async createPack(input: PackInput): Promise<StudioPack> {
    const payload = await this.mutate<{ data: StudioPack }>('/api/v1/utiplay/pick-a-side/packs', input, 'POST')
    return payload.data
  }

  async updatePack(packId: string, input: PackInput): Promise<StudioPack> {
    const payload = await this.mutate<{ data: StudioPack }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}`,
      input,
      'PUT',
    )
    return payload.data
  }

  async publishPack(packId: string): Promise<StudioPack> {
    const payload = await this.mutate<{ data: StudioPack }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/publish`,
      {},
      'POST',
    )
    return payload.data
  }

  async archivePack(packId: string): Promise<StudioPack> {
    const payload = await this.mutate<{ data: StudioPack }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/archive`,
      {},
      'POST',
    )
    return payload.data
  }

  async restorePack(packId: string): Promise<StudioPack> {
    const payload = await this.mutate<{ data: StudioPack }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/restore`,
      {},
      'POST',
    )
    return payload.data
  }

  async createQuestion(packId: string, input: QuestionInput): Promise<StudioQuestion> {
    const payload = await this.mutate<{ data: StudioQuestion }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/questions`,
      input,
      'POST',
    )
    return payload.data
  }

  async updateQuestion(packId: string, questionId: string, input: QuestionInput): Promise<StudioQuestion> {
    const payload = await this.mutate<{ data: StudioQuestion }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/questions/${encodeURIComponent(questionId)}`,
      input,
      'PATCH',
    )
    return payload.data
  }

  async deleteQuestion(packId: string, questionId: string): Promise<void> {
    await this.mutate<unknown>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/questions/${encodeURIComponent(questionId)}`,
      {},
      'DELETE',
      true,
    )
  }

  async reorderQuestions(packId: string, questionIds: string[]): Promise<StudioQuestion[]> {
    const payload = await this.mutate<{ data: StudioQuestion[] }>(
      `/api/v1/utiplay/pick-a-side/packs/${encodeURIComponent(packId)}/questions/reorder`,
      { question_ids: questionIds },
      'POST',
    )
    return payload.data
  }

  async wordPullPacks(params: { status?: string; search?: string } = {}): Promise<WordPullPackList> {
    const query = new URLSearchParams()
    if (params.status && params.status !== 'all') query.set('status', params.status)
    if (params.search) query.set('search', params.search)
    const suffix = query.toString() === '' ? '' : `?${query.toString()}`
    return this.request<WordPullPackList>(`/api/v1/utiplay/word-pull/packs${suffix}`)
  }

  async wordPullPresets(): Promise<WordPullPreset[]> {
    const payload = await this.request<{ data: WordPullPreset[] }>('/api/v1/utiplay/word-pull/presets')
    return payload.data
  }

  async wordPullPack(packId: string): Promise<WordPullPack> {
    const payload = await this.request<{ data: WordPullPack }>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}`,
    )
    return payload.data
  }

  async createWordPullPack(input: WordPullPackInput): Promise<WordPullPack> {
    const payload = await this.mutate<{ data: WordPullPack }>('/api/v1/utiplay/word-pull/packs', input, 'POST')
    return payload.data
  }

  async updateWordPullPack(packId: string, input: WordPullPackInput): Promise<WordPullPack> {
    const payload = await this.mutate<{ data: WordPullPack }>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}`,
      input,
      'PUT',
    )
    return payload.data
  }

  async deleteWordPullPack(packId: string): Promise<void> {
    await this.mutate<unknown>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}`,
      {},
      'DELETE',
      true,
    )
  }

  async wordPullLifecycle(packId: string, action: 'publish' | 'archive' | 'restore'): Promise<WordPullPack> {
    const payload = await this.mutate<{ data: WordPullPack }>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}/${action}`,
      {},
      'POST',
    )
    return payload.data
  }

  async createWordPullPrompt(packId: string, input: WordPullPromptInput): Promise<WordPullPrompt> {
    const path = `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}/prompts`
    if (input.upload) {
      return this.mutateForm<{ data: WordPullPrompt }>(path, toFormData(input), 'POST')
        .then((payload) => payload.data)
    }

    const payload = await this.mutate<{ data: WordPullPrompt }>(path, toJsonObject(input), 'POST')
    return payload.data
  }

  async updateWordPullPrompt(packId: string, promptId: string, input: WordPullPromptInput): Promise<WordPullPrompt> {
    const path = `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}/prompts/${encodeURIComponent(promptId)}`
    if (input.upload) {
      return this.mutateForm<{ data: WordPullPrompt }>(path, toFormData(input), 'PATCH')
        .then((payload) => payload.data)
    }

    const payload = await this.mutate<{ data: WordPullPrompt }>(path, toJsonObject(input), 'PATCH')
    return payload.data
  }

  async deleteWordPullPrompt(packId: string, promptId: string): Promise<void> {
    await this.mutate<unknown>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}/prompts/${encodeURIComponent(promptId)}`,
      {},
      'DELETE',
      true,
    )
  }

  async reorderWordPullPrompts(packId: string, promptIds: string[]): Promise<WordPullPrompt[]> {
    const payload = await this.mutate<{ data: WordPullPrompt[] }>(
      `/api/v1/utiplay/word-pull/packs/${encodeURIComponent(packId)}/prompts/reorder`,
      { prompt_ids: promptIds },
      'POST',
    )
    return payload.data
  }

  async wordSearchPacks(search = '', page = 1): Promise<WordSearchPackList> {
    const params = new URLSearchParams({ search, page: String(page) })
    return this.request<WordSearchPackList>(`/api/v1/utiplay/word-search/packs?${params}`)
  }

  async wordSearchPack(id: string): Promise<WordSearchPack> {
    const result = await this.request<{ data: WordSearchPack }>(`/api/v1/utiplay/word-search/packs/${encodeURIComponent(id)}`)
    return result.data
  }

  async saveWordSearchPack(id: string | null, input: WordSearchPackInput): Promise<WordSearchPack> {
    const result = await this.mutate<{ data: WordSearchPack }>(`/api/v1/utiplay/word-search/packs${id ? `/${encodeURIComponent(id)}` : ''}`, input, id ? 'PUT' : 'POST')
    return result.data
  }

  async deleteWordSearchPack(id: string): Promise<void> {
    await this.mutate<unknown>(`/api/v1/utiplay/word-search/packs/${encodeURIComponent(id)}`, {}, 'DELETE', true)
  }

  async readArcade<T>(path: string, assessmentSessionKey?: string): Promise<T> {
    // Arcade run reads implement their own backoff and recovery UI, so avoid stacked
    // transport retries that would delay the "Sambungkan kembali" state.
    return this.request<T>('/api/v1/utiplay/arcade' + path, assessmentSessionKey
      ? { headers: { 'X-Assessment-Session': assessmentSessionKey }, cache: 'default' }
      : {}, false, DEFAULT_TIMEOUT_MS, 0)
  }

  async gameVisibility(): Promise<GameCatalog> {
    const payload = await this.request<{ data: GameCatalog }>('/api/v1/utiplay/game-visibility', {}, false, ACCOUNT_CHECK_TIMEOUT_MS, 0)
    return payload.data
  }

  async updateGameVisibility(game: ManagedGame, status: GameStatus): Promise<GameCatalog> {
    const payload = await this.writeCompetition<{ data: GameCatalog }>(`/game-visibility/${game}`, { status }, 'PUT')
    return payload.data
  }

  async readCompetition<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay' + path)
  }

  async writeCompetition<T>(path: string, body: unknown, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST'): Promise<T> {
    return body instanceof FormData ? this.mutateForm<T>('/api/v1/utiplay' + path, body, 'POST') : this.mutate<T>('/api/v1/utiplay' + path, body, method)
  }

  async readLanguageLab<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/language-lab' + path)
  }

  async writeLanguageLab<T>(path: string, body: unknown, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
    return this.mutate<T>('/api/v1/utiplay/language-lab' + path, body, method)
  }

  async readLive<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/rooms' + path)
  }

  async readLiveSnapshot<T>(roomId: string, sequence?: number): Promise<T | null> {
    const path = '/api/v1/utiplay/rooms/' + encodeURIComponent(roomId) + '/snapshot'
    const query = sequence === undefined ? '' : '?after_sequence=' + sequence
    const timeout = sequence === undefined ? DEFAULT_TIMEOUT_MS : LIVE_POLL_TIMEOUT_MS
    // The room poller schedules retries so each poll sends only one request.
    return this.request<T | null>(path + query, {}, true, timeout, 0)
  }

  async reportPresence<T>(body: unknown): Promise<T> {
    await this.ensureCsrf()
    return this.request<T>('/api/v1/utiplay/activity', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'X-XSRF-TOKEN': this.csrfToken ?? '' },
      body: JSON.stringify(body),
    }, false, 6000, 0)
  }

  async readActivity<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/activity' + path)
  }

  async writeTelegram<T>(path: string, body: unknown = {}): Promise<T> {
    return this.mutate<T>('/api/v1/utiplay/telegram' + path, body, 'POST')
  }

  async readTelegram<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/telegram' + path)
  }

  async writeLive<T>(path: string, body: unknown, method: 'POST' | 'PATCH' | 'DELETE' = 'POST'): Promise<T> {
    return this.mutate<T>('/api/v1/utiplay/rooms' + path, body, method)
  }

  async writeArcade<T>(path: string, body: unknown, method: 'POST' | 'PUT' | 'DELETE' = 'POST', timeoutMs = DEFAULT_TIMEOUT_MS, retries = 2): Promise<T> {
    // Chromium bypasses the CORS preflight cache when fetch disables caching.
    // Commands use POST, so each action still reaches the server for validation.
    const cache = method === 'POST' && /^\/runs\/[^/]+\/commands$/.test(path) ? 'default' : 'no-store'
    return this.mutate<T>('/api/v1/utiplay/arcade' + path, body, method, false, timeoutMs, cache, retries)
  }

  async writeArcadeForm<T>(path: string, form: FormData): Promise<T> {
    return this.mutateForm<T>('/api/v1/utiplay/arcade' + path, form, 'POST')
  }

  async readMysteryBoard<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/mystery-board' + path)
  }

  async writeMysteryBoard<T>(path: string, body: unknown = {}, method: 'POST' | 'PUT' | 'DELETE' = 'POST'): Promise<T> {
    return this.mutate<T>('/api/v1/utiplay/mystery-board' + path, body, method, method === 'DELETE')
  }

  async readDirectory<T>(path: string): Promise<T> {
    return this.request<T>('/api/v1/utiplay/directory' + path)
  }

  async writeDirectory<T>(path: string, body: unknown = {}): Promise<T> {
    return this.mutate<T>('/api/v1/utiplay/directory' + path, body, 'POST')
  }

  private async ensureCsrf(force = false): Promise<void> {
    if (this.csrfToken && !force) return

    let response: Response | undefined
    let lastError: unknown
    for (let attempt = 0; attempt <= 1; attempt++) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 400 + Math.floor(Math.random() * 200)))
      }
      try {
        response = await fetch(`${PLAY_API_BASE_URL}/sanctum/csrf-cookie`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        })
        if (![502, 503, 504].includes(response.status) || attempt === 1) break
      } catch (error) {
        lastError = error
        if (attempt === 1) throw error
      }
    }

    if (!response) {
      throw lastError instanceof Error ? lastError : new PlayApiError(0, 'Backend UtiPlay tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
    }

    if (!response.ok) {
      throw new PlayApiError(response.status, 'UtiPlay tidak dapat menyiapkan sesi aman. Muat ulang lalu coba lagi.', 'CSRF_BOOTSTRAP_FAILED')
    }

    this.csrfToken = readCookie('XSRF-TOKEN')
  }

  private async mutate<T>(
    path: string,
    body: unknown,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    allowNoContent = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cache: RequestCache = 'no-store',
    retries = 2,
  ): Promise<T> {
    await this.ensureCsrf()

    try {
      return await this.request<T>(path, {
        method,
        cache,
        headers: {
          'Content-Type': 'application/json',
          'X-XSRF-TOKEN': this.csrfToken ?? '',
        },
        body: method === 'DELETE' ? undefined : JSON.stringify(body),
      }, allowNoContent, timeoutMs, retries)
    } catch (error) {
      if (error instanceof PlayApiError && error.status === 419) {
        this.csrfToken = null
        await this.ensureCsrf(true)
        return await this.request<T>(path, {
          method,
          cache,
          headers: {
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': this.csrfToken ?? '',
          },
          body: method === 'DELETE' ? undefined : JSON.stringify(body),
        }, allowNoContent, timeoutMs, Math.min(retries, 1))
      }
      throw error
    }
  }

  private async mutateForm<T>(path: string, form: FormData, method: 'POST' | 'PATCH'): Promise<T> {
    await this.ensureCsrf()

    try {
      return await this.request<T>(path, {
        method,
        headers: { 'X-XSRF-TOKEN': this.csrfToken ?? '' },
        body: form,
      }, false, 25000, 1)
    } catch (error) {
      if (error instanceof PlayApiError && error.status === 419) {
        this.csrfToken = null
        await this.ensureCsrf(true)
        return await this.request<T>(path, {
          method,
          headers: { 'X-XSRF-TOKEN': this.csrfToken ?? '' },
          body: form,
        }, false, 25000, 1)
      }
      throw error
    }
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    allowNoContent = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = 2,
    retryOnTimeout = true,
  ): Promise<T> {
    let attempt = 0
    let lastError: unknown
    const requestStartedAt = performance.now()

    while (attempt <= retries) {
      if (attempt > 0) {
        // Exponential backoff with jitter: attempt 1 -> ~1000-1300ms, attempt 2 -> ~2000-2400ms
        const delay = attempt * 1000 + Math.floor(Math.random() * 300)
        await new Promise((resolve) => setTimeout(resolve, delay))
      }

      const timeout = new AbortController()
      const timeoutId = setTimeout(() => timeout.abort(), timeoutMs)

      try {
        const response = await fetch(`${PLAY_API_BASE_URL}${path}`, {
          credentials: 'include',
          cache: 'no-store',
          ...init,
          signal: init.signal || timeout.signal,
          headers: { Accept: 'application/json', ...init.headers },
        })

        clearTimeout(timeoutId)

        if (allowNoContent && response.status === 204) return null as T

        if ([502, 503, 504].includes(response.status) && attempt < retries) {
          attempt++
          continue
        }

        const payload = await response.json().catch(() => ({})) as {
          message?: string
          error?: { code?: string; message?: string; details?: Record<string, string[]> }
        }

        if (!response.ok) {
          const message = payload.error?.message || payload.message || 'UtiPlay tidak dapat memproses permintaan ini.'
          throw new PlayApiError(response.status, message, payload.error?.code, payload.error?.details, payload)
        }

        return payload as T
      } catch (error) {
        clearTimeout(timeoutId)

        // Do not retry 4xx client/validation/auth errors
        if (error instanceof PlayApiError && (error.code === 'game_locked' || error.status >= 400 && error.status < 500)) {
          this.reportFailure(path, error, attempt, requestStartedAt)
          throw error
        }

        // Do not retry if aborted by caller's own signal
        if (init.signal && init.signal.aborted) {
          throw error
        }

        if (!retryOnTimeout && timeout.signal.aborted) {
          lastError = error
          break
        }

        lastError = error
        attempt++
        if (attempt > retries) {
          break
        }
      }
    }

    if (lastError instanceof DOMException && lastError.name === 'AbortError') {
      const error = new PlayApiError(0, 'Koneksi lambat. Coba lagi dalam beberapa detik.', 'UTIPLAY_NETWORK_TIMEOUT')
      this.reportFailure(path, error, attempt, requestStartedAt)
      throw error
    }
    if (lastError instanceof PlayApiError) {
      this.reportFailure(path, lastError, attempt, requestStartedAt)
      throw lastError
    }
    const error = new PlayApiError(0, 'Backend UtiPlay tidak dapat dijangkau. Periksa koneksi lalu coba lagi.', 'UTIPLAY_NETWORK_ERROR')
    this.reportFailure(path, error, attempt, requestStartedAt)
    throw error
  }

  private reportFailure(path: string, error: unknown, attempt: number, startedAt: number): void {
    if (path.startsWith('/api/v1/utiplay/activity') || path.startsWith('/api/v1/auth/') || path.startsWith('/sanctum/')) return
    const status = error instanceof PlayApiError && error.status > 0 ? error.status : null
    const timedOut = error instanceof PlayApiError
      ? error.code === 'UTIPLAY_NETWORK_TIMEOUT'
      : error instanceof DOMException && error.name === 'AbortError'
    publishApiFailure({
      kind: classifyApiFailure(status, timedOut),
      status,
      endpoint: path.slice(0, 120),
      latency_ms: Math.max(0, Math.round(performance.now() - startedAt)),
      retry_count: Math.min(10, attempt),
    })
  }
}

export const playApi = new PlayApiClient()
