import type { ArcadeQuestionDraft } from '../studio/arcade-draft'
import { playApi } from './play-api'
import type { ArcadePack, ArcadeQuestion, ArcadeRun, ChallengeCommand, QuestionType, RoundResult } from '../games/arcade/engine'
import type { Puzzle } from '../games/word-search/engine'
import type { ArcadeCover } from '../games/arcade/covers'
import type { ArcadeFlow, ArcadeAssessmentConfig, ArcadeAssessmentReview } from '../games/arcade/content'

export type ArcadeVisibility = 'private' | 'unlisted' | 'public' | 'school_students'
export const ARCADE_VISIBILITY_LABELS: Record<ArcadeVisibility, string> = {
  unlisted: 'Melalui tautan',
  public: 'Tampil di lobby publik',
  school_students: 'Khusus siswa (login NISN)',
  private: 'Pribadi',
}
export type ArcadeScheduleStatus = 'always' | 'scheduled' | 'open' | 'closed'
export type ArcadeOngoingRun = {
  id: string
  version: number
  mode: ArcadeFlow['mode']
  phase: string
  score: number
  settled_questions: number
  questions_count: number
  created_at: string
  expires_at: string
}
export type ArcadePlayerAccess = {
  attempt_limit: number | null
  extra_attempts: number
  max_attempts: number | null
  used_attempts: number
  finished_attempts: number
  abandoned_attempts: number
  expired_attempts: number
  remaining_attempts: number | null
  opens_at: string | null
  closes_at: string | null
  is_locked?: boolean
  extended_until: string | null
  effective_closes_at: string | null
  schedule_status: ArcadeScheduleStatus
  is_teacher?: boolean
  is_owner_preview?: boolean
  is_ranked?: boolean
  student_blocked_reason?: 'pack_locked' | 'not_open_yet' | 'schedule_closed' | 'attempt_limit_reached' | null
  can_start_new: boolean
  can_abandon_and_start: boolean
  blocked_reason: 'pack_locked' | 'not_open_yet' | 'schedule_closed' | 'attempt_limit_reached' | null
  ongoing_run: ArcadeOngoingRun | null
  ready_run_id: string | null
}
export type ArcadeBankQuota = { bank_id: string; count: number }
export type ArcadeBankSource = { id: string; title: string; subject: string; version: number; questions_count: number }
export type ArcadeAssessmentIdentity = {
  is_teacher?: boolean
  status: 'verified' | 'unmapped' | 'ambiguous' | 'not_in_directory' | 'not_uticlass' | 'not_student' | 'inactive'
  message: string
  school_id: string | null
  directory_student_id: string | null
  name: string | null
  class_external_id: string | null
  class_name: string | null
}
export type ArcadeAssessmentAttempt = {
  id: string
  kind: 'main' | 'remedial'
  number: number
  phase: 'ready' | 'playing' | 'round-result' | 'finished' | 'expired' | 'abandoned'
  score: number
  correct_count: number
  questions_total: number
  active_ms: number
  finished_at: string | null
  excused: boolean
  review_available: boolean
}
export type ArcadeAssessmentRemedial = {
  assigned: boolean
  version: number | null
  opens_at: string | null
  closes_at: string | null
  note: string | null
  open: boolean
  used: boolean
  attempt: ArcadeAssessmentAttempt | null
  score: number | null
  passed: boolean
  can_start: boolean
  ongoing: boolean
}
export type ArcadeAssessmentPreviewIdentity = { nisn: string; name: string; class_name: string }
export type ArcadeAssessmentAccess = {
  standalone_remedial?: boolean
  latest_score?: number | null
  is_assessment: true
  identity: ArcadeAssessmentIdentity
  participant: { id: string; name: string; class_external_id: string; class_name: string; extra_attempts: number } | null
  preview_identity?: ArcadeAssessmentPreviewIdentity | null
  status: 'not_started' | 'in_progress' | 'passed' | 'failed' | 'remedial_available' | 'passed_remedial' | 'not_eligible'
  attempt_limit: number | null
  extra_attempts: number
  max_attempts: number | null
  used_attempts: number
  remaining_attempts: number | null
  finished_attempts: number
  average: number | null
  passing_score: number
  passed: boolean
  final: boolean
  attempts: ArcadeAssessmentAttempt[]
  remedial: ArcadeAssessmentRemedial | null
  review_policy: ArcadeAssessmentReview
  review_available: boolean
  review_release_at: string | null
  opens_at: string | null
  closes_at: string | null
  extended_until: string | null
  effective_closes_at: string | null
  schedule_status: ArcadeScheduleStatus
  is_locked: boolean
  can_start_new: boolean
  can_start_remedial: boolean
  can_resume: boolean
  ongoing_run: Pick<ArcadeAssessmentAttempt, 'id'> | null
  ready_run_id: string | null
  blocked_reason: 'not_eligible' | 'pack_locked' | 'not_open_yet' | 'schedule_closed' | 'attempt_limit_reached' | null
  student_blocked_reason: string | null
  is_teacher: boolean
  is_owner_preview: boolean
  is_ranked: boolean
}
export type ArcadeAssessmentSummary = {
  id: string
  short_code?: string | null
  title: string
  description: string
  subject: string
  version: number
  ruleset: string
  questions_count: number
  types: QuestionType[]
  cover?: ArcadeCover | null
  flow?: ArcadeFlow | null
  assessment?: Pick<ArcadeAssessmentConfig, 'passing_score' | 'review' | 'classrooms' | 'standalone_remedial'> | null
  opens_at?: string | null
  closes_at?: string | null
  is_locked?: boolean
  champion?: ArcadeCatalogChampion | null
  my_access: ArcadeAssessmentAccess
}
export type ArcadeAssessmentListResponse = {
  identity: ArcadeAssessmentIdentity
  assessments: ArcadeAssessmentSummary[]
}
export type ArcadeAssessmentReportStudent = {
  external_exam_score?: number | null
  latest_score?: number | null
  participant_id: string
  name: string
  class_name: string
  class_external_id: string
  status: 'not_started' | 'in_progress' | 'passed' | 'failed' | 'remedial_available' | 'passed_remedial'
  final: boolean
  average: number | null
  first_score: number | null
  passing_score: number
  passed: boolean
  attempt_limit: number | null
  extra_attempts: number
  max_attempts: number | null
  used_attempts: number
  remaining_attempts: number | null
  extended_until: string | null
  ongoing_session?: { run_id: string; revision: string } | null
  results_revision?: string | null
  last_activity_at?: string | null
  last_finished_at?: string | null
  last_main_at?: string | null
  last_remedial_at?: string | null
  attempts: ArcadeAssessmentAttempt[]
  remedial: Omit<ArcadeAssessmentRemedial, 'open' | 'used' | 'passed' | 'can_start' | 'ongoing' | 'attempt'> & { attempts: ArcadeAssessmentAttempt[] }
  can_assign_remedial: boolean
  can_extend: boolean
}
export type ArcadeAssessmentReport = {
  pack: {
    id: string
    title: string
    mode: 'assessment'
    published_version: number | null
    attempt_limit: number | null
    opens_at: string | null
    closes_at: string | null
    versions?: { number: number; questions_count: number }[]
  }
  config: Pick<ArcadeAssessmentConfig, 'passing_score' | 'review' | 'classrooms' | 'standalone_remedial'>
  remedial_packs?: { id: string; title: string; published_version: number | null }[]
  classes: string[]
  students: ArcadeAssessmentReportStudent[]
  summary: {
    participants: number
    not_started: number
    in_progress: number
    passed: number
    failed: number
    passed_remedial: number
  }
}
export type ArcadeReportResponse = ArcadePackReport | ArcadeAssessmentReport
export type ArcadePackSave = ArcadePack & { subject?: string; archived_questions?: ArcadeQuestionDraft[]; question_banks?: ArcadeBankQuota[] | null }
export type ArcadePublishAction = 'publish' | 'correction' | 'merge_previous'

