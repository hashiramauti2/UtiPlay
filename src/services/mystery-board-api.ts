import { playApi, PLAY_API_BASE_URL, PlayApiError } from './play-api'

export type MysteryBoardDifficultyCounts = Record<'easy' | 'medium' | 'hard', number>

export type MysteryBoardTopicSummary = {
  name: string
  count: number
  difficulty_counts?: MysteryBoardDifficultyCounts
}

export type MysteryBoardBank = {
  id: string
  title: string
  subject: string
  published_version: number
  visibility: 'private' | 'public'
  is_owner: boolean
  total_questions: number
  pg_count: number
  difficulty_counts: MysteryBoardDifficultyCounts
  topics: MysteryBoardTopicSummary[]
}

export type DirectoryClass = {
  id: string
  name: string
  level: string | null
  year_name: string | null
  students_count: number
}

export type DirectoryStudent = {
  id: string
  name: string
  nis: string | null
  nisn: string | null
  gender: string | null
  identity_mapping?: { status: 'verified' | 'unmapped' | 'ambiguous' | 'not_seen' } | null
}

export type DirectoryClassesPayload = {
  configured: boolean
  synced_at: string | null
  revision: number | null
  classes: DirectoryClass[]
}

export type MysteryBoardTeamMemberInput = {
  id?: string | null
  name: string
}

export type MysteryBoardTeamInput = {
  name: string
  color_key?: string | null
  members: MysteryBoardTeamMemberInput[]
}

export type MysteryBoardConfigInput = {
  team_count: number
  tiles_per_team: number
  rounds: 1 | 2
  risk: 'easy' | 'medium'
  bombs_per_team: number
  points_per_question: number
  wrong_penalty: number
  seconds_per_question: number
  timing_mode: 'question' | 'fixed'
  prefer_hard_bombs: boolean
  topic_filter: string | null
  prize_name?: string | null
}

export type MysteryBoardStakes = {
  normal_correct: number
  normal_miss: number
  bomb_keep_correct: number
  bomb_thrown_correct: number
  bomb_miss: number
}

export type MysteryBoardPreset = {
  id: string
  title: string
  bank_id: string | null
  config: MysteryBoardConfigInput
  easy_target: number | null
}

export type MysteryBoardMatchPayload = {
  request_id?: string
  title: string
  class_name: string | null
  classroom_id: string | null
  source_type: 'bank' | 'demo'
  bank_id: string | null
  config: MysteryBoardConfigInput
  teams: MysteryBoardTeamInput[]
}

export type MysteryBoardMatchSummary = {
  id: string
  title: string
  class_name: string | null
  source_type: 'bank' | 'demo'
  bank: { id: string | null; title: string; subject: string; version: number | null } | null
  status: 'ready' | 'active' | 'paused' | 'finished' | 'cancelled'
  phase: string
  round: number
  rounds?: 1 | 2
  risk?: 'easy' | 'medium'
  sequence: number
  team_count: number
  total_tiles: number
  turns_played: number
  winner_names: string[]
  tie_resolution: string | null
  created_at: string | null
  updated_at: string | null
  started_at: string | null
  finished_at: string | null
}

export type MysteryBoardTileSnapshot = {
  id: number
  number: number
  round: number
  opened: boolean
  owner_team: number | null
  thrown_to_team: number | null
  kind: 'normal' | 'bomb' | null
  points_delta: number | null
  prize_name?: string
}

export type MysteryBoardActiveQuestion = {
  id: string
  prompt: string
  options: string[]
  seconds: number
  topic: string
  difficulty: 'easy' | 'medium' | 'hard'
  image_id: string | null
  image_alt: string
  image_url: string | null
}

export type MysteryBoardTurnRecord = {
  seq: number
  round: number
  picker_team: number
  answering_team: number
  thrown_from?: number | null
  player_name: string | null
  player_id: string | null
  tile_id: number | null
  tile_number: number | null
  kind: 'normal' | 'bomb' | 'sudden-death'
  was_bomb: boolean
  prize?: { name: string; awarded: boolean }
  points_delta: number
  is_correct: boolean
  timed_out: boolean
  remaining_ms: number
  question_id: string
  prompt: string
  options: string[]
  chosen_index: number | null
  answer: number
  explanation: string | null
  image_id: string | null
  image_url?: string | null
}

