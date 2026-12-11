import { demoQuestions, type DemoQuestion, type Difficulty } from './demo-questions'

export const BOARD_SIZES = [6, 8, 9, 10, 12, 15, 16, 18, 20] as const
export const TURN_OPTIONS = [3, 4, 5] as const
export const ROUND_OPTIONS = [1, 2] as const
export const QUESTION_SECONDS = 20

const GRID_COLUMNS: Record<number, number> = {
  4: 2, 6: 3, 8: 4, 9: 3, 10: 5, 12: 4, 15: 5, 16: 4,
  18: 6, 20: 5, 24: 6, 25: 5, 28: 7, 30: 6, 32: 8, 35: 7,
  36: 6, 40: 8, 42: 7, 48: 8,
}

export function computeColumns(size: number): number {
  if (size <= 3) return Math.max(2, size)
  if (GRID_COLUMNS[size]) return GRID_COLUMNS[size]
  if (size >= 50) return 10
  return Math.max(3, Math.ceil(Math.sqrt(size)))
}

export const POINTS = {
  normal: { correct: 100, miss: 0 },
  bomb: { correct: 150, miss: -50 },
  bombThrown: { correct: 100, miss: -50 },
} as const

export const RISK_LABEL = { easy: 'Santai', medium: 'Waspada' } as const

const TILE_REVEAL_MS = { normal: 1150, bomb: 1500 }
const ANSWER_CHECK_MS = 750

export type BoardSize = number
export type Risk = keyof typeof RISK_LABEL
export type RoundCount = 1 | 2
export type RoundStage = 1 | 2 | 'sudden-death'
export type Team = { name: string; players: string[] }

export type TieResolution =
  | 'score'
  | 'sudden-death-score'
  | 'sudden-death-time'
  | 'total-time'
  | 'shared'

export type MatchConfig = {
  size: BoardSize
  risk: Risk
  turns: number
  rounds?: RoundCount
  preferHardBombs?: boolean
  teams: Team[]
  questions?: readonly DemoQuestion[]
}

export type Outcome = {
  kind: 'correct' | 'wrong' | 'timeout'
  delta: number
  team: number
  choice: number | null
  remainingMs: number
  thrownFrom?: number | null
}

export type Tile = {
  question: DemoQuestion
  kind: 'normal' | 'bomb'
  prizeName?: string
  outcome?: Outcome
}

export type TurnHistoryEntry = {
  roundStage: RoundStage
  turn: number
  tile: number
  team: number
  ownerTeam: number
  thrownFrom: number | null
  player: string
  tileKind: Tile['kind']
  outcome: Outcome['kind']
  delta: number
  remainingMs: number
}

export type SuddenDeathState = {
  teams: number[]
  cursor: number
  cycle: number
  cycleTimeMs: number[]
}

export type BombDifficultySummary = {
  preferHard: boolean
  bombsNeeded: number
  hardAvailable: number
  hardUsed: number
  fallbackUsed: number
}

export type Phase =
  | { kind: 'waiting' }
  | { kind: 'draw'; path: number[]; tile: number; startedAt: number; stepMs: number; until: number }
  | { kind: 'reveal'; tile: number; until: number }
  | { kind: 'bomb-choice'; tile: number }
  | { kind: 'question'; tile: number; answeringTeam: number; thrownFrom: number | null; startedAt: number; until: number }
  | { kind: 'checking'; tile: number; answeringTeam: number; thrownFrom: number | null; choice: number; remainingMs: number; until: number }
  | { kind: 'result'; tile: number; answeringTeam: number; thrownFrom: number | null; until: number }
  | { kind: 'round-break' }
  | { kind: 'sudden-death-intro'; tiedTeams: number[] }
  | { kind: 'finished' }

export type Match = {
  config: Omit<MatchConfig, 'questions'>
  roundStage: RoundStage
  tiles: Tile[]
  scores: number[]
  correctTimeMs: number[]
  sdCorrectTimeMs: number[]
  throwsLeft: number[]
  playerCursors: number[]
  turn: number
  phase: Phase
  history: TurnHistoryEntry[]
  questionPool: DemoQuestion[]
  poolOffset: number
  roundTwoPools: { bombs: DemoQuestion[]; normals: DemoQuestion[] } | null
  teamBombSlots: Array<Array<'normal' | 'bomb'>> | null
  suddenDeath: SuddenDeathState | null
  suddenDeathTile: Tile | null
  bombDifficulty: BombDifficultySummary
  tieResolution: TieResolution | null
}