export type ArcadeCloudPack = ArcadePackSave & {
  friday_prize_date?: string | null
  short_code?: string | null
  subject: string
  visibility: ArcadeVisibility
  status: 'draft' | 'published' | 'archived'
  published_version: number | null
  can_publish_correction?: boolean
  previous_leaderboard_version?: number | null
  questions_count: number
  attempt_limit?: number | null
  opens_at?: string | null
  closes_at?: string | null
  is_locked?: boolean
  schedule_status?: ArcadeScheduleStatus
}
export type ArcadeCloudSummary = Omit<ArcadeCloudPack, 'questions'>
export type ArcadeCatalogChampion = { name: string; class_name?: string | null; score: number }
export type ArcadeCatalogPack = {
  id: string
  short_code?: string | null
  title: string
  description: string
  subject: string
  version: number
  questions_count: number
  types: QuestionType[]
  ruleset: string
  cover?: ArcadeCover | null
  flow?: ArcadeFlow | null
  attempt_limit?: number | null
  opens_at?: string | null
  closes_at?: string | null
  is_locked?: boolean
  schedule_status?: ArcadeScheduleStatus
  requires_school_login?: boolean
  friday_prize_date?: string | null
  champion?: ArcadeCatalogChampion | null
  my_access?: ArcadePlayerAccess | null
}
export type ArcadePresentation = {
  fillBank?: string[]
  groupItems?: { id: string; text: string; groupId: string }[]
  matchingRight?: { id: string; text: string; matched: boolean }[]
  hotspotLabels?: string[]
}
export type ArcadeMissionStageState = 'locked' | 'available' | 'exhausted' | 'passed'
export type ArcadeMissionStage = {
  index: number; id: string; title: string; instructions: string; seconds: number; passing_score: number
  questions_count: number; state: ArcadeMissionStageState; unlocked: boolean; passed: boolean
  attempts: number; attempts_left: number | null; best_ratio: number | null; passed_at: string | null; cooldown_until: string | null
}
export type ArcadeMissionStatus = {
  version: number; ruleset: string; title: string
  attempts_per_stage: number | null; cooldown_minutes: number
  stages: ArcadeMissionStage[]; completed: boolean; next_stage: number | null
  ongoing: { id: string; stage_index: number; phase: string; expires_at: string } | null
}
export type ArcadeMissionSnapshot = {
  stage_index: number; stage_count: number; stage_title: string | null; passing_score: number | null
  ratio: number; passed: boolean
  result: { passed: boolean; ratio: number; attempts: number; passed_at: string | null; next_stage: number | null } | null
}
export type ArcadeMissionSummary = {
  id: string; short_code?: string | null; title: string; description: string; subject: string
  version: number; ruleset: string; cover?: ArcadeCover | null; is_teacher_preview: boolean
  mission: ArcadeMissionStatus; types: QuestionType[]; questions_count: number
}
export type ArcadeSnapshot = {
  id: string; pack_id: string; title: string; version: number; ruleset: string; sequence: number
  index: number; count: number; phase: 'ready' | 'playing' | 'round-result' | 'finished' | 'expired' | 'abandoned'
  server_now: number; deadline: number | null; remaining_ms: number; score: number; active_ms?: number | null; results: RoundResult[]; feedback: string
  question: ArcadeQuestion; units: number; puzzle: Puzzle | null; deck: ArcadeRun['decks'][number]; order: number[]
  presentation: ArcadePresentation; found: string[]; opened: number[]; revealUntil: number | null; arrangement: number[]; fill: (number | null)[]; hintUsed: boolean
  streak?: number; charges?: number; powerUpsUsed?: number; roundPowerUpsUsed?: number; mistakes?: number
  record?: { previous_top_score: number | null; previous_best_score: number | null; new_top_score: boolean; new_personal_best: boolean; ranked?: boolean } | null
  wordHint?: ArcadeRun['wordHint']; peekUntil?: number | null; eliminatedChoices?: number[]
  flow?: ArcadeFlow | null; autoAdvanceAt?: number | null; bonus_ms?: number; timer_seconds?: number | null; solution?: ArcadeQuestion | null; review?: ArcadeQuestion[]
  access?: ArcadePlayerAccess | null
  correct_count?: number
  questions_total?: number
  attempt_number?: number | null
  run_kind?: 'main' | 'remedial' | 'mission' | null
  assessment?: ArcadeAssessmentAccess | null
  mission?: ArcadeMissionSnapshot | null
  assessment_session?: { status: 'available' | 'owned' | 'locked' | 'transferable'; revision: string | null; retry_after_ms: number } | null
  friday_prize_date?: string | null
  review_available?: boolean
}
export type ArcadeFridayPrize = {
  date: string
  closed: boolean
  winners: { rank: number; name: string; score: number }[]
  my_rank: number | null
  link_ready: boolean
  claim_url: string | null
}
export type ArcadeLeaderboard = { version: number; ruleset: string; entries: { rank: number; name: string; class_name?: string | null; score: number; active_ms?: number | null; is_me: boolean }[]; me: { rank: number; score: number; active_ms?: number | null; gap: number | null } | null }

