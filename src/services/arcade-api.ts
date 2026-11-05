import { playApi } from './play-api'
import type { ArcadePack, ArcadeQuestion, ArcadeRun, ChallengeCommand, QuestionType, RoundResult } from '../games/arcade/engine'
import type { Puzzle } from '../games/word-search/engine'
import type { ArcadeCover } from '../games/arcade/covers'
import type { ArcadeFlow } from '../games/arcade/content'

export type ArcadeVisibility = 'private' | 'unlisted' | 'public'
export type ArcadeCloudPack = ArcadePack & { subject: string; visibility: ArcadeVisibility; status: 'draft' | 'published' | 'archived'; published_version: number | null; questions_count: number }
export type ArcadeCloudSummary = Omit<ArcadeCloudPack, 'questions'>
export type ArcadeCatalogPack = { id: string; title: string; description: string; subject: string; version: number; questions_count: number; types: QuestionType[]; ruleset: string; cover?: ArcadeCover | null; flow?: ArcadeFlow | null }
export type ArcadePresentation = {
  fillBank?: string[]
  groupItems?: { id: string; text: string; groupId: string }[]
  matchingRight?: { id: string; text: string; matched: boolean }[]
}
export type ArcadeSnapshot = {
  id: string; pack_id: string; title: string; version: number; ruleset: string; sequence: number
  index: number; count: number; phase: 'ready' | 'playing' | 'round-result' | 'finished' | 'expired'
  server_now: number; deadline: number | null; remaining_ms: number; score: number; active_ms?: number | null; results: RoundResult[]; feedback: string
  question: ArcadeQuestion; units: number; puzzle: Puzzle | null; deck: ArcadeRun['decks'][number]; order: number[]
  presentation: ArcadePresentation; found: string[]; opened: number[]; revealUntil: number | null; arrangement: number[]; fill: (number | null)[]; hintUsed: boolean
  streak?: number; charges?: number; powerUpsUsed?: number; roundPowerUpsUsed?: number
  record?: { previous_top_score: number | null; previous_best_score: number | null; new_top_score: boolean; new_personal_best: boolean } | null
  wordHint?: ArcadeRun['wordHint']; peekUntil?: number | null; eliminatedChoices?: number[]
  flow?: ArcadeFlow | null; autoAdvanceAt?: number | null; bonus_ms?: number; timer_seconds?: number | null; solution?: ArcadeQuestion | null; review?: ArcadeQuestion[]
}
export type ArcadeLeaderboard = { version: number; ruleset: string; entries: { rank: number; name: string; class_name?: string | null; score: number; active_ms?: number | null; is_me: boolean }[]; me: { rank: number; score: number; active_ms?: number | null; gap: number | null } | null }

export type ArcadeHistoryStatus = 'finished' | 'ongoing' | 'expired'
export type ArcadeHistoryEntry = {
  id: string; pack_id: string; title: string; subject: string; mode: ArcadeFlow['mode']; version: number; status: ArcadeHistoryStatus
  score: number; questions_count: number; settled_questions: number; completed_questions: number; incorrect_questions: number; timed_out_questions: number
  created_at: string; finished_at: string | null
}
export type ArcadeHistoryResponse = {
  data: ArcadeHistoryEntry[]
  summary: { total: number; finished: number; ongoing: number; expired: number }
  meta: { page: number; last_page: number; total: number; per_page: number }
}
type Data<T> = { data: T }
const pathId = (value: string) => encodeURIComponent(value)
export type ArcadeSpeechOptions = {
  enabled: boolean; max_characters: number; voices: { id: string; label: string }[]
  usage: Record<'day' | 'month' | 'account_day', { used: number; limit: number; remaining: number }>
}
export type ArcadeSpeechAudio = { id: string; audioUrl: string; text: string; voice: string; characters: number; bytes: number; reused: boolean }
export const arcadeApi = {
  speechOptions: () => playApi.readArcade<Data<ArcadeSpeechOptions>>('/tts').then(value => value.data),
  speech: (text: string, voice: string) => playApi.writeArcade<Data<ArcadeSpeechAudio>>('/tts', { text, voice }, 'POST', 35_000).then(value => value.data),
  speechDetails: (id: string) => playApi.readArcade<Data<ArcadeSpeechAudio>>('/audio/' + pathId(id) + '/details').then(value => value.data),
  history: (page = 1, mode = '', status = '', search = '') => playApi.readArcade<ArcadeHistoryResponse>('/runs?' + new URLSearchParams({ page: String(page), mode, status, search })),
  catalog: (page = 1, subject = '', search = '', mode = '') => playApi.readArcade<Data<ArcadeCatalogPack[]> & { meta: { page: number; last_page: number; total: number; subjects: string[] } }>('/catalog?' + new URLSearchParams({ page: String(page), subject, search, mode })),
  catalogPack: (id: string) => playApi.readArcade<Data<ArcadeCatalogPack>>('/catalog/' + pathId(id)).then((v) => v.data),
  leaderboard: (id: string, version?: number) => playApi.readArcade<Data<ArcadeLeaderboard>>('/catalog/' + pathId(id) + '/leaderboard' + (version ? '?version=' + version : '')).then((v) => v.data),
  packs: () => playApi.readArcade<Data<ArcadeCloudSummary[]>>('/packs').then((v) => v.data),
  pack: (id: string) => playApi.readArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id)).then((v) => v.data),
  save: (id: string | null, pack: ArcadePack, subject: string, visibility: ArcadeVisibility, revision?: number) =>
    playApi.writeArcade<Data<ArcadeCloudPack>>('/packs' + (id ? '/' + pathId(id) : ''), { title: pack.title, description: pack.description, cover: pack.cover ?? null, flow: pack.flow ?? null, questions: pack.questions, subject, visibility, ...(id ? { revision } : {}) }, id ? 'PUT' : 'POST').then((v) => v.data),
  publish: (id: string, revision: number) => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/publish', { revision }).then((v) => v.data),
  archive: (id: string) => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/archive', {}).then((v) => v.data),
  archiveMany: (ids: string[]) => playApi.writeArcade<Data<{ archived_ids: string[]; changed_count: number }>>('/packs/archive', { ids }).then(value => value.data),
  createRun: (id: string, requestId: string, version?: number) => playApi.writeArcade<Data<ArcadeSnapshot>>('/catalog/' + pathId(id) + '/runs', { request_id: requestId, version }).then((v) => v.data),
  snapshot: (id: string) => playApi.readArcade<Data<ArcadeSnapshot>>('/runs/' + pathId(id)).then((v) => v.data),
  command: (run: ArcadeSnapshot, action: 'start' | 'next' | 'challenge', commandId: string, command?: ChallengeCommand) =>
    playApi.writeArcade<Data<ArcadeSnapshot>>('/runs/' + pathId(run.id) + '/commands', { command_id: commandId, sequence: run.sequence, round: run.index, action, ...(command ? { command } : {}) }).then((v) => v.data),
}
