import { GAME_NAMES, type GameAccess, type GameCatalog, type GameStatus, type ManagedGame } from '../../src/games/game-visibility'

export function gameVisibilityFixture(overrides: Partial<Record<ManagedGame, GameStatus>> = {}, superadmin = false): GameCatalog {
  const entries = (Object.keys(GAME_NAMES) as ManagedGame[]).map(game => {
    const status = overrides[game] ?? 'public'
    const entry: GameAccess = { status, effective_status: status, available: status === 'public' || status === 'admin_only' && superadmin }
    return [game, entry] as const
  })
  return { games: Object.fromEntries(entries) as GameCatalog['games'], superadmin, tournament_enabled: true }
}
