import { describe, expect, it } from 'vitest'
import { gameRegistry, getGame } from '../games/registry'

describe('game registry', () => {
  it('registers the MVP game with its compatibility contract', () => {
    const game = getGame('duel-rasi-word-pull')

    expect(game).toBe(gameRegistry[0])
    expect(game?.protocolVersion).toBe('word-pull.v1')
    expect(game?.capabilities).toEqual(['host', 'controller', 'realtime', 'audio'])
  })

  it('keeps the game module behind a lazy loader', async () => {
    await expect(gameRegistry[0].load()).resolves.toMatchObject({ wordPullGame: { slug: 'duel-rasi-word-pull' } })
  })
})
