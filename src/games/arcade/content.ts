import { DIFFICULTIES, parseCustomWords, type Difficulty } from '../word-search/engine'
import { validateArcadeCover, type ArcadeCover } from './covers'
import { SAMPLE_AUDIO_URL, validAudioSource } from './audio-source'
import { isRuntimeImagePath, isStoredImagePath } from './image-source'

type BaseQuestion = { id: string; title: string; seconds: number; stageStart?: boolean; stageSeconds?: number; explanation?: string }
export type ArcadeAssessmentClassroom = { id: string; name: string; year_name?: string | null }
export type ArcadeAssessmentStudent = { id: string; name: string; class_external_id: string; class_name: string; external_exam_score?: number }
export type ArcadeAssessmentReview = 'after_attempt' | 'after_all_windows_close' | 'after_attempts_exhausted' | 'after_all_participants_exhausted'
export type ArcadeAssessmentConfig = {
  passing_score: number
  review: ArcadeAssessmentReview
  classrooms: ArcadeAssessmentClassroom[]
  students?: ArcadeAssessmentStudent[]
  source?: 'manual' | 'bank'
  bank_draw?: ArcadeQuestion[]
  standalone_remedial?: boolean
  telegram_monitor?: boolean
}
export type ArcadeMissionStageConfig = { id: string; title: string; instructions: string; seconds: number; passing_score: number; question_ids: string[] }
export type ArcadeMissionConfig = { stages: ArcadeMissionStageConfig[]; attempts_per_stage: number | null; cooldown_minutes: number }
export type ArcadeFlow = { mode: 'sprint' | 'staged' | 'learn' | 'assessment' | 'mission'; seconds: number; bonusSeconds: number; bonusCapSeconds: number; shuffleQuestions?: boolean }
export const FLOW_LABELS = { sprint: 'Sprint', staged: 'Per Babak', learn: 'Belajar', assessment: 'Asesmen', mission: 'Misi' }
export const DEFAULT_ARCADE_MISSION: ArcadeMissionConfig = { stages: [], attempts_per_stage: null, cooldown_minutes: 0 }
export const MISSION_MAX_STAGES = 12
export const MISSION_MAX_ATTEMPTS = 10
export const ASSESSMENT_REVIEW_LABELS: Record<ArcadeAssessmentReview, string> = {
  after_attempt: 'Setelah setiap percobaan',
  after_all_windows_close: 'Setelah jadwal utama & semua susulan ditutup',
  after_attempts_exhausted: 'Setelah jatah percobaan siswa habis',
  after_all_participants_exhausted: 'Setelah semua peserta habis jatah',
}
export const ASSESSMENT_REVIEW_OPTIONS: ArcadeAssessmentReview[] = [
  'after_all_windows_close',
  'after_attempts_exhausted',
  'after_all_participants_exhausted',
]
export function normalizeAssessmentReview(review: ArcadeAssessmentReview | undefined): ArcadeAssessmentReview {
  return review && review !== 'after_attempt' ? review : 'after_all_windows_close'
}
export const ASSESSMENT_STATUS_LABELS: Record<string, string> = {
  not_started: 'Belum mengerjakan',
  in_progress: 'Berjalan',
  passed: 'Tuntas',
  failed: 'Belum Tuntas',
  remedial_available: 'Remedial tersedia',
  passed_remedial: 'Tuntas lewat Remedial',
  not_eligible: 'Tidak terdaftar',
}
export const DEFAULT_ARCADE_FLOW: ArcadeFlow = { mode: 'sprint', seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 }
export const DEFAULT_ARCADE_ASSESSMENT: ArcadeAssessmentConfig = { passing_score: 75, review: 'after_all_windows_close', classrooms: [], students: [], telegram_monitor: false }
export const ASSESSMENT_QUESTION_TYPES = ['multiple-choice', 'true-false'] as const
export type WordSearchQuestion = BaseQuestion & { type: 'word-search'; difficulty: Difficulty; words: string[] }
export type Pair = { id: string; left: string; right: string }
export type PairQuestion = BaseQuestion & { type: 'memory' | 'matching'; pairs: Pair[] }
export type ChoiceQuestion = BaseQuestion & { type: 'multiple-choice' | 'image-quiz' | 'audio-quiz'; prompt: string; options: string[]; answer: number; imageUrl?: string; imageAlt?: string; audioUrl?: string }
export type TrueFalseQuestion = BaseQuestion & { type: 'true-false'; prompt: string; answer: boolean; imageUrl?: string; imageAlt?: string }
export type ScrambleQuestion = BaseQuestion & { type: 'scramble'; tokens: string[] }
export type FillQuestion = BaseQuestion & { type: 'fill'; sentence: string; distractors: string[] }
export type GroupQuestion = BaseQuestion & { type: 'grouping'; groups: { id: string; title: string; items: string[] }[] }
export type OrderingQuestion = BaseQuestion & { type: 'ordering'; prompt: string; items: string[] }
export type HotspotSpot = { id: string; label: string; x: number; y: number }
export type HotspotQuestion = BaseQuestion & { type: 'hotspot'; prompt: string; imageUrl: string; imageAlt: string; spots: HotspotSpot[] }
export type ArcadeQuestion = WordSearchQuestion | PairQuestion | ChoiceQuestion | TrueFalseQuestion | ScrambleQuestion | FillQuestion | GroupQuestion | OrderingQuestion | HotspotQuestion
export type ArcadePack = { id: string; revision: number; title: string; description: string; cover?: ArcadeCover; flow?: ArcadeFlow | null; assessment?: ArcadeAssessmentConfig | null; mission?: ArcadeMissionConfig | null; questions: ArcadeQuestion[] }
export type QuestionType = ArcadeQuestion['type']
export const QUESTION_LABELS: Record<QuestionType, string> = {
  'word-search': 'Cari Kata', memory: 'Memory / Flip Card', 'multiple-choice': 'Pilihan Ganda', 'image-quiz': 'Tebak Gambar',
  matching: 'Menjodohkan', scramble: 'Susun Kata / Kalimat', fill: 'Melengkapi Kalimat', grouping: 'Pengelompokan / Sort Tabel',
  'true-false': 'Benar atau Salah',
  'audio-quiz': 'Tebak Audio',
  ordering: 'Urutkan',
  hotspot: 'Hotspot / Label Diagram',
}
export function fillParts(sentence: string) {
  const parts = sentence.split(/\*([^*]+)\*/g)
  return { parts, answers: parts.filter((_, index) => index % 2 === 1) }
}
export function groupItems(question: GroupQuestion) {
  return question.groups.flatMap((group, gi) => group.items.map((text, index) => ({ id: `${gi}:${index}`, groupId: group.id, text })))
}
export function totalUnits(q: ArcadeQuestion): number {
  if (q.type === 'word-search') return q.words.length
  if (q.type === 'memory' || q.type === 'matching') return q.pairs.length
  if (q.type === 'grouping') return groupItems(q).length
  if (q.type === 'ordering') return q.items.length
  if (q.type === 'hotspot') return q.spots.length
  return 1
}
export function unitLabel(q: ArcadeQuestion): string {
  return q.type === 'word-search' ? 'kata' : q.type === 'memory' || q.type === 'matching' ? 'pasangan' : q.type === 'grouping' ? 'item' : q.type === 'ordering' ? 'posisi' : q.type === 'hotspot' ? 'titik' : 'tantangan'
}
export function instructions(q: ArcadeQuestion, flow?: ArcadeFlow | null, accuracyScoring = false): string {
  if (flow?.mode === 'assessment') {
    return q.type === 'true-false' ? 'Baca pernyataan, lalu pilih Benar atau Salah.' : 'Pilih satu jawaban terbaik. Waktu tetap berjalan.'
  }
  if (flow && flow.mode !== 'learn') {
    if (q.type === 'word-search') return 'Temukan kata dalam satu garis.'
    if (q.type === 'memory') return 'Balik dua kartu dan ingat letaknya.'
    if (q.type === 'matching') return 'Pilih sisi kiri, lalu pasangannya di kanan.'
  }
  switch (q.type) {
    case 'word-search': return 'Temukan kata dalam satu garis. Kata baru memberi +10 detik.'
    case 'memory': return 'Balik dua kartu dan ingat letaknya. Pasangan benar memberi +5 detik.'
    case 'matching': return 'Pilih sisi kiri, lalu pasangannya di kanan. Benar memberi +3 detik.'
    case 'multiple-choice': return accuracyScoring ? 'Pilih satu jawaban. Ketepatan menentukan poin; waktu aktif membedakan skor yang sama.' : 'Pilih satu jawaban. Jawaban benar lebih cepat memberi lebih banyak poin.'
    case 'true-false': return 'Baca pernyataan, lalu pilih Benar atau Salah.'
    case 'image-quiz': return accuracyScoring ? 'Kenali gambar yang diburamkan, lalu pilih jawabannya. Petunjuk tersedia; waktu tetap berjalan.' : 'Kenali gambar yang diburamkan, lalu pilih jawabannya. Clue mengurangi 50 poin hasil soal, minimal 0.'
    case 'audio-quiz': return 'Putar audio, dengarkan baik-baik, lalu pilih jawaban. Audio boleh diulang; timer tetap berjalan.'
    case 'scramble': return 'Susun potongan menjadi kalimat yang benar. Ketuk atau seret untuk memindahkannya.'
    case 'fill': return 'Isi bagian kosong dari bank kata. Ketuk bagian kosong, lalu pilih kata.'
    case 'grouping': return 'Pindahkan setiap item ke kolom yang tepat. Ketuk item lalu kolom, atau seret item.'
    case 'ordering': return 'Susun item ke urutan yang benar. Ketuk item untuk memasukkannya, atau seret ke posisinya.'
    case 'hotspot': return 'Pasang setiap label ke titik yang tepat pada gambar. Ketuk label lalu titik, atau seret labelnya.'
  }
}

