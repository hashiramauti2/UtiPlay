import { mysteryBoardApi, type MysteryBoardSnapshot, type MysteryBoardTileSnapshot } from '../../services/mystery-board-api'
import { formatRemainingSeconds, type Match, type Outcome, type Phase, type RoundStage, type Team, type TieResolution, type Tile, type TurnHistoryEntry } from './engine'
import type { PresentationStakes, PresentationStanding } from './TurnPresentation'

export type ServerSpinOverlay = {
  path: number[]
  tile: number
  startedAt: number
  stepMs: number
  until: number
}

export type AdaptedServerMatch = {
  match: Match
  roundTiles: MysteryBoardTileSnapshot[]
  activeTileIndex: number
  stakes: PresentationStakes
  standings: PresentationStanding[]
  tieNote: string | null
  bombTotal: number
  activeQuestionMeta: {
    imageUrl: string | null
    imageAlt: string
    topic: string
    difficulty: 'easy' | 'medium' | 'hard'
    player: string
    teamName: string
    teamIndex: number
    thrownFromName: string | null
    durationMs: number
  } | null
  lastResultMeta: {
    explanation: string | null
    playerName: string | null
  } | null
}

function buildFallbackStakes(snapshot: MysteryBoardSnapshot): PresentationStakes {
  if (snapshot.stakes) return snapshot.stakes
  const base = snapshot.config.points_per_question
  const half = Math.round(base * 0.5)
  return {
    normal_correct: base,
    normal_miss: -snapshot.config.wrong_penalty,
    bomb_keep_correct: base + half,
    bomb_thrown_correct: base,
    bomb_miss: -half,
  }
}

export function getRoundBombTotal(snapshot: MysteryBoardSnapshot, roundTiles: MysteryBoardTileSnapshot[]): number {
  const boardRound = snapshot.round >= 3 ? (snapshot.config.rounds ?? 2) : snapshot.round
  if (snapshot.config.risk === 'easy') return 0
  if (boardRound === 2 && snapshot.round2_bomb_count > 0) return snapshot.round2_bomb_count
  if (boardRound === 1) {
    const quota = Math.max(1, snapshot.config.bombs_per_team || 1)
    return Math.min(roundTiles.length || snapshot.config.team_count * snapshot.config.tiles_per_team, snapshot.config.team_count * quota)
  }
  return roundTiles.filter(t => t.kind === 'bomb').length
}

export function toPresentationStandings(snapshot: MysteryBoardSnapshot): PresentationStanding[] {
  const topWinner = snapshot.standings[0]
  const isSdTimeWin =
    snapshot.tie_resolution === 'sudden-death-time'
    || topWinner?.wins_by === 'sudden-death-time'

  return snapshot.standings.map((row) => ({
    index: row.index,
    team: {
      name: row.team.name,
      players: (row.team.members ?? []).map(m => m.name),
    },
    score: row.score,
    sdTimeMs: isSdTimeWin
      ? (row.sd_cycle_time_ms ?? snapshot.sd_cycle_time_ms?.[row.index] ?? row.sd_time_ms)
      : row.sd_time_ms,
    correctTimeMs: row.correct_time_ms,
    rank: row.rank,
    winsBy: row.wins_by,
  }))
}

export function formatServerTieNote(snapshot: MysteryBoardSnapshot, standings: PresentationStanding[]): string | null {
  const top = standings[0]
  const second = standings[1]
  if (snapshot.tie_resolution === 'incomplete') {
    return 'Permainan diakhiri sebelum seluruh petak selesai.'
  }
  if ((top?.winsBy === 'sudden-death-time' || snapshot.tie_resolution === 'sudden-death-time') && top && second) {
    return `Unggul sisa waktu Sudden Death (${formatRemainingSeconds(top.sdTimeMs)} vs ${formatRemainingSeconds(second.sdTimeMs)})`
  }
  if ((top?.winsBy === 'total-time' || snapshot.tie_resolution === 'total-time') && top && second) {
    return `Unggul akumulasi sisa waktu benar (${formatRemainingSeconds(top.correctTimeMs)} vs ${formatRemainingSeconds(second.correctTimeMs)})`
  }
  if (top?.winsBy === 'shared' || snapshot.tie_resolution === 'shared') {
    return 'Skor dan seluruh catatan sisa waktu benar identik — juara bersama.'
  }
  if (snapshot.sd_tied_teams.length > 0) {
    return 'Menang lewat putaran Sudden Death'
  }
  return null
}

