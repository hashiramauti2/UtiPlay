import { playApi, PLAY_API_BASE_URL } from './play-api'
import type { ArcadeSnapshot } from './arcade-api'
import type { ChallengeCommand } from '../games/arcade/engine'
import type { LiveRealtimeCredentials } from './live-realtime'

export type LiveAction = 'start' | 'pause' | 'resume' | 'lock' | 'reveal' | 'next' | 'end' | 'cancel' | 'ready' | 'unready' | 'surrender' | 'leave'
export type LiveChoice = number | boolean
export type LivePuzzleChoice = { pairs?: string[]; order?: number[]; values?: (number | null)[]; groups?: string[]; labels?: number[]; matches?: [number, number][]; answers?: { start: { row: number; col: number }; end: { row: number; col: number } }[] }
export type LivePuzzleType = 'matching' | 'scramble' | 'fill' | 'grouping' | 'ordering' | 'hotspot' | 'memory' | 'word-search'
export type LiveQuestionType = 'multiple-choice' | 'true-false' | 'image-quiz' | 'audio-quiz' | LivePuzzleType
export type LiveQuestion = {
  title: string; type: LiveQuestionType; prompt: string; seconds: number; options?: string[]; imageUrl?: string; imageAlt?: string; audioUrl?: string
  answer?: LiveChoice | LivePuzzleAnswer | null; explanation?: string; distractors?: string[]
  pairs?: { id: string; left: string; right?: string }[]; tokens?: string[]; sentence?: string
  groups?: { id: string; title: string; items?: string[] }[]; items?: string[]
  spots?: { id: string; label: string; x: number; y: number }[]
}
export type LivePuzzleAnswer =
  | { pairs: { left: string; right: string }[] }
  | { items: string[] }
  | { words: string[] }
  | { groups: { title: string; items: string[] }[] }
  | { labels: { point: number; label: string; x: number; y: number }[] }