function record(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
export function matchingTextLimit(pairCount: number) {
  // Batas authoring (Memory/Menjodohkan) dijaga pendek agar papan tetap rapi.
  return pairCount <= 4 ? 48 : pairCount <= 6 ? 40 : 32
}

function text(value: unknown, max = 160): value is string { return typeof value === 'string' && !!value.trim() && value.length <= max }
function strings(value: unknown, min: number, max: number, length = 160): value is string[] { return Array.isArray(value) && value.length >= min && value.length <= max && value.every((entry) => text(entry, length)) }
function unique(values: string[]): boolean { return new Set(values.map((v) => v.trim().toLocaleLowerCase())).size === values.length }
export function validImageSource(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1_400_000) return false
  if (isStoredImagePath(value) || isRuntimeImagePath(value)) return true
  if (/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(value)) return true
  if (/^\/assets\/[a-zA-Z0-9/_ .%-]+\.(png|jpg|jpeg|webp|svg)$/i.test(value)) return true
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password } catch { return false }
}
export function validateArcadePack(value: unknown, allowEmpty = false, { preview = false }: { preview?: boolean } = {}): ArcadePack {
  if (!record(value) || !text(value.id, 100) || !Number.isSafeInteger(value.revision) || (value.revision as number) < 1 || !text(value.title, 120) || value.title.trim().length < 3 || typeof value.description !== 'string' || value.description.length > 500 || !Array.isArray(value.questions) || (!allowEmpty && value.questions.length < 1) || value.questions.length > 50) throw new Error('Paket harus memiliki nama (3–120 karakter) dan 1–50 soal.')
  let flow: ArcadeFlow | undefined
  if (value.flow != null) {
    const f = value.flow
    if (!record(f) || !['sprint', 'staged', 'learn', 'assessment', 'mission'].includes(String(f.mode)) || !Number.isInteger(f.seconds) || Number(f.seconds) < 10 || Number(f.seconds) > 3600 || !Number.isInteger(f.bonusSeconds) || Number(f.bonusSeconds) < 0 || Number(f.bonusSeconds) > 60 || !Number.isInteger(f.bonusCapSeconds) || Number(f.bonusCapSeconds) < 0 || Number(f.bonusCapSeconds) > 600) throw new Error('Periksa mode, waktu 10–3600 detik, dan batas bonus waktu.')
    if (f.shuffleQuestions !== undefined && typeof f.shuffleQuestions !== 'boolean') throw new Error('Periksa pengaturan acak urutan soal.')
    flow = { mode: f.mode as ArcadeFlow['mode'], seconds: Number(f.seconds), bonusSeconds: Number(f.bonusSeconds), bonusCapSeconds: Number(f.bonusCapSeconds), ...(f.shuffleQuestions !== undefined ? { shuffleQuestions: f.shuffleQuestions } : {}) }
  }
  let assessment: ArcadeAssessmentConfig | undefined
  if (flow?.mode === 'assessment') {
    const a = value.assessment
    if (!record(a)) throw new Error('Lengkapi pengaturan Asesmen: nilai ketuntasan, pembahasan, dan kelas peserta.')
    if (!Number.isInteger(a.passing_score) || Number(a.passing_score) < 0 || Number(a.passing_score) > 100) throw new Error('Nilai ketuntasan Asesmen harus 0–100.')
    if (!Object.hasOwn(ASSESSMENT_REVIEW_LABELS, String(a.review))) throw new Error('Pilih kapan pembahasan Asesmen dibuka.')
    if (!Array.isArray(a.classrooms) || a.classrooms.length < 1 || a.classrooms.length > 50) throw new Error('Pilih minimal satu kelas peserta Asesmen.')
    const classrooms = a.classrooms.map((row: unknown, index: number): ArcadeAssessmentClassroom => {
      if (!record(row) || !text(row.id, 100) || !text(row.name, 80)) throw new Error(`Kelas peserta ${index + 1} tidak valid.`)
      return { id: row.id.trim(), name: row.name.trim(), ...(typeof row.year_name === 'string' && row.year_name.trim() ? { year_name: row.year_name.trim() } : {}) }
    })
    let students: ArcadeAssessmentStudent[] | undefined
    if (a.students !== undefined) {
      if (!Array.isArray(a.students) || a.students.length > 2000) throw new Error('Daftar siswa Asesmen tidak valid.')
      students = a.students.map((row: unknown, index: number): ArcadeAssessmentStudent => {
        if (!record(row) || !text(row.id, 100) || !text(row.name, 160) || !text(row.class_external_id, 100) || !text(row.class_name, 80)) throw new Error(`Siswa peserta ${index + 1} tidak valid.`)
        if (!preview && a.standalone_remedial === true && (typeof row.external_exam_score !== 'number' || !Number.isFinite(row.external_exam_score) || row.external_exam_score < 0 || row.external_exam_score >= Number(a.passing_score))) throw new Error(`Isi nilai ujian asal di bawah batas ketuntasan untuk ${row.name}.`)
        return { id: row.id.trim(), name: row.name.trim(), class_external_id: row.class_external_id.trim(), class_name: row.class_name.trim(), ...(!preview && a.standalone_remedial === true ? { external_exam_score: Number(row.external_exam_score) } : {}) }
      })
    }
    if (!preview && a.standalone_remedial === true && !students?.length) throw new Error('Pilih siswa yang akan mengikuti Remedial.')
    assessment = { passing_score: Number(a.passing_score), review: normalizeAssessmentReview(a.review as ArcadeAssessmentReview), classrooms, ...(students ? { students } : {}), ...(a.standalone_remedial === true ? { standalone_remedial: true } : {}), ...(a.telegram_monitor === true ? { telegram_monitor: true } : {}), ...(a.source === 'bank' ? { source: 'bank' as const } : {}), ...(Array.isArray(a.bank_draw) ? { bank_draw: a.bank_draw as ArcadeQuestion[] } : {}) }
  }
  const ids = new Set<string>()
  const questions = value.questions.map((q: unknown, index: number): ArcadeQuestion => {
    try {
      if (!record(q) || !text(q.id, 100) || ids.has(q.id) || !text(q.title, 100) || !Number.isInteger(q.seconds) || (q.seconds as number) < 10 || (q.seconds as number) > 300) throw new Error('Isi judul dan waktu 10–300 detik; setiap soal harus memiliki ID sendiri.')
      ids.add(q.id)
      if (q.stageStart !== undefined && typeof q.stageStart !== 'boolean' || q.stageSeconds !== undefined && (!Number.isInteger(q.stageSeconds) || Number(q.stageSeconds) < 10 || Number(q.stageSeconds) > 3600) || q.explanation !== undefined && (typeof q.explanation !== 'string' || q.explanation.length > 1000)) throw new Error('Periksa batas babak, waktu babak, dan pembahasan maksimal 1000 karakter.')
      const base = { id: q.id, title: q.title.trim(), seconds: q.seconds as number, ...(q.stageStart !== undefined ? { stageStart: q.stageStart as boolean } : {}), ...(q.stageSeconds !== undefined ? { stageSeconds: Number(q.stageSeconds) } : {}), ...(typeof q.explanation === 'string' ? { explanation: q.explanation.trim() } : {}) }
      switch (q.type) {
        case 'word-search': {
          if (!['easy', 'medium', 'hard'].includes(q.difficulty as string) || !strings(q.words, 3, 12)) throw new Error('Periksa tingkat dan daftar kata.')
          const difficulty = q.difficulty as Difficulty
          return { ...base, type: q.type, difficulty, words: parseCustomWords(q.words.join('\n'), DIFFICULTIES[difficulty].size) }
        }
        case 'memory': case 'matching': {
          if (!Array.isArray(q.pairs) || q.pairs.length < 2 || q.pairs.length > 8 || q.pairs.some((p) => !record(p) || !text(p.id, 100) || !text(p.left, 80) || !text(p.right, 80))) throw new Error('Isi 2–8 pasangan; setiap sisi maksimal 80 karakter.')
          const pairs = (q.pairs as Pair[]).map((p) => ({ id: p.id, left: p.left.trim(), right: p.right.trim() }))
          if (!unique(pairs.map((p) => p.id)) || !unique(pairs.map((p) => p.left)) || !unique(pairs.map((p) => p.right))) throw new Error('Gunakan pasangan yang berbeda agar jawabannya tidak ambigu.')
          return { ...base, type: q.type, pairs }
        }
        case 'multiple-choice': case 'image-quiz': case 'audio-quiz': {
          if (!text(q.prompt, 500) || !strings(q.options, 2, 4, 200) || !unique(q.options) || !Number.isInteger(q.answer) || (q.answer as number) < 0 || (q.answer as number) >= q.options.length) throw new Error('Isi pertanyaan, 2–4 pilihan berbeda (maksimal 200 karakter per pilihan), dan kunci jawaban yang tersedia.')
          const hasImage = typeof q.imageUrl === 'string' && q.imageUrl.trim() !== ''
          if ((q.type === 'image-quiz' || hasImage) && (!validImageSource(typeof q.imageUrl === 'string' ? q.imageUrl.trim() : q.imageUrl) || !text(q.imageAlt, 160))) throw new Error('Tambahkan gambar HTTPS/unggahan PNG, JPG, atau WebP dan deskripsi gambarnya.')
          if (q.type === 'audio-quiz' && !validAudioSource(q.audioUrl)) throw new Error('Unggah audio MP3, WAV, OGG, atau M4A maksimal 750 KB.')
          return { ...base, type: q.type, prompt: q.prompt.trim(), options: q.options.map((option) => option.trim()), answer: q.answer as number, ...((q.type === 'image-quiz' || (q.type === 'multiple-choice' && hasImage)) ? { imageUrl: (q.imageUrl as string).trim(), imageAlt: (q.imageAlt as string).trim() } : {}), ...(q.type === 'audio-quiz' ? { audioUrl: q.audioUrl as string } : {}) }
        }
        case 'true-false': {
          if (!text(q.prompt, 500) || typeof q.answer !== 'boolean') throw new Error('Isi pernyataan dan pilih kunci Benar atau Salah.')
          const hasImage = typeof q.imageUrl === 'string' && q.imageUrl.trim() !== ''
          if (hasImage && (!validImageSource((q.imageUrl as string).trim()) || !text(q.imageAlt, 160))) throw new Error('Tambahkan gambar HTTPS/unggahan PNG, JPG, atau WebP dan deskripsi gambarnya.')
          return { ...base, type: q.type, prompt: q.prompt.trim(), answer: q.answer, ...(hasImage ? { imageUrl: (q.imageUrl as string).trim(), imageAlt: (q.imageAlt as string).trim() } : {}) }
        }
        case 'scramble':
          if (!strings(q.tokens, 2, 24, 80)) throw new Error('Kalimat harus memiliki 2–24 potongan kata, masing-masing maksimal 80 karakter.')
          return { ...base, type: q.type, tokens: q.tokens.map((token) => token.trim()) }
        case 'fill': {
          if (!text(q.sentence, 800) || !Array.isArray(q.distractors) || q.distractors.length > 12 || q.distractors.some((word) => !text(word, 80))) throw new Error('Periksa kalimat dan kata pengecoh.')
          const blanks = fillParts(q.sentence).answers
          if (blanks.length < 1 || blanks.length > 8 || blanks.some((answer) => !text(answer, 80)) || (q.sentence.match(/\*/g)?.length ?? 0) !== blanks.length * 2) throw new Error('Tandai 1–8 jawaban dengan *bintang*, misalnya I *go* to *school*.')
          return { ...base, type: q.type, sentence: q.sentence.trim(), distractors: (q.distractors as string[]).map((word) => word.trim()) }
        }
        case 'grouping': {
          if (!Array.isArray(q.groups) || q.groups.length < 2 || q.groups.length > 4 || q.groups.some((group) => !record(group) || !text(group.id, 100) || !text(group.title, 80) || !strings(group.items, 1, 12, 80))) throw new Error('Isi 2–4 kategori, masing-masing dengan judul dan item maksimal 80 karakter.')
          const groups = (q.groups as GroupQuestion['groups']).map((g) => ({ id: g.id, title: g.title.trim(), items: g.items.map((item) => item.trim()) }))
          if (!unique(groups.map((g) => g.id)) || !unique(groups.map((g) => g.title)) || !unique(groups.flatMap((g) => g.items)) || groups.flatMap((g) => g.items).length > 24) throw new Error('Gunakan judul/item yang berbeda, maksimal 24 item per soal.')
          return { ...base, type: q.type, groups }
        }
        case 'ordering': {
          if (!text(q.prompt, 500) || !strings(q.items, 2, 12, 80)) throw new Error('Isi pertanyaan dan 2–12 item urutan, masing-masing maksimal 80 karakter.')
          const items = (q.items as string[]).map((item) => item.trim())
          if (!unique(items)) throw new Error('Gunakan item yang berbeda agar urutannya tidak ambigu.')
          return { ...base, type: q.type, prompt: (q.prompt as string).trim(), items }
        }
        case 'hotspot': {
          if (!text(q.prompt, 500) || !Array.isArray(q.spots) || q.spots.length < 2 || q.spots.length > 8) throw new Error('Isi pertanyaan dan 2–8 titik pada gambar.')
          if (!validImageSource(typeof q.imageUrl === 'string' ? q.imageUrl.trim() : q.imageUrl) || !text(q.imageAlt, 160)) throw new Error('Tambahkan gambar HTTPS/unggahan PNG, JPG, atau WebP dan deskripsi gambarnya.')
          if (q.spots.some((spot) => !record(spot) || !text(spot.id, 100) || !text(spot.label, 40) || typeof spot.x !== 'number' || !Number.isFinite(spot.x) || spot.x < 0 || spot.x > 100 || typeof spot.y !== 'number' || !Number.isFinite(spot.y) || spot.y < 0 || spot.y > 100)) throw new Error('Setiap titik butuh ID, label maksimal 40 karakter, dan posisi 0–100.')
          const spots = (q.spots as HotspotQuestion['spots']).map((spot) => ({ id: spot.id, label: spot.label.trim(), x: Math.round(spot.x * 10) / 10, y: Math.round(spot.y * 10) / 10 }))
          if (!unique(spots.map((spot) => spot.id)) || !unique(spots.map((spot) => spot.label))) throw new Error('Gunakan ID dan label titik yang berbeda agar jawabannya tidak ambigu.')
          return { ...base, type: q.type, prompt: (q.prompt as string).trim(), imageUrl: (q.imageUrl as string).trim(), imageAlt: (q.imageAlt as string).trim(), spots }
        }
        default: throw new Error('Jenis permainan belum dikenal.')
      }
    } catch (error) { throw new Error(`Periksa soal ${index + 1}: ${error instanceof Error ? error.message : 'Isi soal tidak valid.'}`) }
  })
  const cover = validateArcadeCover(value.cover)
  if (flow?.mode === 'assessment' && questions.some((question) => !ASSESSMENT_QUESTION_TYPES.includes(question.type as typeof ASSESSMENT_QUESTION_TYPES[number]))) {
    throw new Error('Asesmen hanya mendukung soal pilihan ganda dan benar/salah.')
  }
  let mission: ArcadeMissionConfig | undefined
  if (flow?.mode === 'mission') {
    const m = value.mission
    if (!record(m) || !Array.isArray(m.stages) || m.stages.length < 1 || m.stages.length > MISSION_MAX_STAGES) throw new Error(`Misi membutuhkan 1–${MISSION_MAX_STAGES} tahap berurutan.`)
    const known = new Set(questions.map((question) => question.id))
    const used = new Set<string>()
    const stages = (m.stages as unknown[]).map((stage: unknown, index: number): ArcadeMissionStageConfig => {
      if (!record(stage) || !text(stage.title, 80)) throw new Error(`Nama tahap ${index + 1} wajib diisi, maksimal 80 karakter.`)
      if (typeof stage.instructions === 'string' && stage.instructions.length > 300) throw new Error(`Petunjuk tahap ${index + 1} maksimal 300 karakter.`)
      if (!Number.isInteger(stage.seconds) || Number(stage.seconds) < 10 || Number(stage.seconds) > 7200) throw new Error(`Waktu tahap ${index + 1} harus 10–7200 detik.`)
      if (!Number.isInteger(stage.passing_score) || Number(stage.passing_score) < 1 || Number(stage.passing_score) > 100) throw new Error(`Ambang lulus tahap ${index + 1} harus 1–100.`)
      if (!Array.isArray(stage.question_ids) || stage.question_ids.length < 1 || stage.question_ids.some((id: unknown) => typeof id !== 'string' || !known.has(id))) throw new Error(`Pilih minimal satu soal untuk tahap ${index + 1}.`)
      const ids = [...new Set(stage.question_ids as string[])]
      if (ids.length !== (stage.question_ids as string[]).length) throw new Error(`Soal yang sama tidak boleh dipakai dua kali dalam tahap ${index + 1}.`)
      for (const id of ids) {
        if (used.has(id)) throw new Error('Setiap soal hanya boleh dipakai pada satu tahap misi.')
        used.add(id)
      }
      return { id: `stage-${index + 1}`, title: stage.title.trim(), instructions: typeof stage.instructions === 'string' ? stage.instructions.trim() : '', seconds: Number(stage.seconds), passing_score: Number(stage.passing_score), question_ids: ids }
    })
    const attempts = m.attempts_per_stage === null || m.attempts_per_stage === undefined ? null : m.attempts_per_stage
    if (attempts !== null && (!Number.isInteger(attempts) || Number(attempts) < 1 || Number(attempts) > MISSION_MAX_ATTEMPTS)) throw new Error(`Jumlah percobaan tahap harus 1–${MISSION_MAX_ATTEMPTS}, atau kosongkan untuk tidak terbatas.`)
    const cooldown = m.cooldown_minutes ?? 0
    if (!Number.isInteger(cooldown) || Number(cooldown) < 0 || Number(cooldown) > 1440) throw new Error('Jeda percobaan ulang harus 0–1440 menit.')
    mission = { stages, attempts_per_stage: attempts === null ? null : Number(attempts), cooldown_minutes: Number(cooldown) }
  }
  return { id: value.id, revision: value.revision as number, title: value.title.trim(), description: value.description.trim(), ...(cover ? { cover } : {}), ...(flow ? { flow } : {}), ...(assessment ? { assessment } : {}), ...(mission ? { mission } : {}), questions }
}