export type ArcadeHistoryStatus = 'finished' | 'ongoing' | 'expired' | 'abandoned'
export type ArcadeHistoryEntry = {
  id: string; pack_id: string; title: string; subject: string; mode: ArcadeFlow['mode']; version: number; status: ArcadeHistoryStatus
  quota_excused?: boolean
  is_teacher_preview?: boolean
  score: number; questions_count: number; settled_questions: number; completed_questions: number; incorrect_questions: number; timed_out_questions: number
  created_at: string; finished_at: string | null; abandoned_at?: string | null
}
export type ArcadeHistoryResponse = {
  data: ArcadeHistoryEntry[]
  summary: { total: number; finished: number; ongoing: number; expired: number }
  meta: { page: number; last_page: number; total: number; per_page: number; abandoned_count?: number }
}
export type ArcadeReportPackSummary = {
  id: string
  title: string
  subject: string
  status: 'draft' | 'published' | 'archived'
  visibility: ArcadeVisibility
  published_version: number | null
  is_mine: boolean
  owner_name: string
  mode: ArcadeFlow['mode']
  attempt_limit?: number | null
  opens_at?: string | null
  closes_at?: string | null
  friday_prize_date?: string | null
  is_locked?: boolean
  schedule_status?: ArcadeScheduleStatus
  questions_count: number
  students_count: number
  runs_count: number
  finished_count: number
  last_activity_at: string | null
  updated_at: string
}
export type ArcadeReportListResponse = {
  data: ArcadeReportPackSummary[]
  meta: { page: number; last_page: number; total: number; per_page: number }
}
export type ArcadeReportVersion = {
  number: number
  ruleset: string
  mode: ArcadeFlow['mode']
  questions_count: number
  runs_count: number
  students_count: number
}
export type ArcadeReportStudent = {
  user_id: string
  rank: number | null
  name: string
  class_name: string | null
  account_source: string
  account_role: string
  total_runs: number
  finished_runs: number
  ongoing_runs: number
  abandoned_runs?: number
  expired_runs: number
  excused_runs?: number
  used_attempts?: number
  extra_attempts?: number
  max_attempts?: number | null
  remaining_attempts?: number | null
  extended_until?: string | null
  override_note?: string | null
  best_score: number | null
  best_active_ms: number | null
  best_completed_questions: number | null
  best_questions_count: number | null
  first_score: number | null
  latest_score: number | null
  avg_score: number | null
  first_played_at: string
  last_played_at: string
}
export type ArcadeReportRun = {
  id: string
  user_id: string
  student_name: string
  class_name: string | null
  attempt_number: number
  attempts_total: number
  version: number
  mode: ArcadeFlow['mode']
  status: ArcadeHistoryStatus
  quota_excused?: boolean
  quota_excuse_note?: string | null
  counts_toward_quota?: boolean
  is_empty_ready?: boolean
  score: number
  active_ms: number | null
  questions_count: number
  settled_questions: number
  completed_questions: number
  incorrect_questions: number
  timed_out_questions: number
  created_at: string
  finished_at: string | null
  abandoned_at?: string | null
}
export type ArcadePackReport = {
  pack: {
    id: string
    title: string
    subject: string
    status: 'draft' | 'published' | 'archived'
    visibility: ArcadeVisibility
    published_version: number | null
    revision?: number
    is_mine: boolean
    can_manage_access?: boolean
    draft_mode?: ArcadeFlow['mode']
    friday_prize_date?: string | null
    owner_name: string
    ruleset: string
    mode: ArcadeFlow['mode']
    attempt_limit?: number | null
    opens_at?: string | null
    closes_at?: string | null
    is_locked?: boolean
    schedule_status?: ArcadeScheduleStatus
    versions: ArcadeReportVersion[]
  }
  filters: {
    version: number | null
    class_name: string | null
    q: string
    status: 'all' | ArcadeHistoryStatus
    sort: 'attempts' | 'best_score' | 'latest' | 'name'
    classes: string[]
    has_unassigned_class: boolean
  }
  summary: {
    students_count: number
    students_finished_count: number
    total_runs: number
    finished_runs: number
    ongoing_runs: number
    abandoned_runs?: number
    expired_runs: number
    excused_runs?: number
    avg_runs_per_student: number
    top_score: number | null
    avg_best_score: number | null
  }
  students: ArcadeReportStudent[]
  runs: ArcadeReportRun[]
  runs_total: number
  runs_truncated: boolean
}
export type ArcadeRunQuestionDetail = {
  index: number
  id: string
  type: QuestionType
  title: string
  prompt: string
  status: 'complete' | 'incorrect' | 'timeout' | 'unanswered'
  score: number
  found: number
  total: number
  active_ms: number | null
  remaining_ms: number | null
  power_ups_used: number
  submitted: string | null
  correct_answer: string
  explanation: string
}
export type ArcadeRunDetail = {
  run: {
    id: string
    pack_id: string
    pack_title: string
    version: number
    mode: ArcadeFlow['mode']
    status: ArcadeHistoryStatus
    quota_excused?: boolean
    quota_excuse_note?: string | null
    score: number
    active_ms: number | null
    created_at: string
    finished_at: string | null
    abandoned_at?: string | null
  }
  student: {
    user_id: string
    name: string
    class_name: string | null
    account_source: string
    account_role: string
  }
  items: ArcadeRunQuestionDetail[]
}
const ARCADE_SHORT_CODE_PATTERN = /^[a-z0-9]+$/i