function shuffle<T>(input: readonly T[], random: () => number): T[] {
  const items = [...input]
  for (let last = items.length - 1; last > 0; last -= 1) {
    const other = Math.floor(random() * (last + 1))
    const item = items[last]
    items[last] = items[other]
    items[other] = item
  }
  return items
}

export function getQuestionSeconds(question?: DemoQuestion | null): number {
  const seconds = question?.seconds
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 10 && seconds <= 300
    ? Math.round(seconds)
    : QUESTION_SECONDS
}

export function scoreDelta(value: number): string {
  if (value > 0) return `+${value}`
  return value < 0 ? `−${Math.abs(value)}` : '0'
}

export function formatRemainingSeconds(ms: number): string {
  return `${(Math.max(0, ms) / 1000).toFixed(1).replace('.', ',')} dtk`
}

export function isInteractiveKeyboardTarget(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true
  return event.target instanceof Element
    && Boolean(event.target.closest('input, textarea, select, button, a[href], summary, [role="button"], [role="link"], [contenteditable="true"]'))
}

export function summarizeQuestionPool(
  questions: readonly DemoQuestion[],
  size: number,
  teamCount: number,
  risk: Risk,
  rounds: RoundCount,
): { easy: number; medium: number; hard: number; total: number; bombsNeeded: number; mainNeeded: number; reserveAvailable: number } {
  const counts = { easy: 0, medium: 0, hard: 0 }
  for (const question of questions) {
    const level: Difficulty = question.difficulty ?? 'medium'
    counts[level] += 1
  }
  const b1 = computeBombCount(size, teamCount, risk, 1)
  const b2 = rounds === 2 ? computeBombCount(size, teamCount, risk, 2) : 0
  const mainNeeded = size * rounds
  return {
    ...counts,
    total: questions.length,
    bombsNeeded: b1 + b2,
    mainNeeded,
    reserveAvailable: Math.max(0, questions.length - mainNeeded),
  }
}

export function computeBombCount(size: number, teamCount: number, risk: Risk, stage: 1 | 2): number {
  if (risk === 'easy') return 0
  if (stage === 1) {
    // Babak 1 (Sapu Bersih): each team receives the exact same bomb quota.
    const perTeam = size / teamCount >= 8 ? 2 : 1
    return Math.min(size, teamCount * perTeam)
  }
  // Babak 2 (Bom Misteri): roughly half the board is bombs (e.g. 10 out of 20).
  return Math.max(teamCount, Math.min(10, Math.floor(size / 2)))
}

function buildRoundTilesFromPools(
  bombQuestions: readonly DemoQuestion[],
  normalQuestions: readonly DemoQuestion[],
  size: number,
  teamCount: number,
  risk: Risk,
  stage: 1 | 2,
  random: () => number,
): {
  tiles: Tile[]
  teamBombSlots: Array<Array<'normal' | 'bomb'>> | null
} {
  const bombCount = Math.min(bombQuestions.length, computeBombCount(size, teamCount, risk, stage))
  const kinds = shuffle(
    Array.from({ length: size }, (_, index) => (index < bombCount ? 'bomb' : 'normal')),
    random,
  )

  let bombCursor = 0
  let normalCursor = 0
  const tiles: Tile[] = kinds.map((kind) => {
    if (kind === 'bomb' && bombCursor < bombQuestions.length) {
      const question = bombQuestions[bombCursor]
      bombCursor += 1
      return { question, kind: 'bomb' }
    }
    const question = normalQuestions[normalCursor] ?? bombQuestions[bombCursor]
    if (normalCursor < normalQuestions.length) normalCursor += 1
    else bombCursor += 1
    return { question, kind: 'normal' }
  })

  let teamBombSlots: Array<Array<'normal' | 'bomb'>> | null = null
  if (stage === 1 && risk === 'medium' && teamCount > 0) {
    const turns = Math.floor(size / teamCount)
    const perTeamBombs = Math.floor(bombCount / teamCount)
    teamBombSlots = Array.from({ length: teamCount }, () =>
      shuffle(
        Array.from({ length: turns }, (_, idx) => (idx < perTeamBombs ? 'bomb' : 'normal')),
        random,
      ),
    )
  }

  return { tiles, teamBombSlots }
}