const pairs: Pair[] = [{ id: 'cat', left: 'Cat', right: 'Kucing' }, { id: 'dog', left: 'Dog', right: 'Anjing' }, { id: 'bird', left: 'Bird', right: 'Burung' }]

export const PRACTICE_QUESTIONS = {
  'word-search': { id: 'alam', type: 'word-search', title: 'Pemanasan di alam', difficulty: 'easy', seconds: 30, words: ['HUTAN', 'LAUT', 'BUMI'] },
  memory: { id: 'memory', type: 'memory', title: 'Ingat pasangan hewan', seconds: 45, pairs },
  'multiple-choice': { id: 'multiple', type: 'multiple-choice', title: 'Pilih yang tepat', seconds: 30, prompt: 'Manakah bahasa Inggris dari buku?', options: ['Book', 'Chair', 'Table', 'Door'], answer: 0 },
  'image-quiz': { id: 'picture', type: 'image-quiz', title: 'Kenali logo ini', seconds: 30, prompt: 'Logo aplikasi apakah ini?', imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: 'Maskot robot biru dengan cincin di sekelilingnya', options: ['UtiPlay', 'UtiClass', 'Kalkulator', 'Kamera'], answer: 0 },
  scramble: { id: 'sentence', type: 'scramble', title: 'Susun kalimatnya', seconds: 40, tokens: ['I', 'love', 'learning', 'English'] },
  matching: { id: 'match', type: 'matching', title: 'Pasangkan artinya', seconds: 40, pairs },
  fill: { id: 'fill', type: 'fill', title: 'Lengkapi kalimat', seconds: 40, sentence: 'I *go* to *school* every day.', distractors: ['eat', 'house'] },
  grouping: { id: 'groups', type: 'grouping', title: 'Masukkan ke tabel yang tepat', seconds: 40, groups: [{ id: 'animals', title: 'Hewan', items: ['Kucing', 'Anjing'] }, { id: 'fruits', title: 'Buah', items: ['Apel', 'Pisang'] }] },
  'true-false': { id: 'bumi', type: 'true-false', title: 'Jelajah angkasa', seconds: 30, prompt: 'Bumi mengelilingi Matahari.', answer: true },
  'audio-quiz': { id: 'audio-notes', type: 'audio-quiz', title: 'Dengarkan dan hitung', seconds: 30, prompt: 'Berapa bunyi yang kamu dengar?', audioUrl: SAMPLE_AUDIO_URL, options: ['Dua', 'Tiga', 'Empat', 'Lima'], answer: 1, explanation: 'Terdengar tiga bunyi pendek, dengan jeda di antaranya.' },
  ordering: { id: 'morning', type: 'ordering', title: 'Urutan pagi', seconds: 40, prompt: 'Urutkan kegiatan pagi dari yang pertama.', items: ['Bangun tidur', 'Mandi', 'Sarapan', 'Berangkat sekolah'] },
  hotspot: { id: 'robot-parts', type: 'hotspot', title: 'Bagian maskot', seconds: 40, prompt: 'Pasang label pada bagian maskot yang tepat.', imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: 'Maskot robot biru dengan cincin di sekelilingnya', spots: [{ id: 'head', label: 'Kepala', x: 50, y: 22 }, { id: 'body', label: 'Badan', x: 50, y: 68 }, { id: 'ring', label: 'Cincin', x: 12, y: 50 }] },
} satisfies { [Type in QuestionType]: ArcadeQuestion & { type: Type } }

