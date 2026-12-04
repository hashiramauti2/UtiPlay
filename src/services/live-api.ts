import { playApi, PLAY_API_BASE_URL } from './play-api'
import type { ArcadeSnapshot } from './arcade-api'
import type { ChallengeCommand } from '../games/arcade/engine'
import type { LiveRealtimeCredentials } from './live-realtime'

export type LiveAction = 'start' | 'pause' | 'resume' | 'lock' | 'reveal' | 'next' | 'end' | 'cancel' | 'ready' | 'unready' | 'surrender' | 'leave'
export type LiveChoice = number | boolean
export type LiveQuestion = { title: string; type: 'multiple-choice' | 'true-false' | 'image-quiz'; prompt: string; seconds: number; options?: string[]; imageUrl?: string; imageAlt?: string; answer?: LiveChoice; explanation?: string }
export type LiveParticipant = { id: string; name: string; score: number; answered: boolean; is_me: boolean; rank?: number; ready?: boolean; completed?: number; finished?: boolean; lives?: number; eliminated?: boolean; contribution?: number }
export type LiveSnapshot = {
  id: string; pin: string; mode: 'live-quiz' | 'battle-private' | 'battle-public' | 'arcade-race' | 'battle-royale' | 'boss-raid'; ruleset: string; title: string; role: 'host' | 'participant'
  class_state?: { settled_round: number; target: number | null; damage: number } | null; practice_score?: number
  race?: ArcadeSnapshot | null; race_seconds?: number
  creator?: boolean; lobby_kind?: 'private' | 'open' | 'queue'; match_level?: MatchLevel; outcome?: { reason: string; winners: string[]; team_won?: boolean } | null; rematch_id?: string | null
  status: 'lobby' | 'countdown' | 'active' | 'paused' | 'finished' | 'cancelled' | 'expired'; round_phase: 'waiting' | 'answering' | 'locked' | 'revealed'
  round: number; count: number; sequence: number; server_now: number; deadline: number | null; remaining_ms: number | null; capacity: number
  question: LiveQuestion | null; participants: LiveParticipant[]; answered_count: number
  me: { id: string; answered: boolean; choice: LiveChoice | null; result: { choice: LiveChoice; correct: boolean; points: number; practice?: boolean; practice_points?: number } | null } | null
}
export type MyRace = { id: string; title: string; status: 'countdown' | 'active' | 'finished' }
export type LivePack = { id: string; title: string; version: number; visibility: string; is_locked?: boolean; count: number; compatible: boolean; unsupported: string[] }
export type LiveResults = { room: LiveSnapshot; records: { name: string; score: number; correct: number; answered: number; total: number; lives?: number; practice_score?: number; contribution?: number; rounds: { round: number; correct: boolean; points: number; answered: boolean }[] }[] }
export type MatchLevel = 'easy' | 'standard' | 'hard'
export type BattleChallenge = { id: string; title: string; creator: string; is_mine: boolean; level: MatchLevel; expires_at: string; pack_id: string; version: number; subject: string; count: number; types: string[]; seconds: number }
export type PublicLobby = { challenges: BattleChallenge[]; active: { id: string; kind: string } | null }
export type LiveMutation = { command_id: string; sequence: number; action: LiveAction } | { command_id: string; round: number; choice: LiveChoice }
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
  snapshot: (id: string, sequence?: number) => playApi.readLive<Data<LiveSnapshot> | null>('/' + encodeURIComponent(id) + '/snapshot' + (sequence === undefined ? '' : '?after_sequence=' + sequence), true).then(v => v?.data ?? null),
  mutate: (id: string, body: LiveMutation) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + ('action' in body ? '/commands' : '/answers'), body).then(v => v.data),
  results: (id: string) => playApi.readLive<Data<LiveResults>>('/' + encodeURIComponent(id) + '/results').then(v => v.data),
  rematch: (id: string, commandId: string) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/rematch', { command_id: commandId }).then(v => v.data),
  raceCommand: (id: string, body: RaceMutation) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/race', body).then(v => v.data),
  lobby: (pack = '', level = '') => playApi.readLive<Data<PublicLobby>>('/battle?' + new URLSearchParams({ ...(pack ? { pack } : {}), ...(level ? { level } : {}) })).then(v => v.data),
  acceptChallenge: (id: string, commandId: string) => playApi.writeLive<Data<LiveSnapshot>>('/' + encodeURIComponent(id) + '/accept', { command_id: commandId }).then(v => v.data),
}
export function liveImageUrl(src: string): string { return src.startsWith('/api/') ? PLAY_API_BASE_URL + src : src }