export type MysteryBoardStanding = {
  index: number
  team: { index: number; name: string; color_key?: string | null; members?: MysteryBoardTeamMemberInput[] }
  score: number
  correct_time_ms: number
  sd_time_ms: number
  sd_cycle_time_ms?: number
  rank: number
  wins_by: 'score' | 'sudden-death-time' | 'total-time' | 'shared' | 'incomplete' | 'tie'
}

export type MysteryBoardSnapshot = {
  id: string
  title: string
  class_name: string | null
  classroom_id: string | null
  source_type: 'bank' | 'demo'
  bank: { id: string | null; title: string; subject: string; version: number | null } | null
  status: 'ready' | 'active' | 'paused' | 'finished' | 'cancelled'
  phase:
    | 'setup'
    | 'pick'
    | 'bomb_choice'
    | 'question'
    | 'result'
    | 'sudden_death_intro'
    | 'sudden_death_question'
    | 'sudden_death_result'
    | 'ceremony'
    | 'finished'
  sequence: number
  server_now: number
  deadline_ms: number | null
  remaining_ms: number | null
  round: number
  config: MysteryBoardConfigInput
  stakes: MysteryBoardStakes
  teams: MysteryBoardTeamInput[]
  scores: number[]
  throws_left: number[]
  correct_time_ms: number[]
  sd_correct_time_ms: number[]
  sd_cycle_time_ms?: number[]
  current_turn_index: number
  active_tile_id: number | null
  active_answering_team: number | null
  active_was_bomb: boolean
  active_bomb_thrown: boolean
  active_player_name: string | null
  reserve_remaining: number
  round2_bomb_count: number
  sd_tied_teams: number[]
  sd_cycle_queue: number[]
  sd_cycle_cursor: number
  tie_resolution: string | null
  bomb_difficulty: { requested_hard: number; hard_assigned: number; fallback_assigned: number } | null
  tiles: MysteryBoardTileSnapshot[]
  active_question: MysteryBoardActiveQuestion | null
  last_result: MysteryBoardTurnRecord | null
  history: MysteryBoardTurnRecord[]
  standings: MysteryBoardStanding[]
  started_at: string | null
  finished_at: string | null
  created_at: string | null
  updated_at: string | null
  expires_at: string | null
}

export type MysteryBoardStudentReportRow = {
  player_id: string | null
  player_name: string
  team_index: number
  team_name: string
  turns: number
  correct: number
  wrong: number
  timeout: number
  net_points: number
  total_correct_time_ms: number
}

export type MysteryBoardReport = {
  match: {
    id: string
    title: string
    class_name: string | null
    source_type: 'bank' | 'demo'
    status: string
    tie_resolution: string | null
    bank: { id: string | null; title: string; subject: string; version: number | null } | null
    started_at: string | null
    finished_at: string | null
  }
  summary: {
    total_turns: number
    normal_turns: number
    bomb_turns: number
    sd_turns: number
    correct_count: number
    accuracy_pct: number
  }
  standings: MysteryBoardStanding[]
  students: MysteryBoardStudentReportRow[]
  history: MysteryBoardTurnRecord[]
}

export type MysteryBoardCommandInput = {
  command_id: string
  sequence: number
  action:
    | 'start'
    | 'draw'
    | 'bomb_choice'
    | 'answer'
    | 'next_round'
    | 'open_sudden_death'
    | 'pause'
    | 'resume'
    | 'finish_ceremony'
    | 'end'
  tile_id?: number
  target_team?: number
  choice?: number | null
  timed_out?: boolean
}

export function mysteryBoardError(error: unknown): string {
  if (error instanceof PlayApiError && error.details) {
    const messages = Object.values(error.details).flat().slice(0, 4)
    if (messages.length > 0) return messages.join(' ')
  }
  return error instanceof Error ? error.message : 'Permintaan Mystery Board belum dapat diproses.'
}

