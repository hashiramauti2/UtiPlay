import { playApi, PLAY_API_BASE_URL, PlayApiError } from './play-api'
import type { LiveRealtimeCredentials } from './live-realtime'

export function competitionError(error: unknown): string {
  return error instanceof PlayApiError && error.details ? Object.values(error.details).flat().slice(0, 5).join(' ') : error instanceof Error ? error.message : 'Permintaan belum dapat diproses.'
}
export const QUESTION_TEMPLATE_URL = '/templates/template-impor-soal-utiplay-v1.xlsx'

export type BankQuestion = { id: string; type: 'multiple-choice' | 'true-false'; prompt: string; options: string[]; answer: number; seconds: number; topic: string; difficulty: 'easy' | 'medium' | 'hard'; image_id?: string | null; image_alt?: string; explanation?: string }
export type QuestionBankVisibility = 'private' | 'public'
export type QuestionBankSummary = { id: string; archived_at?: string | null; title: string; subject: string; revision: number; published_version: number | null; questions_count: number; requires_login?: boolean; published_requires_login?: boolean; visibility?: QuestionBankVisibility; published_visibility?: QuestionBankVisibility }
export type QuestionBank = QuestionBankSummary & { questions: BankQuestion[] }
export type TournamentRoster = { name: string; class_name: string; code: string }
export type BankCycleStatus = { version: number; number: number; total: number; remaining: number }
export type TournamentScheduleStatus = 'always' | 'scheduled' | 'open' | 'closed'
export type TournamentSchedule = { opens_at: string | null; starts_at: string | null; closes_at: string | null; status: TournamentScheduleStatus; server_now: number }
export type TournamentScheduleInput = { opens_at: string | null; starts_at: string | null; closes_at: string | null }
export type TournamentSetup = { request_id: string; bank_id: string; version: number; title: string; capacity: number; questions_per_round: number; reserve_count: number; round_limit: number | null; identity_mode: 'guest' | 'roster' | 'account'; roster_limit: number; roster: TournamentRoster[]; presentation?: { reading_seconds?: number; display_mode: 'projector' | 'devices'; speed_scoring?: boolean }; use_bank_cycle?: boolean; opens_at?: string | null; starts_at?: string | null; closes_at?: string | null }
export type TournamentParticipant = { id: string; name: string; class_name: string; character_id?: string | null; joined: boolean; ready: boolean; revoked: boolean; connected: boolean }
export type TournamentRanking = { id: string; name: string; class_name: string; character_id?: string | null; score: number; tie_score: number; rank: number }
export type TournamentSnapshot = {
  can_change_display?: boolean;
  bank_cycle?: { bank_id: string; number: number; total: number; remaining: number } | null;
  schedule?: TournamentSchedule | null; can_edit_schedule?: boolean;
  id: string; pin: string; title: string; role: 'host' | 'participant' | 'projection'; status: 'lobby' | 'active' | 'paused' | 'finished' | 'expired'; phase: 'waiting' | 'reading' | 'countdown' | 'answering' | 'locked' | 'revealed' | 'between-rounds' | 'finished'; sequence: number; control_sequence: number; server_now: number; deadline: number | null; remaining_ms: number | null;
  round: number; index: number; count: number; kind: 'main' | 'tie' | null; remaining_questions: number; reserve_count: number; capacity: number; questions_per_round: number; identity_mode: 'guest' | 'roster' | 'account'; result_state: 'provisional' | 'final'; result_revision: number;
  joined_count: number; expected_count: number; ready_count: number; answered_count: number; question: (Omit<BankQuestion, 'answer' | 'explanation' | 'image_id'> & { image_url: string | null }) | null;
  presentation?: { reading_seconds?: number; display_mode: 'projector' | 'devices'; total_questions?: number; speed_scoring?: boolean } | null; reveal?: { answer: number; explanation: string; counts: number[]; blank: number; total: number; void: boolean } | null;
  ranking: TournamentRanking[]; participants: TournamentParticipant[]; me: { id: string; name: string; class_name: string; character_id?: string | null; ready: boolean; answered: boolean; choice: number | null; can_answer: boolean } | null
}
export type TournamentCommand = { command_id: string; sequence: number; action: string; display_mode?: 'projector' | 'devices'; reason?: string; confirm_unready?: boolean; question_id?: string; answer?: number; participants?: string[]; count?: number; participant_id?: string; code?: string; opens_at?: string | null; starts_at?: string | null; closes_at?: string | null }
export type TournamentInfo = { id: string; title: string; identity_mode: 'guest' | 'roster' | 'account'; status: string; characters?: boolean; schedule?: TournamentSchedule | null }
export type TournamentResults = { records: { id: string; name: string; class_name: string; character_id?: string | null; score: number; tie_score: number; revoked: boolean; rank?: number | null; correct?: number; wrong?: number; blank?: number; void?: number; round_scores: Record<string, number>; answers: Record<string, { choice: number; round: number; kind: string; received_at: number }> }[]; questions: (BankQuestion & { round?: number; kind?: 'main' | 'tie'; correction?: { void: boolean; answer: number; reason: string } })[]; result_state: string; result_revision: number; role?: 'host' | 'participant'; event?: TournamentReportEvent }
export type TournamentReportEvent = { id: string; title: string; status: string; created_at: string; bank: { id: string; title: string; version: number } }
export type TournamentReportSummary = TournamentReportEvent & { archived_at?: string | null; result_state: string; result_revision: number; participants_count: number; questions_count: number }
export type TournamentHostReport = TournamentResults & { role: 'host'; event: TournamentReportEvent }
export type TournamentHistoryEvent = { id: string; title: string; pin: string; status: string; result_state: string; result_revision: number; created_at: string; version: number; participants_count: number }

