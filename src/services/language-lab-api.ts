import { playApi } from './play-api'

export type LabKind = 'listen-choice' | 'listen-order' | 'listen-type' | 'speak-read' | 'speak-shadow' | 'speak-response'
export const LAB_LABELS: Record<LabKind, string> = {
  'listen-choice': 'Dengar & pilih', 'listen-order': 'Dengar & susun', 'listen-type': 'Dikte',
  'speak-read': 'Baca & ucapkan', 'speak-shadow': 'Dengar & tirukan', 'speak-response': 'Respons percakapan',
}
export type LabTask = { kind: LabKind; prompt: string; target: string; explanation: string; choices: string[]; alternatives: string[] }
export const LAB_DIFFICULTIES = { dasar: 'Dasar', menengah: 'Menengah' }
export type LabDifficulty = keyof typeof LAB_DIFFICULTIES
export type LabPack = { id: string; title: string; description: string; visibility: 'private' | 'public'; revision: number; difficulty?: LabDifficulty; starter?: boolean; can_edit?: boolean; edit_id?: string | null; levels: { title: string; tasks: LabTask[] }[] }
export type LabCatalog = { id: string; title: string; description: string; difficulty?: LabDifficulty; starter?: boolean; levels: { number: number; title: string; count: number; unlocked: boolean; mastered: boolean; best_score: number | null; resume: string | null }[] }
export type LabSource = 'microphone' | 'typing' | 'choice' | 'order' | 'reading'
export type LabAttempt = { index: number; kind: LabKind; answer: string; source: LabSource; skill: 'speaking' | 'listening' | 'typing' | 'reading'; at: string; correct: boolean; score: number; target: string; explanation: string }
export type LabSummary = { id: string; pack_id: string; title: string; level: number; level_title: string; phase: 'playing' | 'finished' | 'expired'; count: number; answered: number; score: number; mastered: boolean; skills: Partial<Record<LabAttempt['skill'], number>>; created_at: string; finished_at: string | null }
export type LabRun = LabSummary & { sequence: number; index: number; expires_at: string; task: { kind: LabKind; prompt: string; speech_text: string; audio_url?: string | null; text: string | null; choices: string[]; words: string[] } | null; attempts: LabAttempt[]; review: { kind: LabKind; prompt: string; target: string; explanation: string; attempts: LabAttempt[] }[] | null }
export type LabPage<T> = { data: T[]; meta: { page: number; last_page: number } }
export type LabCatalogPage = LabPage<LabCatalog> & { continue?: LabSummary | null }
type Data<T> = { data: T }
export const labApi = {
  catalog: (page = 1, pack = '') => playApi.readLanguageLab<LabCatalogPage>('/catalog?' + new URLSearchParams({ page: String(page), pack })),
  history: (page = 1) => playApi.readLanguageLab<LabPage<LabSummary>>('/runs?page=' + page),
  start: (pack_id: string, level: number, request_id: string) => playApi.writeLanguageLab<Data<LabRun>>('/runs', { pack_id, level, request_id }).then(v => v.data),
  run: (id: string) => playApi.readLanguageLab<Data<LabRun>>('/runs/' + encodeURIComponent(id)).then(v => v.data),
  command: (run: LabRun, input: { action: 'answer' | 'next'; answer?: string; source?: LabSource }, command_id: string) =>
    playApi.writeLanguageLab<Data<LabRun>>('/runs/' + encodeURIComponent(run.id) + '/commands', { ...input, sequence: run.sequence, command_id }).then(v => v.data),
  packs: (page = 1) => playApi.readLanguageLab<LabPage<Pick<LabPack, 'id' | 'title' | 'visibility' | 'revision'>>>('/packs?page=' + page),
  edit: (id: string) => playApi.readLanguageLab<Data<LabPack>>('/packs/' + encodeURIComponent(id)).then(v => v.data),
  save: (pack: LabPack, visibility: LabPack['visibility']) => playApi.writeLanguageLab<Data<LabPack>>('/packs' + (pack.id ? '/' + encodeURIComponent(pack.edit_id ?? pack.id) : ''), { ...pack, visibility }, pack.id ? 'PUT' : 'POST').then(v => v.data),
}
export function labError(error: unknown): string {
  return error instanceof Error ? error.message : 'Latihan belum dapat dimuat. Coba lagi.'
}