export type LiveWordSearchCell = { row: number; col: number }
export type LivePresentation = {
  matchingRight?: { id: string; text: string }[]; fillBank?: string[]; groupItems?: { id: string; text: string }[]; hotspotLabels?: string[]
  memoryDeck?: { index: number; text: string }[]
  wordSearch?: { size: number; grid: string[][]; words: string[]; placements?: { word: string; cells: LiveWordSearchCell[] }[] }
}
export type LiveParticipant = { id: string; name: string; score: number; answered: boolean; is_me: boolean; rank?: number; ready?: boolean; completed?: number; finished?: boolean; lives?: number; eliminated?: boolean; contribution?: number; connected?: boolean; connection?: 'online' | 'idle' | 'disconnected' | 'unknown'; last_seen_ms?: number | null; idle_ms?: number | null }
export type LiveSnapshot = {
  id: string; pin: string; mode: 'live-quiz' | 'battle-private' | 'battle-public' | 'arcade-race' | 'battle-royale' | 'boss-raid'; ruleset: string; title: string; role: 'host' | 'participant'
  class_state?: { settled_round: number; target: number | null; damage: number } | null; practice_score?: number
  race?: ArcadeSnapshot | null; race_seconds?: number
  creator?: boolean; lobby_kind?: 'private' | 'open' | 'queue'; match_level?: MatchLevel; outcome?: { reason: string; winners: string[]; team_won?: boolean } | null; rematch_id?: string | null
  status: 'lobby' | 'countdown' | 'active' | 'paused' | 'finished' | 'cancelled' | 'expired'; round_phase: 'waiting' | 'answering' | 'locked' | 'revealed'
  round: number; count: number; sequence: number; server_now: number; deadline: number | null; remaining_ms: number | null; capacity: number
  question: LiveQuestion | null; presentation?: LivePresentation | null; participants: LiveParticipant[]; answered_count: number
  me: { id: string; answered: boolean; choice: LiveChoice | LivePuzzleChoice | string | null; result: { choice: LiveChoice | LivePuzzleChoice | string; correct: boolean; points: number; practice?: boolean; practice_points?: number } | null } | null
}
export type LiveTelemetryEvent = {
  event: 'snapshot_failed' | 'snapshot_recovered' | 'browser_offline' | 'browser_online' | 'page_hidden' | 'page_visible'
  reason?: string
  status_code?: number
  latency_ms?: number
  online?: boolean
  visibility?: string
  connection_type?: string
  detail?: Record<string, string | number | boolean | null>
}
export type LiveConnectionDiagnostics = {
  room: { id: string; mode: LiveSnapshot['mode']; status: LiveSnapshot['status']; sequence: number; server_now: number }
  thresholds: { online_ms: number; disconnected_ms: number }
  summary: { total: number; online: number; idle: number; disconnected: number; unknown: number; events: number }
  participants: Array<{ id: string; name: string; class_name: string | null; score: number; ready: boolean; last_seen_ms: number | null; idle_ms: number | null; connected: boolean; connection: 'online' | 'idle' | 'disconnected' | 'unknown' }>
  events: Array<{ id: number; event: string; reason: string | null; status_code: number | null; latency_ms: number | null; online: boolean | null; visibility: string | null; connection_type: string | null; detail: Record<string, unknown> | null; created_at: string | null; age_ms: number | null; participant: { id: string; name: string | null } | null }>
}
export type LiveMonitorParticipant = { id: string; name: string; class_name: string | null; score: number; ready: boolean; last_seen_ms: number | null; idle_ms: number | null; connected: boolean; connection: 'online' | 'idle' | 'disconnected' | 'unknown' }
export type LiveMonitorEvent = { id: number; event: string; reason: string | null; status_code: number | null; latency_ms: number | null; online: boolean | null; visibility: string | null; connection_type: string | null; detail: Record<string, unknown> | null; created_at: string | null; age_ms: number | null; participant: { id: string; name: string | null } | null }
export type LiveMonitorRoom = {
  id: string; pin: string; title: string; mode: LiveSnapshot['mode']; status: 'lobby' | 'countdown' | 'active' | 'paused' | 'finished' | 'cancelled' | 'expired'
  is_live: boolean; round: number; sequence: number; capacity: number; host: string | null; created_at: string | null; finished_at: string | null
  summary: { total: number; online: number; idle: number; disconnected: number; unknown: number }
  problem_count: number; problems: LiveMonitorParticipant[]; participants: LiveMonitorParticipant[]; events: LiveMonitorEvent[]
}
export type LiveRoomMonitor = {
  server_now: number; filter: 'active' | 'recent' | 'all'; thresholds: { online_ms: number; disconnected_ms: number }
  summary: { rooms: number; total: number; online: number; idle: number; disconnected: number; unknown: number }
  health: { ok: boolean; query_ms: number }
  rooms: LiveMonitorRoom[]
}
export type MyRace = { id: string; title: string; status: 'countdown' | 'active' | 'finished' }
export type LivePack = { id: string; title: string; version: number; visibility: string; is_locked?: boolean; count: number; compatible: boolean; unsupported: string[] }
export type LiveResults = { room: LiveSnapshot; records: { name: string; score: number; correct: number; answered: number; total: number; lives?: number; practice_score?: number; contribution?: number; rounds: { round: number; correct: boolean; points: number; answered: boolean }[] }[] }
export function liveReportPath(id?: string): string {
  const params = new URLSearchParams({ view: 'studio', section: 'reports', kind: 'live' })
  if (id) params.set('report', id)
  return '/?' + params.toString()
}
export type LiveReportStatus = 'lobby' | 'countdown' | 'active' | 'paused' | 'finished' | 'cancelled' | 'expired'
export type LiveReportRoom = {
  id: string; title: string; mode: LiveSnapshot['mode']; ruleset: string; status: LiveReportStatus
  is_live: boolean; is_host: boolean; host_name: string; archived_at?: string | null
  participant_count: number; student_count: number; question_count: number; top_score: number
  winner_names: string[]; class_names: string[]
  outcome: { reason: string; winners: string[]; team_won?: boolean } | null
  created_at: string | null; finished_at: string | null; expires_at: string | null
}
export type LiveReportParticipant = {
  id: string; name: string; class_name: string | null; account_source: string; account_role: string; is_student: boolean
  score: number; correct: number; answered: number; total: number; completed: number | null
  lives: number | null; practice_score: number | null; contribution: number | null
  is_winner: boolean; rank: number | null
  rounds: { round: number; answered: boolean; correct: boolean; points: number; practice_points: number }[]
}
export type LiveReportRoomDetail = {
  id: string; title: string; mode: LiveSnapshot['mode']; ruleset: string; status: LiveReportStatus
  is_live: boolean; is_host: boolean; host_name: string
  created_at: string | null; finished_at: string | null; expires_at: string | null
  question_count: number; current_round: number; participant_count: number; student_count: number
  class_names: string[]; top_score: number
  outcome: { reason: string; winners: string[]; team_won?: boolean } | null; winner_names: string[]
}
export type LiveReportDetail = { room: LiveReportRoomDetail; participants: LiveReportParticipant[] }
export type LiveReportMeta = { page: number; last_page: number; total: number; per_page: number; classes: string[] }
export type LiveReportFilters = { page?: number; status?: string; mode?: string; class_name?: string; q?: string; from?: string; to?: string }
export type MatchLevel = 'easy' | 'standard' | 'hard'
export type BattleChallenge = { id: string; title: string; creator: string; is_mine: boolean; level: MatchLevel; expires_at: string; pack_id: string; version: number; subject: string; count: number; types: string[]; seconds: number }
export type PublicLobby = { challenges: BattleChallenge[]; active: { id: string; kind: string } | null }
export type LiveMutation = { command_id: string; sequence: number; action: LiveAction } | { command_id: string; round: number; choice: LiveChoice | LivePuzzleChoice }
export type RaceMutation = { command_id: string; sequence: number; round: number; action: 'challenge'; command: ChallengeCommand }
type Data<T> = { data: T }
function packOptions(known = '', mode: LiveSnapshot['mode'] = 'live-quiz') {
  const query = new URLSearchParams({ mode, ...(known ? { pack: known } : {}) })
  return playApi.readLive<Data<LivePack[]> & { meta?: { max_capacity: number } }>('/packs?' + query)
}

