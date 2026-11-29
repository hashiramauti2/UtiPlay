import { describe, expect, it } from 'vitest'
import { gameRegistry, getGame } from '../games/registry'

describe('game registry', () => {
  it('registers the MVP game with its compatibility contract', () => {
    const game = getGame('duel-rasi-word-pull')

    expect(game).toBe(gameRegistry[0])
    expect(game?.protocolVersion).toBe('word-pull.v1')
    expect(game?.capabilities).toEqual(['host', 'controller', 'realtime', 'audio', 'fullscreen'])
    expect(game?.launchPath).toBe('?view=host&online=1')
    expect(game?.presentation).toMatchObject({
      category: 'Kosakata & kolaborasi',
      players: '2 tim',
      theme: 'duel-rasi',
    })
  })

  it('registers Pick A Side as a camera host without a controller', () => {
    const game = getGame('pick-a-side-camera-quiz')

    expect(game).toBe(gameRegistry[1])
    expect(game?.protocolVersion).toBe('pick-a-side.v1')
    expect(game?.capabilities).toEqual(['host', 'realtime', 'audio', 'camera', 'fullscreen'])
    expect(game?.capabilities).not.toContain('controller')
    expect(game?.launchPath).toBe('?game=pick-a-side-camera-quiz&view=host')
    expect(game?.presentation).toMatchObject({
      category: 'Gerak & pilihan cepat',
      players: 'Seluruh kelas',
      theme: 'pick-a-side',
    })
  })

  it('registers Mystery Board inside Classroom Action with lazy loader', async () => {
    const game = getGame('mystery-board')

    expect(game).toBe(gameRegistry[2])
    expect(game?.mode).toBe('classroom-action')
    expect(game?.protocolVersion).toBe('mystery-board.v1')
    expect(game?.capabilities).toEqual(['host', 'audio', 'fullscreen'])
    expect(game?.launchPath).toBe('?game=mystery-board')
    expect(game?.presentation).toMatchObject({
      category: 'Kuis tim & strategi',
      players: '2–4 tim',
      theme: 'mystery-board',
    })
    await expect(game?.load()).resolves.toMatchObject({ mysteryBoardGame: { slug: 'mystery-board' } })
  })

  it('keeps the game module behind a lazy loader', async () => {
    await expect(gameRegistry[0].load()).resolves.toMatchObject({ wordPullGame: { slug: 'duel-rasi-word-pull' } })
    await expect(gameRegistry[1].load()).resolves.toMatchObject({ pickASideGame: { slug: 'pick-a-side-camera-quiz' } })
  })

  it('exposes the Arcade lobby with its competitive contract and its own loader', async () => {
    const game = getGame('arcade')
    expect(game?.capabilities).toEqual(['solo', 'audio', 'fullscreen'])
    expect(game?.launchPath).toBe('?game=arcade&view=play')
    await expect(game?.load()).resolves.toMatchObject({ arcadeGame: { protocolVersion: 'arcade.competitive.v1' } })
  })
})