type Data<T> = { data: T }
const seg = encodeURIComponent

export const mysteryBoardApi = {
  banks: () => playApi.readMysteryBoard<Data<MysteryBoardBank[]>>('/banks').then((r) => r.data),
  presets: () => playApi.readMysteryBoard<Data<MysteryBoardPreset[]>>('/presets').then((r) => r.data),
  preset: (id: string) => playApi.readMysteryBoard<Data<MysteryBoardPreset>>(`/presets/${seg(id)}`).then((r) => r.data),
  createPreset: (preset: MysteryBoardPreset) =>
    playApi.writeMysteryBoard<Data<MysteryBoardPreset>>('/presets', preset).then((r) => r.data),
  updatePreset: (preset: MysteryBoardPreset) =>
    playApi.writeMysteryBoard<Data<MysteryBoardPreset>>(`/presets/${seg(preset.id)}`, preset, 'PUT').then((r) => r.data),
  removePreset: (id: string) => playApi.writeMysteryBoard<void>(`/presets/${seg(id)}`, {}, 'DELETE'),
  matches: (filters?: { status?: string; q?: string }) => {
    const params = new URLSearchParams()
    if (filters?.status && filters.status !== 'all') params.set('status', filters.status)
    if (filters?.q?.trim()) params.set('q', filters.q.trim())
    const qs = params.toString()
    return playApi.readMysteryBoard<Data<MysteryBoardMatchSummary[]>>(`/matches${qs ? `?${qs}` : ''}`).then((r) => r.data)
  },
  get: (id: string) => playApi.readMysteryBoard<Data<MysteryBoardSnapshot>>(`/matches/${seg(id)}`).then((r) => r.data),
  create: (body: MysteryBoardMatchPayload) => playApi.writeMysteryBoard<Data<MysteryBoardSnapshot>>('/matches', body, 'POST').then((r) => r.data),
  update: (id: string, body: MysteryBoardMatchPayload) =>
    playApi.writeMysteryBoard<Data<MysteryBoardSnapshot>>(`/matches/${seg(id)}`, body, 'PUT').then((r) => r.data),
  remove: (id: string) => playApi.writeMysteryBoard<void>(`/matches/${seg(id)}`, {}, 'DELETE'),
  duplicate: (id: string) => playApi.writeMysteryBoard<Data<MysteryBoardSnapshot>>(`/matches/${seg(id)}/duplicate`, {}, 'POST').then((r) => r.data),
  reset: (id: string) => playApi.writeMysteryBoard<Data<MysteryBoardSnapshot>>(`/matches/${seg(id)}/reset`, {}, 'POST').then((r) => r.data),
  command: (id: string, body: MysteryBoardCommandInput) =>
    playApi.writeMysteryBoard<Data<MysteryBoardSnapshot>>(`/matches/${seg(id)}/commands`, body, 'POST').then((r) => r.data),
  report: (id: string) => playApi.readMysteryBoard<Data<MysteryBoardReport>>(`/matches/${seg(id)}/report`).then((r) => r.data),
  reportCsvUrl: (id: string) => `${PLAY_API_BASE_URL}/api/v1/utiplay/mystery-board/matches/${seg(id)}/report?format=csv`,
  mediaUrl: (path: string | null | undefined) => (path ? `${PLAY_API_BASE_URL}${path}` : null),
  directoryClasses: () => playApi.readDirectory<Data<DirectoryClassesPayload>>('/classes').then((r) => r.data),
  directoryStudents: (classId: string) =>
    playApi
      .readDirectory<Data<{ classroom: DirectoryClass; students: DirectoryStudent[] }>>(`/classes/${seg(classId)}/students`)
      .then((r) => r.data),
  directorySync: () =>
    playApi
      .writeDirectory<Data<{ school_id: string; revision: number; classes_count: number; students_count: number; skipped: boolean }>>('/sync', {})
      .then((r) => r.data),
}
