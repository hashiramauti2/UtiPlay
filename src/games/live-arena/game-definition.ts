export const liveArenaGame = { slug: 'live-arena', protocolVersion: 'live-quiz.v1' } as const
export const battleGame = { slug: 'battle', protocolVersion: 'battle-private.v1' } as const

export type LiveArenaMode = 'live-quiz' | 'arcade-race' | 'battle-royale' | 'boss-raid'

export const LIVE_MODE_LABELS: Record<LiveArenaMode, string> = {
  'arcade-race': 'Arcade Race',
  'battle-royale': 'Battle Royale',
  'boss-raid': 'Boss Raid',
  'live-quiz': 'Live Quiz',
}
