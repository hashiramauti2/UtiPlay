import { describe, expect, it, vi } from 'vitest'
import {
  mapSnapshotQuestions,
  reconcilePickASideSnapshot,
  remainingSeconds,
  runAuthoritativeCommand,
  shouldAcceptSnapshot,
  StableCommandIds,
} from '../games/pick-a-side/online-runtime'
import { initialPickASideState } from '../games/pick-a-side/state-machine'
import type { PickASideMatchSnapshot } from '../services/pick-a-side-api'
import { UtiPlayApiError } from '../services/utiplay-api'

function snapshot(
  overrides: Partial<PickASideMatchSnapshot> = {},
): PickASideMatchSnapshot {
  return {
    public_id: 'match-1',
    status: 'playing',
    mode: 'survival',
    question_limit: 2,
    round_seconds: 8,
    observation_enabled: false,
    current_round_sequence: 1,
    sequence: 4,
    server_now: '2026-09-23T10:00:00.000Z',
    expires_at: '2026-09-23T14:00:00.000Z',
    started_at: '2026-09-23T09:59:50.000Z',
    finished_at: null,
    pack: {
      slug: 'english-ix-quick-review',
      name: 'English IX',
      subject: 'English',
      grade_level: 'IX',
    },
    current_round: {
      sequence: 1,
      status: 'answering',
      question_text: 'Question one?',
      option_a: 'Alpha',
      option_b: 'Beta',
      expires_at: '2026-09-23T10:00:06.000Z',
    },
    rounds: [
      {
        sequence: 1,
        status: 'answering',
        question_text: 'Question one?',
        option_a: 'Alpha',
        option_b: 'Beta',
        expires_at: '2026-09-23T10:00:06.000Z',
      },
      {
        sequence: 2,
        status: 'queued',
        question_text: 'Question two?',
        option_a: 'One',
        option_b: 'Two',
      },
    ],
    ...overrides,
  }
}