function getPlayerByTeamAndCursor(teams: Team[], teamIndex: number, cursor: number): string {
  const team = teams[teamIndex]
  if (!team || team.players.length === 0) return team?.name ?? `Tim ${teamIndex + 1}`
  return team.players[Math.max(0, cursor) % team.players.length] ?? team.name
}

export function adaptServerSnapshot(
  snapshot: MysteryBoardSnapshot,
  spinOverlay: ServerSpinOverlay | null = null,
): AdaptedServerMatch {
  const stakes = buildFallbackStakes(snapshot)
  const boardRound = snapshot.round >= 3 ? (snapshot.config.rounds ?? 2) : snapshot.round
  const rawRoundTiles = snapshot.tiles.filter(t => t.round === boardRound)
  const expectedBoardSize = snapshot.config.team_count * snapshot.config.tiles_per_team
  const roundTiles: MysteryBoardTileSnapshot[] = rawRoundTiles.length > 0
    ? rawRoundTiles
    : snapshot.phase === 'setup'
      ? Array.from({ length: expectedBoardSize }, (_, idx) => ({
          id: idx + 1,
          number: idx + 1,
          round: boardRound,
          opened: false,
          owner_team: null,
          thrown_to_team: null,
          kind: null,
          points_delta: null,
        }))
      : []

  const teams: Team[] = snapshot.teams.map(t => ({
    name: t.name,
    players: (t.members ?? []).map(m => m.name),
  }))

  const historyByTileId = new Map(
    snapshot.history
      .filter(item => item.tile_id !== null)
      .map(item => [item.tile_id as number, item]),
  )

  const activeTileIndex = snapshot.active_tile_id !== null
    ? roundTiles.findIndex(t => t.id === snapshot.active_tile_id)
    : -1

  const tiles: Tile[] = roundTiles.map((t, index) => {
    const isActiveTile = index === activeTileIndex
    const isActiveQuestion = isActiveTile && snapshot.phase === 'question'
    const isActiveBombChoice = isActiveTile && snapshot.phase === 'bomb_choice'
    const isActiveResult = isActiveTile && snapshot.phase === 'result'
    const isBomb = t.kind === 'bomb'
      || ((isActiveQuestion || isActiveResult || isActiveBombChoice) && snapshot.active_was_bomb)

    let outcome: Outcome | undefined
    if (t.opened && t.points_delta !== null && !isActiveQuestion) {
      const rec = historyByTileId.get(t.id)
      const outcomeKind: Outcome['kind'] = rec
        ? (rec.is_correct ? 'correct' : rec.timed_out ? 'timeout' : 'wrong')
        : (t.points_delta > 0 ? 'correct' : 'wrong')
      outcome = {
        kind: outcomeKind,
        delta: t.points_delta,
        team: t.thrown_to_team ?? t.owner_team ?? rec?.answering_team ?? 0,
        choice: rec?.chosen_index ?? null,
        remainingMs: rec?.remaining_ms ?? 0,
        thrownFrom: t.thrown_to_team !== null ? t.owner_team : (rec?.thrown_from ?? null),
      }
    }

    const question = isActiveQuestion && snapshot.active_question
      ? {
          prompt: snapshot.active_question.prompt,
          choices: snapshot.active_question.options,
          // Answer key is never present in active_question before Reveal/Result.
          answer: -1,
          seconds: snapshot.active_question.seconds,
          difficulty: snapshot.active_question.difficulty,
        }
      : isActiveResult && snapshot.last_result
        ? {
            prompt: snapshot.last_result.prompt,
            choices: snapshot.last_result.options,
            answer: snapshot.last_result.answer,
          }
        : {
            prompt: '',
            choices: [],
            answer: -1,
          }

    return {
      question,
      kind: isBomb ? 'bomb' : 'normal',
      prizeName: t.prize_name,
      outcome,
    }
  })

  // History in Demo is newest-first; backend appends chronologically (oldest-first).
  const reversedHistory: TurnHistoryEntry[] = [...snapshot.history].reverse().map((item, revIdx) => {
    const roundStage: RoundStage = item.round >= 3 ? 'sudden-death' : (item.round === 2 ? 2 : 1)
    const tileIdx = roundStage === 'sudden-death' ? -1 : Math.max(0, (item.tile_number ?? 1) - 1)
    return {
      roundStage,
      turn: Math.max(0, snapshot.history.length - 1 - revIdx),
      tile: tileIdx,
      team: item.answering_team,
      ownerTeam: item.picker_team,
      thrownFrom: item.thrown_from ?? (item.answering_team !== item.picker_team ? item.picker_team : null),
      player: item.player_name ?? teams[item.answering_team]?.name ?? 'Tim',
      tileKind: item.was_bomb ? 'bomb' : 'normal',
      outcome: item.is_correct ? 'correct' : item.timed_out ? 'timeout' : 'wrong',
      delta: item.points_delta,
      remainingMs: item.remaining_ms,
    }
  })

  // Reconstruct per-team player cursor from history so pick/bomb_choice displays the exact next student.
  const teamAnswerCounts = teams.map((_, teamIdx) =>
    snapshot.history.filter(item => item.answering_team === teamIdx).length,
  )
  const playerCursors = teamAnswerCounts.map((count, teamIdx) => {
    if (
      (snapshot.phase === 'result' || snapshot.phase === 'sudden_death_result')
      && snapshot.last_result?.answering_team === teamIdx
    ) {
      return Math.max(0, count - 1)
    }
    return count
  })

  const completedInRound = tiles.filter(tile => Boolean(tile.outcome)).length
  const teamCount = Math.max(1, teams.length)
  const turn = Math.floor(completedInRound / teamCount) * teamCount + snapshot.current_turn_index
  const roundStage: RoundStage = snapshot.round >= 3 ? 'sudden-death' : (snapshot.round === 2 ? 2 : 1)

  const sdHistoryCount = snapshot.history.filter(h => h.round >= 3).length
  const sdCompletedTurns = snapshot.phase === 'sudden_death_result' ? Math.max(0, sdHistoryCount - 1) : sdHistoryCount
  const sdTeamCount = Math.max(1, snapshot.sd_tied_teams.length || snapshot.sd_cycle_queue.length || 1)
  const sdCycle = Math.floor(sdCompletedTurns / sdTeamCount) + 1
  const suddenDeath = roundStage === 'sudden-death'
    ? {
        teams: snapshot.sd_cycle_queue.length > 0 ? snapshot.sd_cycle_queue : snapshot.sd_tied_teams,
        cursor: snapshot.sd_cycle_cursor,
        cycle: sdCycle,
        cycleTimeMs: snapshot.sd_cycle_time_ms ?? snapshot.sd_correct_time_ms,
      }
    : null

  const suddenDeathTile: Tile | null = snapshot.phase === 'sudden_death_question' && snapshot.active_question
    ? {
        kind: 'normal',
        question: {
          prompt: snapshot.active_question.prompt,
          choices: snapshot.active_question.options,
          answer: -1,
          seconds: snapshot.active_question.seconds,
          difficulty: snapshot.active_question.difficulty,
        },
      }
    : snapshot.phase === 'sudden_death_result' && snapshot.last_result
      ? {
          kind: 'normal',
          question: {
            prompt: snapshot.last_result.prompt,
            choices: snapshot.last_result.options,
            answer: snapshot.last_result.answer,
          },
          outcome: {
            kind: snapshot.last_result.is_correct ? 'correct' : snapshot.last_result.timed_out ? 'timeout' : 'wrong',
            delta: snapshot.last_result.points_delta,
            team: snapshot.last_result.answering_team,
            choice: snapshot.last_result.chosen_index,
            remainingMs: snapshot.last_result.remaining_ms,
            thrownFrom: null,
          },
        }
      : null

  const mapPhase = (): Phase => {
    if (spinOverlay && snapshot.phase === 'pick') {
      return {
        kind: 'draw',
        path: spinOverlay.path,
        tile: spinOverlay.tile,
        startedAt: spinOverlay.startedAt,
        stepMs: spinOverlay.stepMs,
        until: spinOverlay.until,
      }
    }
    switch (snapshot.phase) {
      case 'setup':
      case 'pick':
        return { kind: 'waiting' }
      case 'bomb_choice':
        return { kind: 'bomb-choice', tile: Math.max(0, activeTileIndex) }
      case 'question':
      case 'sudden_death_question': {
        const answeringTeam = snapshot.active_answering_team ?? snapshot.current_turn_index
        const thrownFrom = snapshot.active_bomb_thrown ? snapshot.current_turn_index : null
        const seconds = snapshot.active_question?.seconds ?? snapshot.config.seconds_per_question
        const now = Date.now()
        return {
          kind: 'question',
          tile: snapshot.phase === 'sudden_death_question' ? -1 : Math.max(0, activeTileIndex),
          answeringTeam,
          thrownFrom,
          startedAt: now,
          until: now + (snapshot.remaining_ms ?? seconds * 1000),
        }
      }
      case 'result':
      case 'sudden_death_result': {
        const res = snapshot.last_result
        return {
          kind: 'result',
          tile: snapshot.phase === 'sudden_death_result' ? -1 : Math.max(0, activeTileIndex),
          answeringTeam: res?.answering_team ?? snapshot.current_turn_index,
          thrownFrom: res?.thrown_from ?? (res && res.answering_team !== res.picker_team ? res.picker_team : null),
          until: 0,
        }
      }
      case 'sudden_death_intro':
        return { kind: 'sudden-death-intro', tiedTeams: snapshot.sd_tied_teams }
      case 'ceremony':
      case 'finished':
        return { kind: 'finished' }
      default:
        return { kind: 'waiting' }
    }
  }

  const validTieResolutions = new Set<TieResolution>(['score', 'sudden-death-score', 'sudden-death-time', 'total-time', 'shared'])
  const tieResolution = snapshot.tie_resolution && validTieResolutions.has(snapshot.tie_resolution as TieResolution)
    ? (snapshot.tie_resolution as TieResolution)
    : null

  const match: Match = {
    config: {
      size: roundTiles.length || expectedBoardSize,
      risk: snapshot.config.risk,
      turns: snapshot.config.tiles_per_team,
      rounds: snapshot.config.rounds,
      preferHardBombs: snapshot.config.prefer_hard_bombs,
      teams,
    },
    roundStage,
    tiles,
    scores: snapshot.scores,
    correctTimeMs: snapshot.correct_time_ms,
    sdCorrectTimeMs: snapshot.sd_correct_time_ms,
    throwsLeft: snapshot.throws_left,
    playerCursors,
    turn,
    phase: mapPhase(),
    history: reversedHistory,
    questionPool: [],
    poolOffset: 0,
    roundTwoPools: null,
    teamBombSlots: null,
    suddenDeath,
    suddenDeathTile,
    bombDifficulty: {
      preferHard: snapshot.config.prefer_hard_bombs,
      bombsNeeded: snapshot.bomb_difficulty?.requested_hard ?? 0,
      hardAvailable: 0,
      hardUsed: snapshot.bomb_difficulty?.hard_assigned ?? 0,
      fallbackUsed: snapshot.bomb_difficulty?.fallback_assigned ?? 0,
    },
    tieResolution,
  }

  const standings = toPresentationStandings(snapshot)
  const tieNote = formatServerTieNote(snapshot, standings)
  const bombTotal = getRoundBombTotal(snapshot, roundTiles)

  let activeQuestionMeta: AdaptedServerMatch['activeQuestionMeta'] = null
  if ((snapshot.phase === 'question' || snapshot.phase === 'sudden_death_question') && snapshot.active_question) {
    const answeringTeamIdx = snapshot.active_answering_team ?? snapshot.current_turn_index
    const answeringTeam = teams[answeringTeamIdx]
    const player = snapshot.active_player_name ?? getPlayerByTeamAndCursor(teams, answeringTeamIdx, playerCursors[answeringTeamIdx] ?? 0)
    const thrownFromName = snapshot.active_bomb_thrown ? (teams[snapshot.current_turn_index]?.name ?? null) : null
    activeQuestionMeta = {
      imageUrl: mysteryBoardApi.mediaUrl(snapshot.active_question.image_url),
      imageAlt: snapshot.active_question.image_alt || '',
      topic: snapshot.active_question.topic,
      difficulty: snapshot.active_question.difficulty,
      player,
      teamName: answeringTeam?.name ?? `Tim ${answeringTeamIdx + 1}`,
      teamIndex: answeringTeamIdx,
      thrownFromName,
      durationMs: Math.max(1, snapshot.active_question.seconds) * 1000,
    }
  }

  const lastResultMeta = (snapshot.phase === 'result' || snapshot.phase === 'sudden_death_result') && snapshot.last_result
    ? {
        explanation: snapshot.last_result.explanation ?? null,
        playerName: snapshot.last_result.player_name ?? null,
      }
    : null

  return {
    match,
    roundTiles,
    activeTileIndex,
    stakes,
    standings,
    tieNote,
    bombTotal,
    activeQuestionMeta,
    lastResultMeta,
  }
}