export function createMatch(config: MatchConfig, random = Math.random): Match {
  const rounds: RoundCount = config.rounds ?? 2
  const preferHardBombs = config.preferHardBombs ?? true
  const { questions: sourceQuestions, ...restConfig } = config
  const normalizedConfig: Omit<MatchConfig, 'questions'> = { ...restConfig, rounds, preferHardBombs }
  const rawQuestions = sourceQuestions ?? demoQuestions
  const pool = shuffle(rawQuestions, random)
  const teamCount = normalizedConfig.teams.length
  const size = normalizedConfig.size

  const b1 = computeBombCount(size, teamCount, normalizedConfig.risk, 1)
  const hasRound2 = rounds === 2 && pool.length >= size * 2
  const b2 = hasRound2 ? computeBombCount(size, teamCount, normalizedConfig.risk, 2) : 0
  const totalBombsNeeded = b1 + b2
  const totalNormalsNeeded = Math.max(0, (hasRound2 ? size * 2 : Math.min(size, pool.length)) - totalBombsNeeded)

  let r1Bombs: DemoQuestion[] = []
  let r1Normals: DemoQuestion[] = []
  let r2Bombs: DemoQuestion[] = []
  let r2Normals: DemoQuestion[] = []
  let reservePool: DemoQuestion[] = []
  let hardAvailable = 0
  let hardUsed = 0
  let fallbackUsed = 0

  if (preferHardBombs && totalBombsNeeded > 0) {
    const hard = pool.filter(q => q.difficulty === 'hard')
    const medium = pool.filter(q => (q.difficulty ?? 'medium') === 'medium')
    const easy = pool.filter(q => q.difficulty === 'easy')
    hardAvailable = hard.length

    const bombOrder = [...hard, ...medium, ...easy]
    const allBombs = bombOrder.slice(0, totalBombsNeeded)
    hardUsed = allBombs.filter(q => q.difficulty === 'hard').length
    fallbackUsed = allBombs.length - hardUsed

    const bombSet = new Set(allBombs)
    const remaining = pool.filter(q => !bombSet.has(q))
    const normalOrdered = [
      ...remaining.filter(q => q.difficulty === 'easy'),
      ...remaining.filter(q => (q.difficulty ?? 'medium') === 'medium'),
      ...remaining.filter(q => q.difficulty === 'hard'),
    ]
    const allNormals = shuffle(normalOrdered.slice(0, totalNormalsNeeded), random)
    reservePool = shuffle(normalOrdered.slice(totalNormalsNeeded), random)

    r1Bombs = allBombs.slice(0, b1)
    r2Bombs = allBombs.slice(b1, b1 + b2)
    const n1 = Math.max(0, size - r1Bombs.length)
    r1Normals = allNormals.slice(0, n1)
    r2Normals = allNormals.slice(n1)
  } else {
    hardAvailable = pool.filter(q => q.difficulty === 'hard').length
    const r1Slice = pool.slice(0, size)
    r1Bombs = r1Slice.slice(0, b1)
    r1Normals = r1Slice.slice(b1)

    if (hasRound2) {
      const r2Slice = pool.slice(size, size * 2)
      r2Bombs = r2Slice.slice(0, b2)
      r2Normals = r2Slice.slice(b2)
      reservePool = pool.slice(size * 2)
    } else {
      reservePool = pool.slice(size)
    }
    hardUsed = [...r1Bombs, ...r2Bombs].filter(q => q.difficulty === 'hard').length
    fallbackUsed = r1Bombs.length + r2Bombs.length - hardUsed
  }

  const { tiles, teamBombSlots } = buildRoundTilesFromPools(
    r1Bombs,
    r1Normals,
    size,
    teamCount,
    normalizedConfig.risk,
    1,
    random,
  )

  return {
    config: normalizedConfig,
    roundStage: 1,
    tiles,
    scores: normalizedConfig.teams.map(() => 0),
    correctTimeMs: normalizedConfig.teams.map(() => 0),
    sdCorrectTimeMs: normalizedConfig.teams.map(() => 0),
    throwsLeft: normalizedConfig.teams.map(() => 0),
    playerCursors: normalizedConfig.teams.map(() => 0),
    turn: 0,
    phase: { kind: 'waiting' },
    history: [],
    questionPool: reservePool,
    poolOffset: 0,
    roundTwoPools: hasRound2 ? { bombs: r2Bombs, normals: r2Normals } : null,
    teamBombSlots,
    suddenDeath: null,
    suddenDeathTile: null,
    bombDifficulty: {
      preferHard: preferHardBombs,
      bombsNeeded: totalBombsNeeded,
      hardAvailable,
      hardUsed,
      fallbackUsed,
    },
    tieResolution: null,
  }
}