describe('Pick A Side online runtime', () => {
  it('restores the untimed reading and thinking stages, including when paused', () => {
    for (const status of ['reading', 'thinking'] as const) {
      const round = { ...snapshot().current_round!, status, expires_at: null }
      expect(reconcilePickASideSnapshot(initialPickASideState, snapshot({ current_round: round, rounds: [round] })).phase).toBe(status)
      expect(reconcilePickASideSnapshot(initialPickASideState, snapshot({ status: 'paused', current_round: round, rounds: [round] })))
        .toMatchObject({ phase: 'paused', pausedPhase: status })
    }
  })

  it('reconciles answering, paused, revealed, skipped, and finished snapshots', () => {
    expect(reconcilePickASideSnapshot(initialPickASideState, snapshot({ status: 'setup' })).phase)
      .toBe('permission')
    expect(reconcilePickASideSnapshot(initialPickASideState, snapshot({ status: 'ready' })).phase)
      .toBe('ready')

    const countdownRound = { ...snapshot().current_round!, status: 'countdown' as const }
    expect(reconcilePickASideSnapshot(
      initialPickASideState,
      snapshot({ current_round: countdownRound, rounds: [countdownRound] }),
    ).phase).toBe('countdown')

    const answering = reconcilePickASideSnapshot(initialPickASideState, snapshot())
    expect(answering).toMatchObject({ phase: 'answering', currentQuestion: 0, remaining: 6 })

    const lockedRound = { ...snapshot().current_round!, status: 'locked' as const }
    expect(reconcilePickASideSnapshot(
      answering,
      snapshot({ current_round: lockedRound, rounds: [lockedRound] }),
    ).phase).toBe('locked')

    const pausedSnapshot = snapshot({
      status: 'paused',
      current_round: {
        ...snapshot().current_round!,
        expires_at: null,
        paused_remaining_seconds: 4,
      },
    })
    expect(reconcilePickASideSnapshot(answering, pausedSnapshot)).toMatchObject({
      phase: 'paused',
      pausedPhase: 'answering',
      remaining: 4,
    })

    const revealedRound = {
      ...snapshot().current_round!,
      status: 'revealed' as const,
      correct_option: 'B' as const,
      explanation: 'Server answer',
    }
    expect(reconcilePickASideSnapshot(answering, snapshot({ current_round: revealedRound, rounds: [revealedRound] })).phase)
      .toBe('revealed')

    const skippedRound = { ...snapshot().current_round!, status: 'skipped' as const }
    expect(reconcilePickASideSnapshot(answering, snapshot({ current_round: skippedRound, rounds: [skippedRound] })).phase)
      .toBe('skipped')

    expect(reconcilePickASideSnapshot(answering, snapshot({ status: 'finished' })).phase).toBe('finished')
  })

  it('never fills an unrevealed server answer from local data', () => {
    const questions = mapSnapshotQuestions(snapshot())
    expect(questions[0].correctOption).toBeNull()
    expect(questions[0].explanation).toBe('')

    const revealedRound = {
      ...snapshot().rounds[0],
      status: 'revealed' as const,
      correct_option: 'A' as const,
      explanation: 'Only from server',
    }
    const revealedQuestions = mapSnapshotQuestions(snapshot({ rounds: [revealedRound] }))
    expect(revealedQuestions[0]).toMatchObject({ correctOption: 'A', explanation: 'Only from server' })
  })

  it('derives the visible timer from server time and freezes paused remaining time', () => {
    expect(remainingSeconds('2026-09-23T10:00:05.100Z', '2026-09-23T10:00:00.000Z')).toBe(6)
    expect(remainingSeconds(null, '2026-09-23T10:00:00.000Z', 3)).toBe(3)
  })

  it('rejects an older polling snapshot but accepts a new match or newer sequence', () => {
    const current = snapshot({ sequence: 8 })
    expect(shouldAcceptSnapshot(current, snapshot({ sequence: 7 }))).toBe(false)
    expect(shouldAcceptSnapshot(current, snapshot({ sequence: 8 }))).toBe(true)
    expect(shouldAcceptSnapshot(current, snapshot({ public_id: 'match-2', sequence: 1 }))).toBe(true)
  })

  it('reuses one command id until the intent succeeds or is abandoned', () => {
    let counter = 0
    const ids = new StableCommandIds(() => `command-${++counter}`)

    expect(ids.get('lock:1')).toBe('command-1')
    expect(ids.get('lock:1')).toBe('command-1')
    ids.complete('lock:1')
    expect(ids.get('lock:1')).toBe('command-2')
    ids.abandon('lock:1')
    expect(ids.get('lock:1')).toBe('command-3')
  })

  it('never applies a server transition when any command error class is returned', async () => {
    let counter = 0
    const ids = new StableCommandIds(() => `command-${++counter}`)
    const applySnapshot = vi.fn()

    for (const status of [0, 401, 403, 409, 410, 429]) {
      const intent = `lock:${status}`
      const command = vi.fn().mockRejectedValue(new UtiPlayApiError(status, `HTTP ${status}`))
      const result = await runAuthoritativeCommand(ids, intent, command, applySnapshot)

      expect(result.ok).toBe(false)
      expect(applySnapshot).not.toHaveBeenCalled()
      expect(command).toHaveBeenCalledWith(ids.get(intent))
    }
  })

  it('applies only a successful server snapshot and completes its command intent', async () => {
    let counter = 0
    const ids = new StableCommandIds(() => `command-${++counter}`)
    const applySnapshot = vi.fn()
    const accepted = snapshot({ sequence: 5 })

    const result = await runAuthoritativeCommand(
      ids,
      'lock:1',
      async () => accepted,
      applySnapshot,
    )

    expect(result).toEqual({ ok: true, snapshot: accepted })
    expect(applySnapshot).toHaveBeenCalledWith(accepted)
    expect(ids.get('lock:1')).toBe('command-2')
  })
})
