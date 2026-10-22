import type { IconName } from '../../ui/Icon'
import type { ArcadeFlow } from './content'

export type ArcadeArena = 'all' | ArcadeFlow['mode']
export const ARCADE_ARENAS: { id: ArcadeArena; label: string; icon: IconName; tag: string; description: string }[] = [
  { id: 'all', label: 'Semua Arena', icon: 'game', tag: 'BEBAS PILIH', description: 'Jelajahi semua tantangan.' },
  { id: 'sprint', label: 'Sprint', icon: 'bolt', tag: 'KEJAR WAKTU', description: 'Satu timer. Terus melaju!' },
  { id: 'staged', label: 'Per Babak', icon: 'layers', tag: 'TAKLUKKAN BABAK', description: 'Jeda di antara babak.' },
  { id: 'learn', label: 'Belajar', icon: 'school', tag: 'NAIKKAN SKILL', description: 'Jawab, pahami, lalu lanjut.' },
]
export function readArcadeCatalogFilters(search: string) {
  const params = new URLSearchParams(search)
  const mode = params.get('mode')
  const page = Number(params.get('page') ?? 1)
  return { mode: ARCADE_ARENAS.some(arena => arena.id === mode) ? mode as ArcadeArena : 'all' as ArcadeArena,
    subject: params.get('subject')?.slice(0, 64) || 'Semua', search: params.get('search')?.slice(0, 120) ?? '',
    page: Number.isSafeInteger(page) && page > 0 && page <= 1_000_000 ? page : 1 }
}
export function arenaDuration(flow?: ArcadeFlow | null): string {
  if (!flow || flow.mode === 'learn') return 'Waktu per soal'
  const seconds = flow.seconds
  const time = seconds % 60 === 0 ? `${seconds / 60} menit` : seconds > 60 ? `${Math.floor(seconds / 60)} menit ${seconds % 60} detik` : `${seconds} detik`
  return time + (flow.mode === 'staged' ? ' / babak' : ' total')
}