export function getTurn(match: Match) {
  if (match.roundStage === 'sudden-death' && match.suddenDeath) {
    const sd = match.suddenDeath
    const teamIndex = sd.teams[sd.cursor % sd.teams.length]
    const team = match.config.teams[teamIndex]
    if (!team || team.players.length === 0) {
      return { team: team ?? { name: `Tim ${teamIndex + 1}`, players: [] }, teamIndex, round: sd.cycle, player: team?.name ?? `Tim ${teamIndex + 1}`, playerIndex: 0 }
    }
    const cursor = match.playerCursors[teamIndex] ?? 0
    const player = team.players[cursor % team.players.length]
    return { team, teamIndex, round: sd.cycle, player, playerIndex: cursor % team.players.length }
  }
  const teamCount = match.config.teams.length
  const teamIndex = match.turn % teamCount
  const round = Math.floor(match.turn / teamCount) + 1
  const team = match.config.teams[teamIndex]
  if (!team || team.players.length === 0) {
    return { team: team ?? { name: `Tim ${teamIndex + 1}`, players: [] }, teamIndex, round, player: team?.name ?? `Tim ${teamIndex + 1}`, playerIndex: 0 }
  }
  const cursor = match.playerCursors[teamIndex] ?? 0
  const playerIndex = cursor % team.players.length
  const player = team.players[playerIndex]
  return { team, teamIndex, round, player, playerIndex }
}

export function getTeamPlayer(match: Match, teamIndex: number): { player: string; playerIndex: number; total: number } {
  const team = match.config.teams[teamIndex]
  if (!team || team.players.length === 0) {
    return { player: team?.name ?? `Tim ${teamIndex + 1}`, playerIndex: 0, total: 0 }
  }
  const cursor = match.playerCursors[teamIndex] ?? 0
  const playerIndex = cursor % team.players.length
  return { player: team.players[playerIndex], playerIndex, total: team.players.length }
}

export function getReserveRemaining(match: Match): number {
  return Math.max(0, match.questionPool.length - match.poolOffset)
}

export function drawTile(match: Match, now: number, reducedMotion = false, random = Math.random): Match {
  if (match.phase.kind !== 'waiting' || match.roundStage === 'sudden-death') return match
  const available = match.tiles.flatMap((tile, index) => (tile.outcome ? [] : [index]))
  const [picked, ...previews] = shuffle(available, random)
  if (picked === undefined) return match

  // In Babak 1 (Sapu Bersih), swap both kind and question together so bomb tiles always keep their bomb questions.
  let nextTiles = match.tiles
  if (match.roundStage === 1 && match.teamBombSlots) {
    const teamIndex = match.turn % match.config.teams.length
    const roundSlotIndex = Math.floor(match.turn / match.config.teams.length)
    const wantedKind = match.teamBombSlots[teamIndex]?.[roundSlotIndex]
    if (wantedKind && nextTiles[picked].kind !== wantedKind) {
      const swapIndex = available.find(idx => idx !== picked && nextTiles[idx].kind === wantedKind)
      if (swapIndex !== undefined) {
        const pickedTile = nextTiles[picked]
        const swapTile = nextTiles[swapIndex]
        nextTiles = nextTiles.map((item, idx) => {
          if (idx === picked) return { ...item, kind: swapTile.kind, question: swapTile.question }
          if (idx === swapIndex) return { ...item, kind: pickedTile.kind, question: pickedTile.question }
          return item
        })
      }
    }
  }

  const path = reducedMotion ? [picked] : [...previews.slice(0, 8), picked]
  const stepMs = 110
  return {
    ...match,
    tiles: nextTiles,
    phase: { kind: 'draw', path, tile: picked, startedAt: now, stepMs, until: now + path.length * stepMs + 220 },
  }
}

