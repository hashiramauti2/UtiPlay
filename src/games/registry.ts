export type GameCapability = 'host' | 'controller' | 'realtime' | 'audio' | 'camera' | 'fullscreen'

export type GamePresentation = {
  category: string
  badge: string
  duration: string
  players: string
  device: string
  theme: 'duel-rasi' | 'pick-a-side'
}

export type GameDefinition = {
  slug: string
  version: string
  displayName: string
  description: string
  launchPath: string
  capabilities: readonly GameCapability[]
  protocolVersion: string
  presentation: GamePresentation
  load: () => Promise<unknown>
}

export const gameRegistry: readonly GameDefinition[] = [
  {
    slug: 'duel-rasi-word-pull',
    version: '0.1.0',
    displayName: 'Duel Rasi: Word Pull',
    description: 'Tarik Word Star bersama tim dengan jawaban kosakata yang tepat.',
    launchPath: '?view=host&online=1',
    capabilities: ['host', 'controller', 'realtime', 'audio'],
    protocolVersion: 'word-pull.v1',
    presentation: {
      category: 'Kosakata & kolaborasi',
      badge: 'Team battle',
      duration: '10–15 menit',
      players: '2 tim',
      device: 'Host + ponsel tim',
      theme: 'duel-rasi',
    },
    load: () => import('./word-pull/game-definition'),
  },
  {
    slug: 'pick-a-side-camera-quiz',
    version: '1.0.0',
    displayName: 'Pick A Side',
    description: 'Jawab dengan bergerak ke sisi A atau B di depan kamera kelas.',
    launchPath: '?game=pick-a-side-camera-quiz&view=host',
    capabilities: ['host', 'realtime', 'audio', 'camera', 'fullscreen'],
    protocolVersion: 'pick-a-side.v1',
    presentation: {
      category: 'Gerak & pilihan cepat',
      badge: 'Whole class',
      duration: '8–12 menit',
      players: 'Seluruh kelas',
      device: 'Laptop + kamera opsional',
      theme: 'pick-a-side',
    },
    load: () => import('./pick-a-side/game-definition'),
  },
]

export function getGame(slug: string): GameDefinition | undefined {
  return gameRegistry.find((game) => game.slug === slug)
}
