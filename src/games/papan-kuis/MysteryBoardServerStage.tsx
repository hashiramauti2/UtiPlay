import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  mysteryBoardApi,
  mysteryBoardError,
  type MysteryBoardSnapshot,
} from '../../services/mystery-board-api'
import { Icon } from '../../ui/Icon'
import { fireArcadeConfetti } from '../arcade/arcade-fx'
import { useGameFullscreen } from '../shared/use-game-fullscreen'
import { useReducedMotion } from '../shared/use-reduced-motion'
import { isInteractiveKeyboardTarget, RISK_LABEL } from './engine'
import { MysteryBoardReportModal } from './MysteryBoardReportModal'
import { QuizBoard } from './QuizBoard'
import { adaptServerSnapshot, type ServerSpinOverlay } from './server-adapter'
import {
  AnswerCheck, BoardCountdown, BombChoiceCard, FinishPanel, PausedOverlay, QuestionPanel, RoundBreakPanel,
  ScorePanel, SuddenDeathIntroPanel, TurnCallout, TurnControls, TurnResult, VictoryCeremony,
} from './TurnPresentation'
import { useQuizBoardAudio } from './use-quiz-board-audio'

type Props = {
  initialSnapshot: MysteryBoardSnapshot
  startWithCountdown?: boolean
  onExitToHub: () => void
}

type CommandAction =
  | 'start'
  | 'draw'
  | 'bomb_choice'
  | 'answer'
  | 'next_round'
  | 'open_sudden_death'
  | 'pause'
  | 'resume'
  | 'finish_ceremony'
  | 'end'