export function resolveBombChoice(match: Match, action: 'keep' | 'throw', now: number): Match {
  if (match.phase.kind !== 'bomb-choice') return match
  const tileIndex = match.phase.tile
  const tile = match.tiles[tileIndex]
  const durationMs = getQuestionSeconds(tile?.question) * 1000
  const { teamIndex } = getTurn(match)
  const canThrow = action === 'throw' && (match.throwsLeft[teamIndex] ?? 0) > 0
  const nextTeam = (teamIndex + 1) % match.config.teams.length
  const answeringTeam = canThrow ? nextTeam : teamIndex
  const thrownFrom = canThrow ? teamIndex : null
  const throwsLeft = canThrow
    ? match.throwsLeft.map((count, idx) => (idx === teamIndex ? Math.max(0, count - 1) : count))
    : match.throwsLeft

  return {
    ...match,
    throwsLeft,
    phase: {
      kind: 'question',
      tile: tileIndex,
      answeringTeam,
      thrownFrom,
      startedAt: now,
      until: now + durationMs,
    },
  }
}

export function openSuddenDeathQuestion(match: Match, now: number): Match {
  if (match.roundStage !== 'sudden-death' || match.phase.kind !== 'waiting' || !match.suddenDeath) return match
  const question = match.questionPool[match.poolOffset]
  if (!question) {
    return finishWithTimeFallback(match, 'score')
  }
  const { teamIndex } = getTurn(match)
  const durationMs = getQuestionSeconds(question) * 1000
  return {
    ...match,
    poolOffset: match.poolOffset + 1,
    suddenDeathTile: { question, kind: 'normal' },
    phase: {
      kind: 'question',
      tile: -1,
      answeringTeam: teamIndex,
      thrownFrom: null,
      startedAt: now,
      until: now + durationMs,
    },
  }
}

export function startRoundTwo(match: Match, random = Math.random): Match {
  if (match.phase.kind !== 'round-break' || !match.roundTwoPools) return match
  const size = match.config.size
  const { bombs, normals } = match.roundTwoPools
  const { tiles } = buildRoundTilesFromPools(
    bombs,
    normals,
    size,
    match.config.teams.length,
    match.config.risk,
    2,
    random,
  )
  return {
    ...match,
    roundStage: 2,
    tiles,
    throwsLeft: match.config.teams.map(() => 1),
    turn: 0,
    roundTwoPools: null,
    teamBombSlots: null,
    phase: { kind: 'waiting' },
  }
}

export function startSuddenDeath(match: Match): Match {
  if (match.phase.kind !== 'sudden-death-intro') return match
  return {
    ...match,
    roundStage: 'sudden-death',
    turn: 0,
    suddenDeath: {
      teams: match.phase.tiedTeams,
      cursor: 0,
      cycle: 1,
      cycleTimeMs: match.config.teams.map(() => 0),
    },
    suddenDeathTile: null,
    phase: { kind: 'waiting' },
  }
}

export function submitAnswer(match: Match, choice: number | null, now: number): Match {
  const phase = match.phase
  if (phase.kind !== 'question') return match
  if (now >= phase.until) return settleAnswer(match, phase.tile, phase.answeringTeam, phase.thrownFrom, null, 0, now)
  const tile = phase.tile === -1 ? match.suddenDeathTile : match.tiles[phase.tile]
  if (!tile || choice === null || !Number.isInteger(choice) || !tile.question.choices[choice]) return match
  const remainingMs = Math.max(0, phase.until - now)
  return {
    ...match,
    phase: {
      kind: 'checking',
      tile: phase.tile,
      answeringTeam: phase.answeringTeam,
      thrownFrom: phase.thrownFrom,
      choice,
      remainingMs,
      until: now + ANSWER_CHECK_MS,
    },
  }
}

