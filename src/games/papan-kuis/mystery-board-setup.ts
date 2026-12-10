import type { MysteryBoardBank, MysteryBoardConfigInput } from '../../services/mystery-board-api'

export const MYSTERY_BOARD_DEFAULT_CONFIG: MysteryBoardConfigInput = {
  team_count: 3,
  tiles_per_team: 3,
  rounds: 2,
  risk: 'medium',
  bombs_per_team: 1,
  points_per_question: 100,
  wrong_penalty: 0,
  seconds_per_question: 20,
  timing_mode: 'question',
  prefer_hard_bombs: true,
  topic_filter: null,
}

type BoardSize = Pick<MysteryBoardConfigInput, 'team_count' | 'tiles_per_team' | 'rounds' | 'risk' | 'bombs_per_team'>

export function mysteryBoardQuestionNeeds(config: BoardSize) {
  const tiles = config.team_count * config.tiles_per_team
  const total = tiles * config.rounds
  if (config.risk === 'easy') return { total, bombs: 0 }
  const bombsPerTeam = Math.max(1, Math.min(config.tiles_per_team - 1, config.bombs_per_team))
  const roundOne = Math.min(tiles, config.team_count * bombsPerTeam)
  const roundTwo = config.rounds === 2 ? Math.min(tiles, Math.max(roundOne, Math.min(10, Math.floor(tiles / 2)))) : 0
  return { total, bombs: roundOne + roundTwo }
}

export function mysteryBoardTopic(bank: MysteryBoardBank | null, filter: string | null | undefined) {
  if (!filter) return undefined
  return bank?.topics.find((topic) => topic.name.toLowerCase() === filter.toLowerCase())
}