type Data<T> = { data: T }
const segment = encodeURIComponent
export const competitionApi = {
  realtime: (id: string, projection = false) => playApi.readCompetition<Data<LiveRealtimeCredentials>>('/tournaments/' + segment(id) + '/realtime' + (projection ? '?projection=1' : '')).then(v => v.data),
  capabilities: () => playApi.readCompetition<Data<{ enabled: boolean; capacity: number; bank_limit: number; account_join?: boolean; presentation?: boolean; bank_cycles?: boolean; question_intro?: boolean; schedule?: boolean }>>('/tournaments/capabilities').then(v => v.data),
  cycle: (id: string) => playApi.readCompetition<Data<BankCycleStatus>>('/question-banks/' + segment(id) + '/cycle').then(v => v.data),
  banks: (archived = false) => playApi.readCompetition<Data<QuestionBankSummary[]>>('/question-banks' + (archived ? '?archived=1' : '')).then(v => v.data),
  setBankArchive: (id: string, archived: boolean) => playApi.writeCompetition<Data<QuestionBank>>('/question-banks/' + segment(id) + '/archive', { archived }, 'PATCH').then(v => v.data),
  deleteBank: (id: string) => playApi.writeCompetition<Data<null>>('/question-banks/' + segment(id), {}, 'DELETE'),
  setReportArchive: (id: string, archived: boolean) => playApi.writeCompetition<Data<null>>('/tournaments/reports/' + segment(id) + '/archive', { archived }, 'PATCH'),
  deleteReport: (id: string) => playApi.writeCompetition<Data<null>>('/tournaments/reports/' + segment(id), {}, 'DELETE'),
  history: (id: string, before?: number) => playApi.readCompetition<Data<{ events: TournamentHistoryEvent[]; next_before: number | null }>>('/question-banks/' + segment(id) + '/history' + (before ? '?before=' + before : '')).then(v => v.data),
  reports: (filters: { q?: string; bank?: string; status?: string; before?: number }) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== undefined && value !== '').map(([key, value]) => [key, String(value)]))
    return playApi.readCompetition<Data<{ events: TournamentReportSummary[]; next_before: number | null }>>('/tournaments/reports?' + params).then(value => value.data)
  },
  bank: (id: string) => playApi.readCompetition<Data<QuestionBank>>('/question-banks/' + segment(id)).then(v => v.data),
  save: (id: string | null, body: { title: string; subject: string; revision?: number; request_id: string; questions: BankQuestion[]; requires_login?: boolean; visibility?: QuestionBankVisibility }) => playApi.writeCompetition<Data<QuestionBank>>('/question-banks' + (id ? '/' + segment(id) : ''), body, id ? 'PUT' : 'POST').then(v => v.data),
  publish: (bank: QuestionBank) => playApi.writeCompetition<Data<QuestionBank>>('/question-banks/' + segment(bank.id) + '/publish', { revision: bank.revision, reviewed: true }).then(v => v.data),
  upload: (file: File, requestId: string) => { const form = new FormData(); form.set('image', file); form.set('request_id', requestId); return playApi.writeCompetition<Data<{ id: string; bytes: number }>>('/question-banks/assets', form).then(v => v.data) },
  events: () => playApi.readCompetition<Data<{ id: string; title: string; pin: string; status: string }[]>>('/tournaments').then(v => v.data),
  create: (body: TournamentSetup) => playApi.writeCompetition<Data<TournamentSnapshot>>('/tournaments', body).then(v => v.data),
  info: (pin: string) => playApi.readCompetition<Data<TournamentInfo>>('/tournaments/join/' + segment(pin)).then(v => v.data),
  join: (pin: string, fields: { name?: string; class_name?: string; code?: string; takeover?: boolean; character_id?: string }) => playApi.writeCompetition<Data<TournamentSnapshot>>('/tournaments/join', { pin, ...fields }).then(v => v.data),
  snapshot: (id: string, projection = false) => playApi.readCompetition<Data<TournamentSnapshot>>('/tournaments/' + segment(id) + '/snapshot' + (projection ? '?projection=1' : '')).then(v => v.data),
  command: (id: string, body: TournamentCommand) => playApi.writeCompetition<Data<TournamentSnapshot>>('/tournaments/' + segment(id) + '/commands', body).then(v => v.data),
  ready: (id: string, ready: boolean) => playApi.writeCompetition<Data<TournamentSnapshot>>('/tournaments/' + segment(id) + '/ready', { ready }).then(v => v.data),
  answer: (id: string, body: { command_id: string; round: number; index: number; choice: number }) => playApi.writeCompetition<Data<TournamentSnapshot>>('/tournaments/' + segment(id) + '/answers', body).then(v => v.data),
  results: (id: string) => playApi.readCompetition<Data<TournamentResults>>('/tournaments/' + segment(id) + '/results').then(v => v.data),
}
export const competitionMedia = (url: string) => PLAY_API_BASE_URL + url
export const competitionCsvUrl = (id: string) => PLAY_API_BASE_URL + '/api/v1/utiplay/tournaments/' + segment(id) + '/results?format=csv'
export function tournamentReportPath(id?: string, bankId?: string) {
  const params = new URLSearchParams({ view: 'studio', section: 'reports' })
  if (id) params.set('report', id)
  if (bankId) params.set('bank', bankId)
  return '/?' + params
}
