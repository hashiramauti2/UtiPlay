import { createSubmissionId } from '../../services/utiplay-api'
import type {
  PickASideMatchSnapshot,
  PickASideRoundSnapshot,
} from '../../services/pick-a-side-api'
import type { PickASideState } from './state-machine'
import type { PickASidePhase, PickASideQuestion } from './types'

type ResumablePhase = Exclude<PickASidePhase, 'paused'>

function roundPhase(round: PickASideRoundSnapshot | null): ResumablePhase {
  switch (round?.status) {
    case 'reading':
      return 'reading'
    case 'thinking':
      return 'thinking'
    case 'countdown':
      return 'countdown'
    case 'answering':
      return 'answering'
    case 'locked':
      return 'locked'
    case 'revealed':
      return 'revealed'
    case 'skipped':
      return 'skipped'
    case 'queued':
    default:
      return 'countdown'
  }
}

export function remainingSeconds(
  expiresAt: string | null | undefined,
  serverNow: string | null | undefined,
  pausedRemainingSeconds = 0,
): number {
  if (!expiresAt) return Math.max(0, pausedRemainingSeconds)

  const expiresMs = Date.parse(expiresAt)
  const serverNowMs = serverNow ? Date.parse(serverNow) : Date.now()
  if (!Number.isFinite(expiresMs) || !Number.isFinite(serverNowMs)) return 0

  return Math.max(0, Math.ceil((expiresMs - serverNowMs) / 1000))
}

export function mapSnapshotQuestions(snapshot: PickASideMatchSnapshot): PickASideQuestion[] {
  return snapshot.rounds.map((round) => ({
    id: `round-${round.sequence}`,
    prompt: round.question_text,
    optionA: round.option_a,
    optionB: round.option_b,
    correctOption: round.status === 'revealed' ? (round.correct_option ?? null) : null,
    explanation: round.status === 'revealed' ? (round.explanation ?? '') : '',
  }))
}

export function shouldAcceptSnapshot(
  current: PickASideMatchSnapshot | null,
  incoming: PickASideMatchSnapshot,
): boolean {
  return !current
    || current.public_id !== incoming.public_id
    || incoming.sequence >= current.sequence
}

export function reconcilePickASideSnapshot(
  current: PickASideState,
  snapshot: PickASideMatchSnapshot,
): PickASideState {
  const activeRound = snapshot.current_round
    ?? snapshot.rounds.find((round) => round.sequence === snapshot.current_round_sequence)
    ?? null
  const activeRoundPhase = roundPhase(activeRound)
  const seconds = remainingSeconds(
    activeRound?.expires_at,
    snapshot.server_now,
    activeRound?.paused_remaining_seconds ?? 0,
  )

  let phase: PickASidePhase
  let pausedPhase: ResumablePhase | null = null

  switch (snapshot.status) {
    case 'setup':
      phase = ['permission', 'calibration'].includes(current.phase) ? current.phase : 'permission'
      break
    case 'ready':
      phase = current.isPractice ? current.phase : 'ready'
      break
    case 'playing':
      phase = activeRoundPhase
      break
    case 'paused':
      phase = 'paused'
      pausedPhase = activeRoundPhase
      break
    case 'finished':
    case 'cancelled':
      phase = 'finished'
      break
  }

  return {
    ...current,
    phase,
    pausedPhase,
    currentQuestion: Math.max(0, snapshot.current_round_sequence - 1),
    isPractice: snapshot.status === 'ready' ? current.isPractice : false,
    countdown: activeRoundPhase === 'countdown' ? seconds : current.countdown,
    remaining: activeRoundPhase === 'answering' ? seconds : current.remaining,
    roundSeconds: snapshot.round_seconds,
    questionCount: snapshot.question_limit,
  }
}

export class StableCommandIds {
  private readonly ids = new Map<string, string>()

  constructor(private readonly factory: () => string = createSubmissionId) {}

  get(intent: string): string {
    const existing = this.ids.get(intent)
    if (existing) return existing

    const created = this.factory()
    this.ids.set(intent, created)
    return created
  }

  complete(intent: string): void {
    this.ids.delete(intent)
  }

  abandon(intent: string): void {
    this.ids.delete(intent)
  }
}

export type AuthoritativeCommandResult<T> =
  | { ok: true; snapshot: T }
  | { ok: false; error: unknown }

export async function runAuthoritativeCommand<T>(
  commandIds: StableCommandIds,
  intent: string,
  command: (commandId: string) => Promise<T>,
  applySnapshot: (snapshot: T) => void,
): Promise<AuthoritativeCommandResult<T>> {
  const commandId = commandIds.get(intent)

  try {
    const snapshot = await command(commandId)
    applySnapshot(snapshot)
    commandIds.complete(intent)
    return { ok: true, snapshot }
  } catch (error) {
    return { ok: false, error }
  }
}