function settleAnswer(
  match: Match,
  tileIndex: number,
  answeringTeam: number,
  thrownFrom: number | null,
  choice: number | null,
  lockedRemainingMs: number,
  now: number,
): Match {
  const tile = tileIndex === -1 ? match.suddenDeathTile : match.tiles[tileIndex]
  if (!tile) return match
  const kind: Outcome['kind'] = choice === null ? 'timeout' : choice === tile.question.answer ? 'correct' : 'wrong'
  const pointsTable = tile.kind === 'bomb'
    ? (thrownFrom !== null ? POINTS.bombThrown : POINTS.bomb)
    : POINTS.normal
  const delta = pointsTable[kind === 'correct' ? 'correct' : 'miss']
  // Remaining time is ONLY awarded for correct answers; wrong/timeout always earns 0 ms.
  const earnedRemainingMs = kind === 'correct' ? Math.max(0, Math.round(lockedRemainingMs)) : 0
  const { teamIndex: ownerTeam } = getTurn(match)
  const { player } = getTeamPlayer(match, answeringTeam)
  const outcome: Outcome = { kind, delta, team: answeringTeam, choice, remainingMs: earnedRemainingMs, thrownFrom }
  const resultMs = tile.kind === 'bomb' && kind !== 'correct' ? 3600 : 2800

  const entry: TurnHistoryEntry = {
    roundStage: match.roundStage,
    turn: match.turn,
    tile: tileIndex,
    team: answeringTeam,
    ownerTeam,
    thrownFrom,
    player,
    tileKind: tile.kind,
    outcome: kind,
    delta,
    remainingMs: earnedRemainingMs,
  }

  const isSd = match.roundStage === 'sudden-death'
  const correctTimeMs = isSd
    ? match.correctTimeMs
    : match.correctTimeMs.map((total, index) => (index === answeringTeam ? total + earnedRemainingMs : total))
  const sdCorrectTimeMs = isSd
    ? match.sdCorrectTimeMs.map((total, index) => (index === answeringTeam ? total + earnedRemainingMs : total))
    : match.sdCorrectTimeMs
  const suddenDeath = isSd && match.suddenDeath
    ? {
      ...match.suddenDeath,
      cycleTimeMs: match.suddenDeath.cycleTimeMs.map((total, index) => (
        index === answeringTeam ? total + earnedRemainingMs : total
      )),
    }
    : match.suddenDeath

  return {
    ...match,
    scores: match.scores.map((score, index) => (index === answeringTeam ? score + delta : score)),
    correctTimeMs,
    sdCorrectTimeMs,
    suddenDeath,
    playerCursors: match.playerCursors.map((cursor, index) => (index === answeringTeam ? cursor + 1 : cursor)),
    tiles: tileIndex >= 0
      ? match.tiles.map((item, index) => (index === tileIndex ? { ...item, outcome } : item))
      : match.tiles,
    suddenDeathTile: tileIndex === -1 ? { ...tile, outcome } : match.suddenDeathTile,
    history: [entry, ...match.history],
    phase: { kind: 'result', tile: tileIndex, answeringTeam, thrownFrom, until: now + resultMs },
  }
}

function finishWithTimeFallback(match: Match, preferred: TieResolution): Match {
  const finishedMatch: Match = {
    ...match,
    suddenDeathTile: null,
    phase: { kind: 'finished' },
  }
  const standings = getStandings(finishedMatch)
  const shared = standings[1]?.rank === 1
  if (shared) {
    return { ...finishedMatch, tieResolution: 'shared' }
  }
  const maxScore = standings[0]?.score ?? 0
  const scoreTiedCount = match.scores.filter(score => score === maxScore).length
  if (scoreTiedCount <= 1) {
    return { ...finishedMatch, tieResolution: preferred }
  }
  return { ...finishedMatch, tieResolution: preferred === 'sudden-death-time' ? 'sudden-death-time' : 'total-time' }
}

function resolveEndOfRound(match: Match): { phase: Phase; tieResolution: TieResolution | null } {
  const rounds = match.config.rounds ?? 2
  if (match.roundStage === 1 && rounds === 2 && match.roundTwoPools !== null) {
    return { phase: { kind: 'round-break' }, tieResolution: null }
  }
  const maxScore = Math.max(...match.scores)
  const tied = match.scores.flatMap((score, idx) => (score === maxScore ? [idx] : []))
  if (tied.length === 1) {
    return { phase: { kind: 'finished' }, tieResolution: 'score' }
  }
  // Sudden Death starts ONLY if reserve has enough questions for every tied team to take one full round.
  if (getReserveRemaining(match) >= tied.length) {
    return { phase: { kind: 'sudden-death-intro', tiedTeams: tied }, tieResolution: null }
  }
  const finished = finishWithTimeFallback(match, 'total-time')
  return { phase: finished.phase, tieResolution: finished.tieResolution }
}