export const SAMPLE_MIXED_PACK: ArcadePack = {
  id: 'arcade-campuran', revision: 2, title: 'Arcade Campuran', description: 'Cari kata, ingat pasangan, jawab kuis, dan dengarkan bunyinya. Semua dalam satu putaran.', cover: { preset: 'controller' },
  questions: Object.values(PRACTICE_QUESTIONS),
}

export const SAMPLE_ARCADE_PACK: ArcadePack = {
  id: 'jelajah-kata', revision: 1, title: 'Jelajah Kata', description: 'Tiga papan, satu putaran. Temukan kata dan rebut tambahan waktu!', cover: { preset: 'cards' },
  questions: [
    PRACTICE_QUESTIONS['word-search'],
    { id: 'hewan', type: 'word-search', title: 'Animal rush', difficulty: 'easy', seconds: 30, words: ['CAT', 'DOG', 'BIRD', 'FISH'] },
    { id: 'angkasa', type: 'word-search', title: 'Terbang lebih jauh', difficulty: 'medium', seconds: 30, words: ['PLANET', 'BULAN', 'BINTANG', 'MATAHARI', 'ROKET'] },
  ],
}
export const ARCADE_PRACTICE_PACKS = [
  { key: 'mixed', pack: SAMPLE_MIXED_PACK, caption: 'Coba semua jenis permainan Arcade.' },
  { key: 'words', pack: SAMPLE_ARCADE_PACK, caption: 'Tiga papan khusus mencari kata.' },
] as const
export const ARCADE_TYPE_PRACTICES = (Object.keys(PRACTICE_QUESTIONS) as QuestionType[]).map(type => ({
  key: type,
  pack: {
    id: `latihan-${type}`, revision: 1, title: QUESTION_LABELS[type],
    description: 'Coba jenis permainan ini. Buat paket sendiri atau campurkan dengan jenis lain di Studio Arcade.',
    cover: { preset: 'cards' } as const, questions: [PRACTICE_QUESTIONS[type]],
  } satisfies ArcadePack,
}))
export type ArcadePracticeSample = typeof ARCADE_PRACTICE_PACKS[number]['key'] | QuestionType
export function isArcadePracticeSample(sample: string | null): sample is ArcadePracticeSample {
  return [...ARCADE_PRACTICE_PACKS, ...ARCADE_TYPE_PRACTICES].some(item => item.key === sample)
}
export function practicePack(sample: string | null): ArcadePack {
  return [...ARCADE_PRACTICE_PACKS, ...ARCADE_TYPE_PRACTICES].find((item) => item.key === sample)?.pack ?? SAMPLE_MIXED_PACK
}
export function practicePackLabel(pack: ArcadePack): string {
  const kinds = new Set(pack.questions.map((question) => question.type)).size
  return `${pack.title} · ${kinds > 1 ? kinds + ' jenis' : pack.questions.length + (pack.questions.every(question => question.type === 'word-search') ? ' papan' : ' soal')}`
}

export const SAMPLE_AUDIO_PACK: ArcadePack = {
  id: 'tebak-audio', revision: 1, title: 'Tebak Audio', description: 'Dengarkan tiga nada, lalu pilih jawabanmu.', questions: [PRACTICE_QUESTIONS['audio-quiz']],
}

export const SAMPLE_TRUE_FALSE_PACK: ArcadePack = {
  id: 'benar-atau-salah', revision: 1, title: 'Benar atau Salah', description: 'Tiga pernyataan, dua pilihan. Baca dengan teliti dan kejar poinmu!',
  questions: [
    PRACTICE_QUESTIONS['true-false'],
    { id: 'laba-laba', type: 'true-false', title: 'Kenali hewan', seconds: 30, prompt: 'Laba-laba memiliki enam kaki.', answer: false },
    { id: 'kosakata', type: 'true-false', title: 'Kosakata sehari-hari', seconds: 30, prompt: 'Book dalam bahasa Inggris berarti buku.', answer: true },
  ],
}