export const liveApi = {
  packOptions,
  myRace: () => playApi.readLive<Data<MyRace | null>>('/my-race').then(value => value.data),
  realtime: (id: string) => playApi.readLive<Data<LiveRealtimeCredentials>>('/' + encodeURIComponent(id) + '/realtime').then(v => v.data),
  packs: (known = '', mode: LiveSnapshot['mode'] = 'live-quiz') => packOptions(known, mode).then(value => value.data),
  create: (body: { pack_id: string; version: number; capacity: number; command_id: string; mode?: LiveSnapshot['mode']; race_seconds?: number; lobby_kind?: 'open' | 'queue'; match_level?: MatchLevel }) => playApi.writeLive<Data<LiveSnapshot>>('', { mode: 'live-quiz', ...body }).then(v => v.data),
  join: (pin: string, commandId: string) => playApi.writeLive<Data<LiveSnapshot>>('/join', { pin, command_id: commandId }).then(v => v.data),
  snapshot: (id: string, sequence?: number) => playApi.readLiveSnapshot<Data<LiveSnapshot>>(id, sequence).then(v => v?.data ?? null),
  telemetry: (id: string, body: LiveTelemetryEvent) => playApi.writeLive<unknown>('/' + encodeURIComponent(id) + '/telemetry', body),
  diagnostics: (id: string) => playApi.readLive<Data<LiveConnectionDiagnostics>>('/' + encodeURIComponent(id) + '/diagnostics').then(v => v.data),
  monitor: (filter: 'active' | 'recent' | 'all') => playApi.readLive<Data<LiveRoomMonitor>>('/monitor?filter=' + filter).then(v => v.data),
  mutate: (id: string, body: LiveMutation) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + ('action' in body ? '/commands' : '/answers'), body).then(v => v.data),
  results: (id: string) => playApi.readLive<Data<LiveResults>>('/' + encodeURIComponent(id) + '/results').then(v => v.data),
  rematch: (id: string, commandId: string) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/rematch', { command_id: commandId }).then(v => v.data),
  raceCommand: (id: string, body: RaceMutation) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/race', body).then(v => v.data),
  setReportArchive: (id: string, archived: boolean) => playApi.writeLive<Data<null>>('/reports/' + encodeURIComponent(id) + '/archive', { archived }, 'PATCH'),
  deleteReport: (id: string) => playApi.writeLive<Data<null>>('/reports/' + encodeURIComponent(id), {}, 'DELETE'),
  reports: (filters: LiveReportFilters = {}) => {
    const query = new URLSearchParams()
    if (filters.page && filters.page > 1) query.set('page', String(filters.page))
    if (filters.status && filters.status !== 'all') query.set('status', filters.status)
    if (filters.mode) query.set('mode', filters.mode)
    if (filters.class_name) query.set('class_name', filters.class_name)
    if (filters.q) query.set('q', filters.q)
    if (filters.from) query.set('from', filters.from)
    if (filters.to) query.set('to', filters.to)
    return playApi.readLive<{ data: LiveReportRoom[]; meta: LiveReportMeta }>('/reports' + (query.toString() ? '?' + query.toString() : ''))
  },
  report: (id: string) => playApi.readLive<Data<LiveReportDetail>>('/reports/' + encodeURIComponent(id)).then(v => v.data),
  lobby: (pack = '', level = '') => playApi.readLive<Data<PublicLobby>>('/battle?' + new URLSearchParams({ ...(pack ? { pack } : {}), ...(level ? { level } : {}) })).then(v => v.data),
  acceptChallenge: (id: string, commandId: string) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/accept', { command_id: commandId }).then(v => v.data),
}
export function liveImageUrl(src: string): string { return src.startsWith('/api/') ? PLAY_API_BASE_URL + src : src }