export function MysteryBoardServerStage({ initialSnapshot, startWithCountdown = false, onExitToHub }: Props) {
  const fullscreen = useGameFullscreen()
  const reducedMotion = useReducedMotion()
  const { muted, toggle: toggleSound, controls } = useQuizBoardAudio()

  const [match, setMatch] = useState<MysteryBoardSnapshot>(initialSnapshot)
  const [countdown, setCountdown] = useState<number | null>(() => (
    startWithCountdown && !reducedMotion && initialSnapshot.status === 'active' && initialSnapshot.phase === 'pick'
      ? 3
      : null
  ))
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [pendingAction, setPendingAction] = useState<CommandAction | null>(null)
  const [error, setError] = useState('')
  const [showReport, setShowReport] = useState(false)
  const [showRoundBreak, setShowRoundBreak] = useState(false)
  const [spinOverlay, setSpinOverlay] = useState<ServerSpinOverlay | null>(null)
  const [calloutKey, setCalloutKey] = useState<string | null>(null)
  const [audioUnlocked, setAudioUnlocked] = useState(false)
  const [ceremonyDismissedSeq, setCeremonyDismissedSeq] = useState<number | null>(null)
  const [championRevealed, setChampionRevealed] = useState(false)
  const [replayingCeremony, setReplayingCeremony] = useState(false)

  const autoTimeoutFiredRef = useRef<string | null>(null)
  const lastSeqRef = useRef<number>(initialSnapshot.sequence)
  const lastCalledTurnRef = useRef<string | null>(null)
  const spinTimersRef = useRef<{ interval: number | null; finish: number | null }>({ interval: null, finish: null })
  const matchRef = useRef(match)
  matchRef.current = match

  const [syncedAtMs, setSyncedAtMs] = useState(() => Date.now())
  const [nowMs, setNowMs] = useState(() => Date.now())

  const unlockAudio = useCallback(() => {
    setAudioUnlocked(true)
  }, [])

  useEffect(() => {
    if (audioUnlocked) return
    const handleGesture = () => setAudioUnlocked(true)
    window.addEventListener('pointerdown', handleGesture, { once: true })
    window.addEventListener('keydown', handleGesture, { once: true })
    return () => {
      window.removeEventListener('pointerdown', handleGesture)
      window.removeEventListener('keydown', handleGesture)
    }
  }, [audioUnlocked])

  const clearSpinTimers = useCallback(() => {
    if (spinTimersRef.current.interval !== null) {
      window.clearInterval(spinTimersRef.current.interval)
      spinTimersRef.current.interval = null
    }
    if (spinTimersRef.current.finish !== null) {
      window.clearTimeout(spinTimersRef.current.finish)
      spinTimersRef.current.finish = null
    }
  }, [])

  useEffect(() => clearSpinTimers, [clearSpinTimers])

  const applySnapshot = useCallback((next: MysteryBoardSnapshot) => {
    const previous = matchRef.current
    setMatch(next)
    lastSeqRef.current = next.sequence
    const now = Date.now()
    setSyncedAtMs(now)
    setNowMs(now)

    if (next.phase !== 'question' && next.phase !== 'sudden_death_question') {
      setSelectedChoice(null)
      autoTimeoutFiredRef.current = null
    }
    if (previous.round === 1 && next.round === 2 && next.phase === 'pick') {
      setShowRoundBreak(true)
      setCalloutKey(null)
    }
    if (next.phase === 'ceremony' && previous.phase !== 'ceremony') {
      setCeremonyDismissedSeq(null)
      setChampionRevealed(false)
      setReplayingCeremony(false)
    }
    if (next.phase !== 'ceremony' && next.phase !== 'finished') {
      setReplayingCeremony(false)
      setChampionRevealed(false)
    }
  }, [])

  // Smooth countdown clock anchored to server remaining_ms
  useEffect(() => {
    if (match.status !== 'active' || match.remaining_ms === null) return
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return

    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 100)
    return () => window.clearInterval(interval)
  }, [match.status, match.phase, match.remaining_ms, match.sequence])

  const liveRemainingMs = useMemo(() => {
    if (match.remaining_ms === null) return null
    if (match.status === 'paused') return match.remaining_ms
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return match.remaining_ms
    return Math.max(0, match.remaining_ms - Math.max(0, nowMs - syncedAtMs))
  }, [match.remaining_ms, match.status, match.phase, nowMs, syncedAtMs])

  const sendCommand = useCallback(
    async (
      action: CommandAction,
      extra: { tile_id?: number; target_team?: number; choice?: number | null; timed_out?: boolean } = {},
    ) => {
      setAudioUnlocked(true)
      setBusy(true)
      setPendingAction(action)
      setError('')
      try {
        const next = await mysteryBoardApi.command(matchRef.current.id, {
          command_id: crypto.randomUUID(),
          sequence: lastSeqRef.current,
          action,
          ...extra,
        })
        if (action === 'draw') {
          controls.cue(next.phase === 'bomb_choice' || next.active_was_bomb ? 'reveal-bomb' : 'reveal-normal')
        }
        if (action === 'answer' && next.last_result) {
          if (next.last_result.was_bomb) {
            controls.cue(next.last_result.is_correct ? 'bomb-defused' : 'bomb-blast')
            if (next.last_result.is_correct && !reducedMotion) fireArcadeConfetti('streak')
          } else {
            controls.cue(next.last_result.is_correct ? 'correct' : next.last_result.timed_out ? 'timeout' : 'wrong')
            if (next.last_result.is_correct && !reducedMotion) fireArcadeConfetti(next.last_result.prize?.awarded ? 'finish' : 'round')
          }
        }
        if (action === 'start' || action === 'open_sudden_death') {
          controls.cue('start')
        }
        applySnapshot(next)
      } catch (err) {
        setError(mysteryBoardError(err))
        try {
          const synced = await mysteryBoardApi.get(matchRef.current.id)
          applySnapshot(synced)
        } catch {
          // Retain error banner for user retry
        }
      } finally {
        setBusy(false)
        setPendingAction(null)
      }
    },
    [controls, reducedMotion, applySnapshot],
  )

  // Auto-settle timeout when server timer hits 0
  useEffect(() => {
    if (match.status !== 'active') return
    if (match.phase !== 'question' && match.phase !== 'sudden_death_question') return
    if (liveRemainingMs === null || liveRemainingMs > 0 || busy) return
    const key = `${match.id}:${match.sequence}`
    if (autoTimeoutFiredRef.current === key) return
    autoTimeoutFiredRef.current = key
    controls.cue('checking')
    void sendCommand('answer', { timed_out: true })
  }, [match.id, match.status, match.phase, match.sequence, liveRemainingMs, busy, controls, sendCommand])

  const adapted = useMemo(() => adaptServerSnapshot(match, spinOverlay), [match, spinOverlay])
  const showVictoryCeremony = replayingCeremony || (match.phase === 'ceremony' && ceremonyDismissedSeq !== match.sequence)

  // Background music per scene — matches Demo behavior cleanly
  useEffect(() => {
    if (!audioUnlocked) return
    if (match.status === 'paused') {
      controls.music('silent')
      return
    }
    const isBombTense = match.active_was_bomb
      && (match.phase === 'bomb_choice' || match.phase === 'question')
    if (isBombTense) {
      controls.music('question-bomb')
      return
    }
    if (match.phase === 'question' || match.phase === 'sudden_death_question' || pendingAction === 'answer') {
      controls.music('question')
      return
    }
    if (match.phase === 'ceremony' && showVictoryCeremony) {
      controls.music(championRevealed ? 'win' : 'silent')
      return
    }
    if (match.phase === 'finished' || (match.phase === 'ceremony' && !showVictoryCeremony)) {
      controls.music(replayingCeremony && !championRevealed ? 'silent' : 'win')
      return
    }
    controls.music('board')
  }, [
    audioUnlocked,
    match.status,
    match.active_was_bomb,
    match.phase,
    pendingAction,
    showVictoryCeremony,
    championRevealed,
    replayingCeremony,
    controls,
  ])

  // Countdown sequence (3 -> 2 -> 1 -> MULAI!) when launched from Hero Cover
  useEffect(() => {
    if (countdown === null) return
    if (countdown > 0) {
      const cue = countdown === 3 ? 'countdown-3' : countdown === 2 ? 'countdown-2' : 'countdown-1'
      controls.cue(cue)
      const id = window.setTimeout(() => setCountdown(v => (v === null ? null : v - 1)), 650)
      return () => window.clearTimeout(id)
    }
    controls.cue('start')
    if (!reducedMotion) fireArcadeConfetti('round')
    const id = window.setTimeout(() => setCountdown(null), 550)
    return () => window.clearTimeout(id)
  }, [countdown, controls, reducedMotion])

  // Callout card on every new turn in pick phase
  const currentTurnKey = match.status === 'active' && match.phase === 'pick'
    ? `${match.id}:${match.round}:${adapted.match.turn}`
    : null

  useEffect(() => {
    if (!currentTurnKey || countdown !== null || showRoundBreak || spinOverlay) {
      setCalloutKey(null)
      return
    }
    if (lastCalledTurnRef.current === currentTurnKey) return
    lastCalledTurnRef.current = currentTurnKey
    setCalloutKey(currentTurnKey)
    if (audioUnlocked) controls.cue('callout')
    const timer = window.setTimeout(() => {
      setCalloutKey(prev => (prev === currentTurnKey ? null : prev))
    }, 3600)
    return () => window.clearTimeout(timer)
  }, [currentTurnKey, countdown, showRoundBreak, spinOverlay, audioUnlocked, controls])

  const startRandomDraw = useCallback(() => {
    if (match.status !== 'active' || match.phase !== 'pick' || busy || countdown !== null || spinOverlay || showRoundBreak) return
    const unopenedIndices = adapted.roundTiles.flatMap((t, idx) => (!t.opened ? [idx] : []))
    if (unopenedIndices.length === 0) return

    setAudioUnlocked(true)
    setCalloutKey(null)
    clearSpinTimers()

    const shuffled = [...unopenedIndices]
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    const targetIndex = shuffled[0]
    const targetTile = adapted.roundTiles[targetIndex]
    if (!targetTile) return

    if (reducedMotion || unopenedIndices.length <= 1) {
      void sendCommand('draw', { tile_id: targetTile.id })
      return
    }

    const path = [...shuffled.slice(1, 7), targetIndex]
    const stepMs = 95
    const startedAt = Date.now()
    const durationMs = path.length * stepMs + 140
    setSpinOverlay({ path, tile: targetIndex, startedAt, stepMs, until: startedAt + durationMs })

    let step = 0
    controls.cue('draw-tick', step)
    spinTimersRef.current.interval = window.setInterval(() => {
      step += 1
      if (step < path.length) {
        controls.cue('draw-tick', step)
      }
    }, stepMs)

    spinTimersRef.current.finish = window.setTimeout(() => {
      clearSpinTimers()
      setSpinOverlay(null)
      void sendCommand('draw', { tile_id: targetTile.id })
    }, durationMs)
  }, [
    match.status,
    match.phase,
    busy,
    countdown,
    spinOverlay,
    showRoundBreak,
    adapted.roundTiles,
    reducedMotion,
    clearSpinTimers,
    controls,
    sendCommand,
  ])

  const handleDirectTileClick = useCallback((tileIndex: number) => {
    if (match.status !== 'active' || match.phase !== 'pick' || busy || countdown !== null || spinOverlay || showRoundBreak) return
    const targetTile = adapted.roundTiles[tileIndex]
    if (!targetTile || targetTile.opened) return
    setCalloutKey(null)
    void sendCommand('draw', { tile_id: targetTile.id })
  }, [match.status, match.phase, busy, countdown, spinOverlay, showRoundBreak, adapted.roundTiles, sendCommand])

  // Keyboard shortcuts matching Demo Mode (Escape closes callout, Space spins draw)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (showReport || showRoundBreak || countdown !== null) return
      if (calloutKey !== null && event.key === 'Escape') {
        setCalloutKey(null)
        return
      }
      if (isInteractiveKeyboardTarget(event) || event.repeat) return
      if (event.key === ' ' && match.status === 'active' && match.phase === 'pick' && !busy && !spinOverlay) {
        event.preventDefault()
        startRandomDraw()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showReport, showRoundBreak, countdown, calloutKey, match.status, match.phase, busy, spinOverlay, startRandomDraw])

  const handleReset = async () => {
    clearSpinTimers()
    setSpinOverlay(null)
    setShowRoundBreak(false)
    setBusy(true)
    setError('')
    try {
      const fresh = await mysteryBoardApi.reset(match.id)
      const started = await mysteryBoardApi.command(fresh.id, {
        command_id: crypto.randomUUID(),
        sequence: fresh.sequence,
        action: 'start',
      })
      applySnapshot(started)
    } catch (err) {
      setError(mysteryBoardError(err))
    } finally {
      setBusy(false)
    }
  }

  const handleExit = () => {
    clearSpinTimers()
    onExitToHub()
  }

  const handlePause = () => {
    clearSpinTimers()
    setSpinOverlay(null)
    void sendCommand('pause')
  }

  const handleEndEarly = () => {
    if (!window.confirm('Akhiri permainan sekarang dan buka rekap skor?')) return
    clearSpinTimers()
    setSpinOverlay(null)
    void sendCommand('end')
  }

  const soundLabel = muted ? 'Nyalakan suara' : 'Matikan suara'
  const calloutOpen = Boolean(
    match.status === 'active'
    && match.phase === 'pick'
    && countdown === null
    && !showRoundBreak
    && !spinOverlay
    && calloutKey !== null
    && calloutKey === currentTurnKey,
  )

  const canPickBoardTile = match.status === 'active'
    && match.phase === 'pick'
    && !busy
    && countdown === null
    && !spinOverlay
    && !showRoundBreak

  const isCheckingAnswer = pendingAction === 'answer'
  const isPaused = match.status === 'paused'

  const activeQuestionTile = useMemo(() => {
    if (match.phase === 'sudden_death_question') return adapted.match.suddenDeathTile
    if (match.phase === 'question' && adapted.activeTileIndex >= 0) {
      return adapted.match.tiles[adapted.activeTileIndex] ?? null
    }
    return null
  }, [match.phase, adapted])

  const resultTile = useMemo(() => {
    if (!match.last_result) return null
    if (match.phase === 'sudden_death_result') return adapted.match.suddenDeathTile
    if (match.phase === 'result' && adapted.activeTileIndex >= 0) {
      return adapted.match.tiles[adapted.activeTileIndex] ?? null
    }
    return null
  }, [match.phase, match.last_result, adapted])

  const nextSdTeamIdx = match.sd_cycle_queue[match.sd_cycle_cursor]
  const nextSdTeam = nextSdTeamIdx !== undefined ? match.teams[nextSdTeamIdx] : undefined

  const handleCeremonyChampion = useCallback(() => setChampionRevealed(true), [])
  const handleCeremonyReplayStart = useCallback(() => setChampionRevealed(false), [])
  const handleCeremonyFinish = useCallback(() => {
    setReplayingCeremony(false)
    setCeremonyDismissedSeq(match.sequence)
    if (match.phase === 'ceremony') {
      void sendCommand('finish_ceremony')
    }
  }, [match.sequence, match.phase, sendCommand])

  return (
    <div className="pk-stage arcade-scrollbar" onPointerDown={unlockAudio}>
      <div className="pk-stage-wrap" inert={showVictoryCeremony}>
        <header className="pk-topbar">
          <button type="button" className="pk-pill-btn" onClick={handleExit}>
            <Icon name="arrowLeft" /> Sampul &amp; Sesi
          </button>

          <div className="pk-topbar-info">
            <h1>Mystery <span>Board</span></h1>
            <span className="pk-topbar-pill">
              {match.round >= 3 ? (
                <b>⚡ Sudden Death</b>
              ) : (
                <>
                  <b>Babak {match.round}</b> · {RISK_LABEL[match.config.risk]}
                </>
              )}
              {match.class_name ? ` · ${match.class_name}` : ''}
              {match.title ? ` · ${match.title}` : ''}
              {isPaused ? ' · DIJEDA' : ''}
            </span>
          </div>

          <div className="pk-tools">
            {(match.history.length > 0 || match.status === 'finished') && (
              <button
                type="button"
                className="pk-pill-btn"
                title="Lihat Rekap & Unduh CSV"
                onClick={() => setShowReport(true)}
              >
                <Icon name="trophy" /> Rekap
              </button>
            )}
            {match.status === 'active' && (
              <button
                type="button"
                className="pk-pill-btn"
                disabled={busy}
                onClick={handlePause}
              >
                <Icon name="pause" /> Jeda
              </button>
            )}
            {isPaused && (
              <button
                type="button"
                className="pk-pill-btn pk-btn-lime"
                disabled={busy}
                onClick={() => void sendCommand('resume')}
              >
                <Icon name="play" /> Lanjutkan
              </button>
            )}
            {(match.status === 'active' || isPaused) && (
              <button
                type="button"
                className="pk-pill-btn pk-btn-danger-ghost"
                disabled={busy}
                onClick={handleEndEarly}
              >
                Akhiri
              </button>
            )}
            <button
              type="button"
              className="pk-icon-btn"
              aria-label={soundLabel}
              aria-pressed={!muted}
              title={soundLabel}
              onClick={toggleSound}
            >
              <Icon name={muted ? 'volumeOff' : 'volume'} />
            </button>
            <button
              type="button"
              className="pk-icon-btn"
              aria-label={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
              title={fullscreen.active ? 'Keluar dari layar penuh' : 'Layar penuh'}
              disabled={fullscreen.pending}
              onClick={() => void fullscreen.toggle()}
            >
              <Icon name={fullscreen.active ? 'minimize' : 'fullscreen'} />
            </button>
          </div>
        </header>

        {fullscreen.error && <p className="pk-stage-alert" role="status">{fullscreen.error}</p>}
        {error && <p className="pk-form-alert pk-stage-error" role="alert">{error}</p>}

        <main className="pk-layout">
          {!showRoundBreak && match.phase !== 'setup' && (
            <TurnControls
              match={adapted.match}
              onDraw={startRandomDraw}
              onOpenSuddenDeath={() => void sendCommand('open_sudden_death')}
              drawDisabled={busy || isPaused || countdown !== null || match.status !== 'active' || Boolean(spinOverlay)}
              calloutOpen={calloutOpen}
              allowDrawWhenCallout
              stakes={adapted.stakes}
            />
          )}

          <section className="pk-board-stage" aria-label="Papan permainan">
            <div className="pk-board-frame">
              <div className="pk-board-area">
                <div className="pk-board-art">
                  <QuizBoard
                    match={adapted.match}
                    onTileClick={handleDirectTileClick}
                    canPickTile={canPickBoardTile}
                    normalPointsOverride={adapted.stakes.normal_correct}
                    bombTotalOverride={adapted.bombTotal}
                  />
                </div>

                {countdown !== null && (
                  <BoardCountdown
                    match={adapted.match}
                    remaining={countdown}
                    onSkip={() => setCountdown(null)}
                  />
                )}

                {match.phase === 'setup' && match.status === 'ready' && (
                  <section className="pk-ceremony" aria-labelledby="pk-ready-title">
                    <span className="pk-ceremony-tag">Sesi siap dimainkan</span>
                    <h3 id="pk-ready-title">{match.title}</h3>
                    <p className="pk-bomb-choice-lead">
                      {match.config.team_count} tim · {adapted.roundTiles.length} petak/babak · {match.config.rounds} babak
                    </p>
                    <button
                      type="button"
                      className="pk-btn pk-btn-lime pk-btn-hero"
                      disabled={busy}
                      onClick={() => void sendCommand('start')}
                    >
                      <Icon name="play" /> Mulai Permainan
                    </button>
                  </section>
                )}

                {isPaused && (
                  <PausedOverlay
                    disabled={busy}
                    onResume={() => void sendCommand('resume')}
                  />
                )}

                {!isPaused && showRoundBreak && (
                  <RoundBreakPanel
                    match={adapted.match}
                    standingsOverride={adapted.standings}
                    bombCountOverride={match.round2_bomb_count}
                    onNextRound={() => {
                      controls.cue('start')
                      if (!reducedMotion) fireArcadeConfetti('round')
                      setShowRoundBreak(false)
                    }}
                  />
                )}

                {!isPaused && calloutOpen && (
                  <TurnCallout
                    match={adapted.match}
                    disabled={busy}
                    onReady={startRandomDraw}
                    onDismiss={() => setCalloutKey(null)}
                  />
                )}

                {!isPaused && match.phase === 'bomb_choice' && (
                  <BombChoiceCard
                    match={adapted.match}
                    tileIndex={Math.max(0, adapted.activeTileIndex)}
                    stakes={adapted.stakes}
                    disabled={busy}
                    onChoose={(action) => {
                      const nextIdx = (match.current_turn_index + 1) % match.teams.length
                      if (action === 'throw') controls.cue('bomb-throw')
                      void sendCommand('bomb_choice', {
                        target_team: action === 'throw' ? nextIdx : match.current_turn_index,
                      })
                    }}
                  />
                )}

                {!isPaused && isCheckingAnswer && <AnswerCheck />}

                {!isPaused
                  && !isCheckingAnswer
                  && (match.phase === 'question' || match.phase === 'sudden_death_question')
                  && activeQuestionTile
                  && adapted.activeQuestionMeta && (
                    <QuestionPanel
                      key={`${match.id}-${match.sequence}-${match.active_tile_id ?? 'sd'}`}
                      tile={activeQuestionTile}
                      tileIndex={Math.max(0, adapted.activeTileIndex)}
                      until={Date.now() + (liveRemainingMs ?? adapted.activeQuestionMeta.durationMs)}
                      remainingMsOverride={liveRemainingMs}
                      durationMsOverride={adapted.activeQuestionMeta.durationMs}
                      player={adapted.activeQuestionMeta.player}
                      teamName={adapted.activeQuestionMeta.teamName}
                      teamIndex={adapted.activeQuestionMeta.teamIndex}
                      thrownFromName={adapted.activeQuestionMeta.thrownFromName}
                      isSuddenDeath={match.phase === 'sudden_death_question'}
                      stakes={adapted.stakes}
                      imageUrl={adapted.activeQuestionMeta.imageUrl}
                      imageAlt={adapted.activeQuestionMeta.imageAlt}
                      topic={adapted.activeQuestionMeta.topic}
                      difficulty={adapted.activeQuestionMeta.difficulty}
                      prizeName={match.tiles.find(tile => tile.id === match.active_tile_id)?.prize_name}
                      paused={isPaused}
                      disabled={busy}
                      controlledChoice={selectedChoice}
                      onChoiceChange={setSelectedChoice}
                      onSkipTimeout={() => {
                        controls.cue('checking')
                        void sendCommand('answer', { timed_out: true })
                      }}
                      onSubmit={(choice) => {
                        controls.cue('checking')
                        void sendCommand('answer', { choice })
                      }}
                    />
                  )}

                {!isPaused
                  && (match.phase === 'result' || match.phase === 'sudden_death_result')
                  && resultTile?.outcome && (
                    <TurnResult
                      match={adapted.match}
                      tile={resultTile}
                      outcome={resultTile.outcome}
                      explanation={adapted.lastResultMeta?.explanation}
                      playerName={adapted.lastResultMeta?.playerName}
                      prize={match.last_result?.prize}
                      showRemainingTime
                      continueLabel="Lanjut"
                      continueDisabled={busy}
                      onContinue={() => void sendCommand('next_round')}
                    />
                  )}

                {!isPaused && match.phase === 'sudden_death_intro' && (
                  <SuddenDeathIntroPanel
                    match={adapted.match}
                    tiedTeams={match.sd_tied_teams}
                    nextTeamName={nextSdTeam?.name ?? null}
                    reserveRemaining={match.reserve_remaining}
                    buttonLabel="Buka Soal Penentu"
                    disabled={busy}
                    onStart={() => void sendCommand('open_sudden_death')}
                  />
                )}

                {(match.phase === 'finished' || (match.phase === 'ceremony' && !showVictoryCeremony)) && (
                  <FinishPanel
                    match={adapted.match}
                    standingsOverride={adapted.standings}
                    tieNoteOverride={adapted.tieNote}
                    incomplete={match.tie_resolution === 'incomplete'}
                    sdTiedTeams={match.sd_tied_teams}
                    showDetailedTimes
                    actionDisabled={busy}
                    resetLabel="Reset & Main Lagi"
                    exitLabel="Kembali ke Sampul"
                    onViewReport={() => setShowReport(true)}
                    reset={() => void handleReset()}
                    onReplayCeremony={match.tie_resolution !== 'incomplete' ? () => {
                      setChampionRevealed(false)
                      setReplayingCeremony(true)
                    } : undefined}
                    onExit={handleExit}
                  />
                )}
              </div>
            </div>
          </section>

          <ScorePanel match={adapted.match} standingsOverride={adapted.standings} />
        </main>
      </div>

      {showVictoryCeremony && (
        <VictoryCeremony
          match={adapted.match}
          standingsOverride={adapted.standings}
          tieNoteOverride={adapted.tieNote}
          titlePrefix={match.title}
          reducedMotion={reducedMotion}
          muted={muted}
          onToggleMute={toggleSound}
          onCue={controls.cue}
          onChampionRevealed={handleCeremonyChampion}
          onReplayStart={handleCeremonyReplayStart}
          onFinishView={handleCeremonyFinish}
        />
      )}

      {showReport && <MysteryBoardReportModal matchId={match.id} onClose={() => setShowReport(false)} />}
    </div>
  )
}
