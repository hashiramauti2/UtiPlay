import { createContext, useContext } from 'react'

export const GAME_NAMES = {
  'language-lab': 'SpeakQuest',
  arcade: 'Arcade',
  'cari-kata': 'Cari Kata',
  'classroom-action': 'Classroom Action',
  'duel-rasi-word-pull': 'Duel Rasi',
  'pick-a-side-camera-quiz': 'Pick A Side',
  'mystery-board': 'Mystery Board',
  battle: 'Battle',
  'live-arena': 'Live Arena',
  'live-tournament': 'Live Tournament',
} as const

export type ManagedGame = keyof typeof GAME_NAMES
export type GameStatus = 'public' | 'admin_only' | 'locked'
export type GameAccess = { status: GameStatus; effective_status: GameStatus; available: boolean }
export type GameCatalog = { games: Record<ManagedGame, GameAccess>; superadmin: boolean; tournament_enabled: boolean }
export const GAME_STATUS_LABEL: Record<GameStatus, string> = { public: 'Publik', admin_only: 'Pratinjau admin', locked: 'Ditutup' }

export function gameAccessLabel(access?: GameAccess): string {
  if (!access) return 'Status belum tersedia'
  if (access.effective_status === 'locked') return 'Terkunci'
  if (access.effective_status === 'admin_only') return access.available ? 'Pratinjau admin' : 'Segera Hadir'
  return 'Tersedia'
}

export function pinGame(pin: string): ManagedGame | undefined {
  if (/^T\d{6}$/.test(pin)) return 'live-tournament'
  if (/^B\d{6}$/.test(pin)) return 'battle'
  if (/^L\d{6}$/.test(pin)) return 'live-arena'
}

export const GameVisibilityContext = createContext<{
  catalog?: GameCatalog
  failed: boolean
  saving: boolean
  refresh: () => void
  update: (game: ManagedGame, status: GameStatus) => Promise<void>
}>({ failed: false, saving: false, refresh: () => {}, update: async () => {} })

export function useGameVisibility() {
  return useContext(GameVisibilityContext)
}