export function advanceMatch(match: Match, now: number): Match {
  const phase = match.phase
  if (!('until' in phase) || now < phase.until) return match

  if (phase.kind === 'draw') {
    const tile = match.tiles[phase.tile]
    return {
      ...match,
      phase: { kind: 'reveal', tile: phase.tile, until: now + TILE_REVEAL_MS[tile.kind] },
    }
  }

  if (phase.kind === 'reveal') {
    const tile = match.tiles[phase.tile]
    const { teamIndex } = getTurn(match)
    if (match.roundStage === 2 && tile.kind === 'bomb' && (match.throwsLeft[teamIndex] ?? 0) > 0) {
      return { ...match, phase: { kind: 'bomb-choice', tile: phase.tile } }
    }
    const durationMs = getQuestionSeconds(tile?.question) * 1000
    return {
      ...match,
      phase: {
        kind: 'question',
        tile: phase.tile,
        answeringTeam: teamIndex,
        thrownFrom: null,
        startedAt: now,
        until: now + durationMs,
      },
    }
  }

  if (phase.kind === 'question') {
    return submitAnswer(match, null, now)
  }

  if (phase.kind === 'checking') {
    return settleAnswer(match, phase.tile, phase.answeringTeam, phase.thrownFrom, phase.choice, phase.remainingMs, now)
  }

  // phase.kind === 'result'
  if (match.roundStage === 'sudden-death' && match.suddenDeath) {
    const nextCursor = match.suddenDeath.cursor + 1
    if (nextCursor < match.suddenDeath.teams.length) {
      return {
        ...match,
        turn: match.turn + 1,
        suddenDeath: { ...match.suddenDeath, cursor: nextCursor },
        suddenDeathTile: null,
        phase: { kind: 'waiting' },
      }
    }
    // Completed a full sudden-death cycle: check score first, then fastest correct answer in this cycle.
    const maxScore = Math.max(...match.suddenDeath.teams.map(idx => match.scores[idx]))
    const remainingTied = match.suddenDeath.teams.filter(idx => match.scores[idx] === maxScore)
    if (remainingTied.length === 1) {
      return finishWithTimeFallback(match, 'sudden-death-score')
    }

    const maxCycleMs = Math.max(...remainingTied.map(idx => match.suddenDeath!.cycleTimeMs[idx] ?? 0))
    const nextContenders = maxCycleMs > 0
      ? remainingTied.filter(idx => (match.suddenDeath!.cycleTimeMs[idx] ?? 0) === maxCycleMs)
      : remainingTied

    if (nextContenders.length === 1) {
      return finishWithTimeFallback(match, 'sudden-death-time')
    }

    if (getReserveRemaining(match) < nextContenders.length) {
      return finishWithTimeFallback(match, 'total-time')
    }

    return {
      ...match,
      turn: match.turn + 1,
      suddenDeath: {
        teams: nextContenders,
        cursor: 0,
        cycle: match.suddenDeath.cycle + 1,
        cycleTimeMs: match.config.teams.map(() => 0),
      },
      suddenDeathTile: null,
      phase: { kind: 'waiting' },
    }
  }

  const nextTurn = match.turn + 1
  const totalInRound = Math.min(match.config.size, match.config.teams.length * match.config.turns)
  if (nextTurn < totalInRound) {
    return { ...match, turn: nextTurn, phase: { kind: 'waiting' } }
  }
  const end = resolveEndOfRound(match)
  return { ...match, turn: nextTurn, phase: end.phase, tieResolution: end.tieResolution }
}

export function getStandings(match: Match) {
  const resolved = match.phase.kind === 'finished'
  const entries = match.config.teams.map((team, index) => ({
    team,
    index,
    score: match.scores[index],
    sdTimeMs: match.sdCorrectTimeMs[index] ?? 0,
    correctTimeMs: match.correctTimeMs[index] ?? 0,
  }))

  entries.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score
    if (!resolved) return left.index - right.index
    if (right.sdTimeMs !== left.sdTimeMs) return right.sdTimeMs - left.sdTimeMs
    if (right.correctTimeMs !== left.correctTimeMs) return right.correctTimeMs - left.correctTimeMs
    return left.index - right.index
  })

  return entries.map((entry, position) => ({
    ...entry,
    position: position + 1,
    rank: entries.findIndex((other) => (
      other.score === entry.score
      && (!resolved || (other.sdTimeMs === entry.sdTimeMs && other.correctTimeMs === entry.correctTimeMs))
    )) + 1,
  }))
}