export function arcadeChallengePath(packId: string, shortCode?: string | null): string {
  const normalized = shortCode?.trim().toLowerCase()
  if (normalized && ARCADE_SHORT_CODE_PATTERN.test(normalized)) {
    return '/a/' + encodeURIComponent(normalized)
  }

  return '/?game=arcade&view=play&pack=' + encodeURIComponent(packId)
}

export function arcadeReportPath(packId?: string): string {
  const params = new URLSearchParams({ view: 'studio', section: 'reports', kind: 'arcade' })
  if (packId) params.set('pack', packId)
  return '/?' + params.toString()
}
export function arcadeAssessmentsPath(): string {
  return '/?game=arcade&view=assessments'
}
type Data<T> = { data: T }
const pathId = (value: string) => encodeURIComponent(value)
export type ArcadeSpeechOptions = {
  enabled: boolean; max_characters: number; voices: { id: string; label: string }[]
  usage: Record<'day' | 'month' | 'account_day', { used: number; limit: number; remaining: number }>
}
export type ArcadeSpeechAudio = { id: string; audioUrl: string; text: string; voice: string; characters: number; bytes: number; reused: boolean }
export const arcadeApi = {
  uploadImage: (file: File) => {
    const form = new FormData()
    form.set('image', file)
    return playApi.writeArcadeForm<Data<{ id: string; imageUrl: string; bytes: number }>>('/images', form).then(value => value.data)
  },
  speechOptions: () => playApi.readArcade<Data<ArcadeSpeechOptions>>('/tts').then(value => value.data),
  speech: (text: string, voice: string) => playApi.writeArcade<Data<ArcadeSpeechAudio>>('/tts', { text, voice }, 'POST', 35_000).then(value => value.data),
  speechDetails: (id: string) => playApi.readArcade<Data<ArcadeSpeechAudio>>('/audio/' + pathId(id) + '/details').then(value => value.data),
  history: (page = 1, mode = '', status = '', search = '') => playApi.readArcade<ArcadeHistoryResponse>('/runs?' + new URLSearchParams({ page: String(page), mode, status, search })),
  reports: (filters: { page?: number; q?: string; scope?: 'all' | 'mine' | 'public'; onlyWithRuns?: boolean; archived?: boolean } = {}) => {
    const params = new URLSearchParams()
    if (filters.archived !== undefined) params.set('archived', filters.archived ? '1' : '0')
    if (filters.page && filters.page > 1) params.set('page', String(filters.page))
    if (filters.q) params.set('q', filters.q)
    if (filters.scope && filters.scope !== 'all') params.set('scope', filters.scope)
    if (filters.onlyWithRuns) params.set('only_with_runs', '1')
    const query = params.toString()
    return playApi.readArcade<ArcadeReportListResponse>('/reports' + (query ? '?' + query : ''))
  },
  report: (packId: string, filters: { version?: number | null; className?: string | null; q?: string; status?: 'all' | ArcadeHistoryStatus; sort?: 'attempts' | 'best_score' | 'latest' | 'name' } = {}) => {
    const params = new URLSearchParams()
    if (filters.version != null) params.set('version', String(filters.version))
    if (filters.className) params.set('class_name', filters.className)
    if (filters.q) params.set('q', filters.q)
    if (filters.status && filters.status !== 'all') params.set('status', filters.status)
    if (filters.sort) params.set('sort', filters.sort)
    const query = params.toString()
    return playApi.readArcade<Data<ArcadeReportResponse>>('/reports/' + pathId(packId) + (query ? '?' + query : '')).then((v) => v.data)
  },
  missions: () => playApi.readArcade<Data<{ missions: ArcadeMissionSummary[] }>>('/missions').then((v) => v.data.missions),
  mission: (packId: string) => playApi.readArcade<Data<ArcadeMissionSummary>>('/missions/' + pathId(packId)).then((v) => v.data),
  assessments: () => playApi.readArcade<Data<ArcadeAssessmentListResponse>>('/assessments').then((v) => v.data),
  assessment: (packId: string) => playApi.readArcade<Data<ArcadeAssessmentSummary>>('/assessments/' + pathId(packId)).then((v) => v.data),
  assignRemedial: (packId: string, participantId: string, input: { source_pack_id?: string | null; version?: number; opens_at?: string | null; closes_at?: string | null; note?: string | null } = {}) =>
    playApi.writeArcade<Data<ArcadeAssessmentReportStudent>>('/reports/' + pathId(packId) + '/participants/' + pathId(participantId) + '/remedial', input).then((v) => v.data),
  extendAssessmentParticipant: (packId: string, participantId: string, input: { extra_attempts_delta?: number; extended_until?: string | null; extend_hours?: number; clear_extension?: boolean }) =>
    playApi.writeArcade<Data<ArcadeAssessmentReportStudent>>('/reports/' + pathId(packId) + '/participants/' + pathId(participantId) + '/extension', input).then((v) => v.data),
  deleteAssessmentResults: (packId: string, participantId: string, revision: string) =>
    playApi.writeArcade<Data<{ deleted_count: number }>>('/reports/' + pathId(packId) + '/participants/' + pathId(participantId) + '/results?' + new URLSearchParams({ revision }), {}, 'DELETE').then((v) => v.data),
  runReport: (packId: string, runId: string) =>
    playApi.readArcade<Data<ArcadeRunDetail>>('/reports/' + pathId(packId) + '/runs/' + pathId(runId)).then((v) => v.data),
  overrideStudent: (
    packId: string,
    studentId: string,
    input: {
      extra_attempts_delta?: number
      extended_until?: string | null
      extend_hours?: number
      clear_extension?: boolean
      note?: string | null
    },
  ) =>
    playApi.writeArcade<Data<ArcadePlayerAccess>>('/reports/' + pathId(packId) + '/students/' + pathId(studentId) + '/override', input).then((v) => v.data),
  excuseRun: (packId: string, runId: string, note?: string | null) =>
    playApi.writeArcade<Data<{ run_id: string; status: ArcadeHistoryStatus; quota_excused: boolean; access: ArcadePlayerAccess }>>(
      '/reports/' + pathId(packId) + '/runs/' + pathId(runId) + '/excuse',
      note ? { note } : {},
    ).then((v) => v.data),
  catalog: (page = 1, subject = '', search = '', mode = '') => playApi.readArcade<Data<ArcadeCatalogPack[]> & { meta: { page: number; last_page: number; total: number; subjects: string[] } }>('/catalog?' + new URLSearchParams({ page: String(page), subject, search, mode })),
  catalogPack: (id: string) => playApi.readArcade<Data<ArcadeCatalogPack>>('/catalog/' + pathId(id)).then((v) => v.data),
  leaderboard: (id: string, version?: number) => playApi.readArcade<Data<ArcadeLeaderboard>>('/catalog/' + pathId(id) + '/leaderboard' + (version ? '?version=' + version : '')).then((v) => v.data),
  fridayPrize: (id: string) => playApi.readArcade<Data<ArcadeFridayPrize>>('/catalog/' + pathId(id) + '/friday-prize').then((v) => v.data),
  saveFridayPrizeLink: (id: string, claim_url: string) => playApi.writeArcade<Data<ArcadeFridayPrize>>('/packs/' + pathId(id) + '/friday-prize', { claim_url }, 'PUT', 15000, 0).then((v) => v.data),
  bankSources: () => playApi.readArcade<Data<ArcadeBankSource[]>>('/bank-sources').then(v => v.data),
  previewBankDraw: (quotas: ArcadeBankQuota[]) => playApi.writeArcade<Data<ArcadeQuestion[]>>('/bank-sources/preview', { question_banks: quotas }).then(v => v.data),
  packs: () => playApi.readArcade<Data<ArcadeCloudSummary[]>>('/packs').then((v) => v.data),
  pack: (id: string) => playApi.readArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id)).then((v) => v.data),
  save: (
    id: string | null,
    pack: ArcadePackSave,
    subject: string,
    visibility: ArcadeVisibility,
    revision?: number,
    access?: { attempt_limit?: number | null; opens_at?: string | null; closes_at?: string | null; is_locked?: boolean; friday_prize_date?: string | null },
  ) =>
    playApi.writeArcade<Data<ArcadeCloudPack>>(
      '/packs' + (id ? '/' + pathId(id) : ''),
      {
        title: pack.title,
        description: pack.description,
        cover: pack.cover ?? null,
        flow: pack.flow ?? null,
        assessment: pack.assessment ? { ...pack.assessment, source: pack.question_banks ? 'bank' : 'manual' } : null,
        questions: pack.questions,
        ...(pack.archived_questions ? { archived_questions: pack.archived_questions } : {}),
        ...(pack.question_banks ? { question_banks: pack.question_banks } : {}),
        subject,
        visibility,
        ...(access ?? {}),
        ...(id ? { revision } : {}),
      },
      id ? 'PUT' : 'POST',
    ).then((v) => v.data),
  updateAccess: (
    id: string,
    input: {
      revision?: number
      visibility?: ArcadeVisibility
      attempt_limit?: number | null
      opens_at?: string | null
      closes_at?: string | null
      is_locked?: boolean
    },
  ) => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/access', input).then((v) => v.data),
  duplicate: (id: string, input: { title?: string; visibility?: ArcadeVisibility } = {}) =>
    playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/duplicate', input).then((v) => v.data),
  publish: (id: string, revision: number, action: ArcadePublishAction = 'publish') => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/publish', { revision, action }).then((v) => v.data),
  archive: (id: string) => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/archive', {}).then((v) => v.data),
  restore: (id: string) => playApi.writeArcade<Data<ArcadeCloudPack>>('/packs/' + pathId(id) + '/restore', {}).then(value => value.data),
  deletePack: (id: string) => playApi.writeArcade<Data<null>>('/packs/' + pathId(id), {}, 'DELETE'),
  archiveMany: (ids: string[]) => playApi.writeArcade<Data<{ archived_ids: string[]; changed_count: number }>>('/packs/archive', { ids }).then(value => value.data),
  createRun: (id: string, requestId: string, version?: number, action: 'start' | 'resume' | 'abandon_and_start' = 'start', previewNisn?: string | null, stage?: number | null) =>
    playApi.writeArcade<Data<ArcadeSnapshot>>('/catalog/' + pathId(id) + '/runs', {
      request_id: requestId,
      version,
      ...(action !== 'start' ? { action } : {}),
      ...(previewNisn ? { preview_nisn: previewNisn } : {}),
      ...(stage != null ? { stage } : {}),
    }).then((v) => v.data),
  snapshot: (id: string, assessmentSessionKey?: string) => playApi.readArcade<Data<ArcadeSnapshot>>('/runs/' + pathId(id), assessmentSessionKey).then((v) => v.data),
  command: (run: ArcadeSnapshot, action: 'start' | 'next' | 'challenge', commandId: string, command?: ChallengeCommand, assessmentSessionKey?: string) =>
    playApi.writeArcade<Data<ArcadeSnapshot>>('/runs/' + pathId(run.id) + '/commands', {
      command_id: commandId, sequence: run.sequence, round: run.index, action,
      ...(command ? { command } : {}), ...(assessmentSessionKey ? { assessment_session_key: assessmentSessionKey } : {}),
    }, 'POST', 5_000, 0).then((v) => v.data),
  changeAssessmentSession: (runId: string, key: string, action: 'claim' | 'release', revision: string | null) =>
    playApi.writeArcade<Data<ArcadeSnapshot>>('/runs/' + pathId(runId) + '/assessment-session', {
      action, revision, assessment_session_key: key,
    }, 'POST', 8_000, 0).then((v) => v.data),
  releaseAssessmentSession: (packId: string, runId: string, revision: string) =>
    playApi.writeArcade<Data<{ released: boolean }>>('/reports/' + pathId(packId) + '/runs/' + pathId(runId) + '/release-assessment-session', { revision }).then((v) => v.data),
}
