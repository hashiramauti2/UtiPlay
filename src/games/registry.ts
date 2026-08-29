export type GameCapability = 'host' | 'controller' | 'realtime' | 'audio'

export type GameDefinition = {
  slug: string
  version: string
  displayName: string
  description: string
  capabilities: readonly GameCapability[]
  protocolVersion: string
  load: () => Promise<unknown>
}

export const gameRegistry: readonly GameDefinition[] = [
  {
    slug: 'duel-rasi-word-pull',
    version: '0.1.0',
    displayName: 'Duel Rasi: Word Pull',
    description: 'Tarik Word Star bersama tim dengan jawaban kosakata yang tepat.',
    capabilities: ['host', 'controller', 'realtime', 'audio'],
    protocolVersion: 'word-pull.v1',
    load: () => import('./word-pull/game-definition'),
  },
]

export function getGame(slug: string): GameDefinition | undefined {
  return gameRegistry.find((game) => game.slug === slug)
}
