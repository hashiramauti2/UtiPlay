import { playApi } from './play-api'
import type { ArcadeFlow, QuestionType } from '../games/arcade/content'

export type ActivityStatus = 'online' | 'idle' | 'disconnected' | 'ended'
export type ActivityFailureKind = 'network' | 'timeout' | 'server' | 'rate_limit' | 'auth' | 'client' | 'offline'

export type ArcadeActivityProgress = {
  phase: 'ready' | 'playing' | 'paused' | 'round-result' | 'finished' | 'expired' | 'abandoned'
  pack_id?: string | null
  pack_title: string
  flow?: ArcadeFlow['mode'] | null
  question_number: number | null
  question_total: number
  question_title: string | null
  question_type: QuestionType | null
  settled: number
  score?: number | null
  correct?: number | null
  incorrect?: number | null
  timed_out?: number | null
}

export type ActivityFailure = {
  kind: ActivityFailureKind
  status: number | null
  endpoint: string
  latency_ms: number
  retry_count: number
}

export type PresenceHeartbeat = {
  session_key: string
  game: string
  context?: string | null
  mode?: string | null
  progress?: ArcadeActivityProgress | null
  event?: 'start' | 'heartbeat' | 'browser_online' | 'page_hidden' | 'page_visible'
  recovered?: boolean
  latency_ms?: number | null
  online?: boolean
  visibility?: string | null
  connection_type?: string | null
  effective_type?: string | null
  rtt_ms?: number | null
  downlink_kbps?: number | null
  failures?: ActivityFailure[]
}

export type ActivitySession = {
  id: string
  user_public_id?: string | null
  name: string | null
  class_name: string | null
  game: string
  context: string | null
  mode: string | null
  progress?: ArcadeActivityProgress | null
  status: ActivityStatus
  progress_source?: 'server' | null
  idle_ms: number
  latency_ms: number | null
  online: boolean | null
  visibility: string | null
  connection_type: string | null
  effective_type: string | null
  rtt_ms: number | null
  downlink_kbps: number | null
  started_at: string | null
  last_seen_at: string | null
  ended_at: string | null
  error_count: number
}

export type ActivityEvent = {
  id: number
  name: string | null
  class_name: string | null
  game: string
  context: string | null
  event: string
  kind: string | null
  reason: string | null
  endpoint: string | null
  status_code: number | null
  latency_ms: number | null
  retry_count: number | null
  age_ms: number | null
  created_at: string | null
}

export type ActivityRecentRun = {
  id: string
  name: string | null
  class_name: string | null
  pack_id: string
  pack_title: string
  mode: string | null
  kind: 'main' | 'remedial'
  score: number
  correct_count: number
  questions_total: number
  active_ms: number | null
  finished_at: string | null
}

export type ActivityMonitor = {
  server_now: number
  filter: 'active' | 'recent' | 'all'
  scope?: { pack_id: string | null; session_key: string | null }
  thresholds: { online_ms: number; disconnected_ms: number }
  summary: { sessions: number; online: number; idle: number; disconnected: number; ended: number }
  diagnosis: Record<ActivityFailureKind | 'offline', number>
  games: Array<{ game: string; sessions: number; online: number; idle: number; disconnected: number; ended: number }>
  sessions: ActivitySession[]
  events: ActivityEvent[]
  recent_runs?: ActivityRecentRun[]
  health: { ok: boolean; query_ms: number }
  migration_pending?: boolean
}

export async function sendPresence(body: PresenceHeartbeat) {
  const payload = await playApi.reportPresence<{ data: { server_now: number; online_ms: number; disconnected_ms: number } }>(body)
  return payload.data
}

export async function fetchActivityMonitor(filter: 'active' | 'recent' | 'all', scope: { packId?: string; sessionKey?: string } = {}) {
  const params = new URLSearchParams({ filter })
  if (scope.packId) params.set('pack', scope.packId)
  if (scope.sessionKey) params.set('session', scope.sessionKey)
  const payload = await playApi.readActivity<{ data: ActivityMonitor }>('/monitor?' + params.toString())
  return payload.data
}

export async function createTelegramLink() {
  const payload = await playApi.writeTelegram<{ data: { url: string; expires_in: number } }>('/link')
  return payload.data
}

export type TelegramConnectionStatus = { configured: boolean; connected: boolean }

export async function fetchTelegramStatus() {
  const payload = await playApi.readTelegram<{ data: TelegramConnectionStatus }>('/status')
  return payload.data
}
