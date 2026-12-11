import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import confetti from 'canvas-confetti'
import { Icon } from '../../ui/Icon'
import { fireArcadeConfetti } from '../arcade/arcade-fx'
import type { QuizSoundCue } from './audio'
import { BlastSymbol, BombSymbol, MysteryEmblem, TEAM_THEMES } from './QuizBoard'
import {
  computeBombCount, formatRemainingSeconds, getQuestionSeconds, getStandings, getTurn, POINTS, scoreDelta,
  type Match, type Outcome, type Tile,
} from './engine'

export type PresentationStakes = {
  normal_correct: number
  normal_miss: number
  bomb_keep_correct: number
  bomb_thrown_correct: number
  bomb_miss: number
}

export type PresentationStanding = {
  index: number
  team: { name: string; players: string[] }
  score: number
  sdTimeMs: number
  correctTimeMs: number
  rank: number
  winsBy?: string
}

export const TURN_ACTION = {
  waiting: 'Acak Petak',
  draw: 'Mengundi petak…',
  reveal: 'Membuka petak…',
  'bomb-choice': 'Pilih Kerjakan / Lempar…',
  question: 'Menjawab soal…',
  checking: 'Jawaban dikunci',
  result: 'Hasil giliran',
  'round-break': 'Jeda antar-babak',
  'sudden-death-intro': 'Sudden Death siap',
  finished: 'Permainan selesai',
} as const

const DEFAULT_STAKES: PresentationStakes = {
  normal_correct: POINTS.normal.correct,
  normal_miss: POINTS.normal.miss,
  bomb_keep_correct: POINTS.bomb.correct,
  bomb_thrown_correct: POINTS.bombThrown.correct,
  bomb_miss: POINTS.bomb.miss,
}

const CHOICE_STYLES = [
  { ink: '#763264', soft: '#fae3f0', edge: '#c384ab' },
  { ink: '#13615a', soft: '#dff3e9', edge: '#72ae9c' },
  { ink: '#55418e', soft: '#ebe3ff', edge: '#a48bd4' },
  { ink: '#7e501c', soft: '#fff0cd', edge: '#c5a05d' },
] as const

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Mudah',
  medium: 'Sedang',
  hard: 'Sulit',
}

function resolveStakes(stakes?: PresentationStakes): PresentationStakes {
  return stakes ?? DEFAULT_STAKES
}

function tieResolutionNote(match: Match, standings: PresentationStanding[]): string | null {
  const champion = standings[0]
  if (!champion) return null
  if (match.tieResolution === 'sudden-death-time') {
    return `Menang lewat waktu tercepat Sudden Death (${formatRemainingSeconds(champion.sdTimeMs)})`
  }
  if (match.tieResolution === 'total-time') {
    return `Menang lewat total sisa waktu benar (${formatRemainingSeconds(champion.correctTimeMs)})`
  }
  if (match.tieResolution === 'sudden-death-score') {
    return 'Menang lewat Sudden Death'
  }
  return null
}

export function BoardCountdown({ match, remaining, onSkip }: { match: Match; remaining: number; onSkip: () => void }) {
  const { team } = getTurn(match)

  return <section className="pk-countdown-card" aria-labelledby="pk-countdown-title">
    <div className="pk-countdown-copy">
      <h2 id="pk-countdown-title">{remaining ? 'Papan segera dibuka' : 'Siap bermain!'}</h2>
      <p>Tim {team.name} mendapat giliran pertama.</p>
    </div>
    <div className="pk-countdown-tiles" role="img" aria-label={remaining ? `Hitung mundur: ${remaining}` : 'Hitung mundur selesai'}>
      {[3, 2, 1].map(number => (
        <span key={number} data-state={number > remaining ? 'open' : number === remaining ? 'current' : 'next'}>
          {number > remaining ? <Icon name="check" /> : number}
        </span>
      ))}
    </div>
    <button className="pk-btn pk-btn-soft" type="button" onClick={onSkip}>Lewati hitung mundur</button>
  </section>
}

export function PausedOverlay({ onResume, disabled = false }: { onResume: () => void; disabled?: boolean }) {
  return <section className="pk-ceremony pk-paused-card" aria-labelledby="pk-paused-title">
    <span className="pk-ceremony-tag">Permainan dijeda</span>
    <h3 id="pk-paused-title">Timer berhenti sementara</h3>
    <p className="pk-bomb-choice-lead">Skor dan posisi petak aman tersimpan. Klik Lanjutkan saat kelas siap bermain kembali.</p>
    <button type="button" className="pk-btn pk-btn-lime" disabled={disabled} onClick={onResume}>
      <Icon name="play" /> Lanjutkan Permainan
    </button>
  </section>
}

export function TurnCallout({
  match,
  onReady,
  onDismiss,
  disabled = false,
}: {
  match: Match
  onReady: () => void
  onDismiss: () => void
  disabled?: boolean
}) {
  const { team, teamIndex, round, player, playerIndex } = getTurn(match)
  const theme = TEAM_THEMES[teamIndex % TEAM_THEMES.length]
  const suddenDeath = match.roundStage === 'sudden-death'
  const readyButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    readyButton.current?.focus({ preventScroll: true })
  }, [])

  const memberNote = team.players.length > 0
    ? `Anggota ${playerIndex + 1} dari ${team.players.length}`
    : 'Perwakilan tim'

  return <section
    className="pk-callout-card"
    aria-label="Panggilan giliran"
    style={{ '--team-color': theme.hex, '--team-soft': theme.soft } as CSSProperties}
  >
    <div className="pk-callout-art" aria-hidden="true">
      <Icon name="spark" className="pk-callout-spark" />
      <img src="/assets/papan-kuis/papan-kuis-maskot-lompat.webp" alt="" />
    </div>
    <div className="pk-callout-info">
      <div className="pk-callout-meta">
        <span className="pk-callout-team"><span className="pk-team-dot" aria-hidden="true" />Tim {team.name}</span>
        <span>{suddenDeath ? 'Sudden Death' : `Babak ${match.roundStage}`} · Putaran {round}</span>
      </div>
      <div id="pk-callout-responder">
        <span className="pk-callout-role">Penjawab</span>
        <h2 className="pk-callout-player">{player}</h2>
      </div>
      <p className="pk-callout-note">{memberNote}</p>
    </div>
    <div className="pk-callout-actions">
      <button
        ref={readyButton}
        type="button"
        className="pk-btn pk-btn-lime"
        aria-describedby="pk-callout-responder"
        disabled={disabled}
        onClick={onReady}
      >
        <Icon name={suddenDeath ? 'bolt' : 'spark'} />
        {suddenDeath ? 'Siap · Buka Soal Penentu' : 'Siap · Acak Petak'}
      </button>
      <button type="button" className="pk-btn pk-btn-soft" onClick={onDismiss}>
        Lihat papan
      </button>
    </div>
  </section>
}

export function BombMascot() {
  return <div className="pk-bomb-mascot" aria-hidden="true">
    <img src="/assets/papan-kuis/papan-kuis-maskot-kaget.webp" alt="" />
  </div>
}

export function TileReveal({
  tile,
  tileIndex,
  stakes: rawStakes,
}: {
  tile: Tile
  tileIndex: number
  stakes?: PresentationStakes
}) {
  const bomb = tile.kind === 'bomb'
  const stakes = resolveStakes(rawStakes)
  const correctDelta = bomb ? stakes.bomb_keep_correct : stakes.normal_correct
  const missDelta = bomb ? stakes.bomb_miss : stakes.normal_miss

  return <div className={`pk-ceremony pk-reveal${bomb ? ' pk-ceremony-bomb' : ''}`} role="status">
    {!bomb && <div className="pk-ceremony-emblem"><MysteryEmblem /></div>}
    <div className="pk-reveal-copy">
      <span className="pk-ceremony-tag">{bomb ? 'Awas, petak bom!' : 'Petak pertanyaan'}</span>
      <h3>{bomb ? 'Petak bom' : 'Petak biasa'} {String(tileIndex + 1).padStart(2, '0')}</h3>
      <div className="pk-ceremony-stakes">
        <span className="pk-stake-good"><b>{scoreDelta(correctDelta)}</b> jika benar</span>
        {(bomb || missDelta < 0) && <span className="pk-stake-risk"><b>{scoreDelta(missDelta)}</b> jika salah atau waktu habis</span>}
      </div>
    </div>
    {bomb && <BombMascot />}
  </div>
}

export function BombChoiceCard({
  match,
  tileIndex,
  onChoose,
  stakes: rawStakes,
  disabled = false,
}: {
  match: Match
  tileIndex: number
  onChoose: (action: 'keep' | 'throw') => void
  stakes?: PresentationStakes
  disabled?: boolean
}) {
  const { team, teamIndex, player } = getTurn(match)
  const nextIndex = (teamIndex + 1) % match.config.teams.length
  const nextTeam = match.config.teams[nextIndex]
  const throwsLeft = match.throwsLeft[teamIndex] ?? 0
  const stakes = resolveStakes(rawStakes)

  return <section className="pk-ceremony pk-ceremony-bomb pk-bomb-choice" aria-labelledby="pk-bomb-choice-title">
    <div className="pk-reveal-copy">
      <span className="pk-ceremony-tag">Babak 2 · Kartu lempar ({throwsLeft}× tersisa)</span>
      <h3 id="pk-bomb-choice-title">Petak bom {String(tileIndex + 1).padStart(2, '0')}!</h3>
      <p className="pk-bomb-choice-lead">{player}, pilih tim yang akan menjawab.</p>
    </div>
    <BombMascot />
    <div className="pk-bomb-choice-actions">
      <button type="button" className="pk-btn pk-bomb-option" disabled={disabled} onClick={() => onChoose('keep')}>
        <span className="pk-bomb-option-icon"><Icon name="shield" /></span>
        <span className="pk-bomb-option-name">
          <b>Kerjakan Sendiri</b>
          <span>Tim {team.name} menjawab</span>
        </span>
        <span className="pk-bomb-option-stakes">
          <span className="pk-stake-good"><b>{scoreDelta(stakes.bomb_keep_correct)}</b> benar</span>
          <span className="pk-stake-risk"><b>{scoreDelta(stakes.bomb_miss)}</b> salah/habis</span>
        </span>
      </button>
      {nextTeam && nextIndex !== teamIndex && (
        <button
          type="button"
          className="pk-btn pk-bomb-option pk-bomb-option-throw"
          disabled={disabled || throwsLeft <= 0}
          onClick={() => onChoose('throw')}
        >
          <span className="pk-bomb-option-icon"><Icon name="arrowUpRight" /></span>
          <span className="pk-bomb-option-name">
            <b>Lempar ke {nextTeam.name}</b>
            <span>Tim {team.name} mendapat 0 poin</span>
          </span>
          <span className="pk-bomb-option-stakes">
            <span className="pk-stake-good"><b>{scoreDelta(stakes.bomb_thrown_correct)}</b> benar</span>
            <span className="pk-stake-risk"><b>{scoreDelta(stakes.bomb_miss)}</b> salah/habis</span>
          </span>
        </button>
      )}
    </div>
  </section>
}

export function QuestionPanel({
  tile,
  tileIndex,
  until,
  onSubmit,
  player,
  teamName,
  teamIndex,
  thrownFromName,
  isSuddenDeath,
  stakes: rawStakes,
  imageUrl,
  imageAlt,
  topic,
  difficulty,
  prizeName,
  remainingMsOverride,
  durationMsOverride,
  paused = false,
  disabled = false,
  onSkipTimeout,
  controlledChoice,
  onChoiceChange,
}: {
  tile: Tile
  tileIndex: number
  until: number
  onSubmit: (choice: number) => void
  player: string
  teamName: string
  teamIndex: number
  thrownFromName: string | null
  isSuddenDeath: boolean
  stakes?: PresentationStakes
  imageUrl?: string | null
  imageAlt?: string
  topic?: string
  difficulty?: 'easy' | 'medium' | 'hard'
  prizeName?: string
  remainingMsOverride?: number | null
  durationMsOverride?: number
  paused?: boolean
  disabled?: boolean
  onSkipTimeout?: () => void
  controlledChoice?: number | null
  onChoiceChange?: (choice: number | null) => void
}) {
  const [internalChoice, setInternalChoice] = useState<number | null>(null)
  const choice = controlledChoice !== undefined ? controlledChoice : internalChoice
  const updateChoice = (next: number) => {
    if (onChoiceChange) onChoiceChange(next)
    else setInternalChoice(next)
  }

  const [now, setNow] = useState(Date.now)
  const title = useRef<HTMLHeadingElement>(null)
  const hasOverrideRemaining = remainingMsOverride !== undefined && remainingMsOverride !== null
  const remaining = hasOverrideRemaining ? Math.max(0, remainingMsOverride) : Math.max(0, until - now)
  const seconds = Math.ceil(remaining / 1000)
  const questionDurationMs = durationMsOverride ?? getQuestionSeconds(tile.question) * 1000
  const bomb = tile.kind === 'bomb'
  const theme = TEAM_THEMES[teamIndex % TEAM_THEMES.length]
  const stakes = resolveStakes(rawStakes)
  const correctDelta = isSuddenDeath
    ? POINTS.normal.correct
    : bomb
      ? (thrownFromName ? stakes.bomb_thrown_correct : stakes.bomb_keep_correct)
      : stakes.normal_correct
  const missDelta = isSuddenDeath
    ? 0
    : bomb
      ? stakes.bomb_miss
      : stakes.normal_miss

  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    if (hasOverrideRemaining) return
    const id = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(id)
  }, [hasOverrideRemaining])

  useEffect(() => {
    if (disabled || paused) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select')) return
      const upper = event.key.toUpperCase()
      const letterIndex = 'ABCD'.indexOf(upper)
      const digitIndex = '1234'.indexOf(upper)
      const picked = letterIndex >= 0 ? letterIndex : digitIndex
      if (picked >= 0 && tile.question.choices[picked] !== undefined) {
        if (onChoiceChange) onChoiceChange(picked)
        else setInternalChoice(picked)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [tile.question.choices, disabled, paused, onChoiceChange])

  const tileLabel = isSuddenDeath
    ? 'Soal Sudden Death'
    : `${bomb ? 'Petak bom' : 'Petak biasa'} ${String(tileIndex + 1).padStart(2, '0')}`
  const showMiss = bomb || missDelta < 0
  const metaBadge = topic ? `${topic}${difficulty ? ` · ${DIFFICULTY_LABELS[difficulty] ?? difficulty}` : ''}` : null

  return <form
    className={`pk-question${bomb ? ' pk-question-bomb' : ''}${isSuddenDeath ? ' pk-question-sd' : ''}`}
    aria-labelledby="pk-question"
    onSubmit={event => {
      event.preventDefault()
      if (choice !== null && !disabled && !paused) onSubmit(choice)
    }}
  >
    <div className="pk-question-top">
      <div className="pk-question-team" style={{ '--team-color': theme.hex } as CSSProperties}>
        <p><strong>{player}</strong><span>Tim {teamName}</span></p>
      </div>
      <div className={`pk-question-clock${seconds <= 5 ? ' pk-clock-low' : ''}`}>
        <span><Icon name="clock" /> <b>{seconds}</b> detik</span>
        <progress className="pk-timebar" max={questionDurationMs} value={remaining} aria-label="Waktu menjawab" />
      </div>
    </div>

    <div className="pk-question-body">
      <div className="pk-question-box">
        <div className="pk-question-type">
          {bomb ? <svg viewBox="-35 -39 71 71" aria-hidden="true"><BombSymbol /></svg> : <MysteryEmblem />}
          <div>
            <b>{tileLabel}</b>
            <span>{scoreDelta(correctDelta)} benar{showMiss ? ` · ${scoreDelta(missDelta)} salah/habis` : ''}</span>
          </div>
          {metaBadge && <span className="pk-question-meta-pill">{metaBadge}</span>}
        </div>
        {prizeName && <p className="pk-prize-brief"><strong>Petak hadiah</strong> · Jawab benar untuk mendapat {prizeName}.</p>}
        {thrownFromName && <span className="pk-thrown-pill">💣 Lemparan dari {thrownFromName}!</span>}
        {imageUrl && (
          <figure className="pk-question-media pk-question-media-inline">
            <img src={imageUrl} alt={imageAlt || 'Ilustrasi soal'} />
          </figure>
        )}
        <div className="pk-question-prompt">
          <h3 id="pk-question" ref={title} tabIndex={-1}>{tile.question.prompt}</h3>
          {bomb && <BombMascot />}
        </div>
      </div>
      <div className="pk-answers" role="group" aria-label="Pilihan jawaban">
        {tile.question.choices.map((answer, index) => {
          const style = CHOICE_STYLES[index % CHOICE_STYLES.length]
          return <button
            className="pk-choice"
            type="button"
            key={index}
            disabled={disabled || paused}
            aria-pressed={choice === index}
            style={{
              '--choice-ink': style.ink,
              '--choice-soft': style.soft,
              '--choice-edge': style.edge,
            } as CSSProperties}
            onClick={() => updateChoice(index)}
          >
            <span>{'ABCD'[index]}</span>
            <b>{answer}</b>
            <Icon name="check" />
          </button>
        })}
      </div>
    </div>

    <div className="pk-question-actions">
      <p>Pilih dengan tombol <kbd>A</kbd>–<kbd>D</kbd></p>
      <div className="pk-question-submit-group">
        {onSkipTimeout && (
          <button
            className="pk-btn pk-btn-soft pk-btn-sm"
            type="button"
            disabled={disabled || paused}
            onClick={onSkipTimeout}
          >
            Lewati / Waktu Habis
          </button>
        )}
        <button className="pk-btn pk-btn-lime" type="submit" disabled={choice === null || seconds === 0 || disabled || paused}>
          <Icon name="check" /> Kirim jawaban
        </button>
      </div>
    </div>
  </form>
}

export function DrawWidget({
  match,
  stakes: rawStakes,
}: {
  match: Match
  stakes?: PresentationStakes
}) {
  const { phase } = match
  const [tickClock, setTickClock] = useState(0)
  const drawing = phase.kind === 'draw' ? phase : null
  const stakes = resolveStakes(rawStakes)

  useEffect(() => {
    if (!drawing) return
    const id = window.setInterval(() => setTickClock(Date.now()), 40)
    return () => window.clearInterval(id)
  }, [drawing])

  if (match.roundStage === 'sudden-death') {
    return <div className="pk-capsule pk-capsule-sd">
      <div className="pk-capsule-die">⚡</div>
      <div className="pk-capsule-meta">
        <b>Sudden Death</b>
        <span>Benar +100 · Penentu seri</span>
      </div>
    </div>
  }

  if (drawing) {
    const shown = drawing.path[Math.min(
      drawing.path.length - 1,
      Math.max(0, Math.floor((tickClock - drawing.startedAt) / drawing.stepMs)),
    )]
    return <div className="pk-capsule pk-capsule-spinning" aria-hidden="true">
      <div className="pk-capsule-die">
        <span>{String((shown ?? 0) + 1).padStart(2, '0')}</span>
      </div>
      <div className="pk-capsule-meta">
        <b>Mengundi petak…</b>
        <span>Menunggu sorotan berhenti</span>
      </div>
    </div>
  }

  if ('tile' in phase && phase.tile >= 0) {
    const tile = match.tiles[phase.tile]
    const bomb = tile?.kind === 'bomb'
    const prize = tile?.prizeName
    return <div className={`pk-capsule ${prize ? 'pk-capsule-prize' : bomb ? 'pk-capsule-bomb' : 'pk-capsule-open'}`}>
      <div className="pk-capsule-die">
        <span>{String(phase.tile + 1).padStart(2, '0')}</span>
      </div>
      <div className="pk-capsule-meta">
        <b>{prize ? 'Petak Hadiah!' : bomb ? 'Petak Bom!' : 'Petak Biasa'}</b>
        <span>
          {bomb
            ? `Kerjakan ${scoreDelta(stakes.bomb_keep_correct)}/${scoreDelta(stakes.bomb_miss)} · Lempar ${scoreDelta(stakes.bomb_thrown_correct)}/${scoreDelta(stakes.bomb_miss)}`
            : `Benar ${scoreDelta(stakes.normal_correct)} poin`}
        </span>
      </div>
    </div>
  }

  return <div className="pk-capsule">
    <div className="pk-capsule-die pk-capsule-idle">
      <span>?</span>
    </div>
    <div className="pk-capsule-meta">
      <b>{match.roundStage === 2 ? 'Babak 2 · Bom Misteri' : 'Babak 1 · Sapu Bersih'}</b>
      <span>{match.config.risk === 'medium' ? 'Waspada petak bom!' : `Semua petak aman (${scoreDelta(stakes.normal_correct)})`}</span>
    </div>
  </div>
}

export function TurnControls({
  match,
  onDraw,
  onOpenSuddenDeath,
  drawDisabled,
  calloutOpen,
  allowDrawWhenCallout = false,
  stakes,
}: {
  match: Match
  onDraw: () => void
  onOpenSuddenDeath: () => void
  drawDisabled: boolean
  calloutOpen: boolean
  allowDrawWhenCallout?: boolean
  stakes?: PresentationStakes
}) {
  const { team, teamIndex, round, player, playerIndex } = getTurn(match)
  const { phase } = match
  const drawButton = useRef<HTMLButtonElement>(null)
  const waiting = phase.kind === 'waiting' && !drawDisabled && (allowDrawWhenCallout || !calloutOpen)
  const isSuddenDeath = match.roundStage === 'sudden-death'
  const theme = TEAM_THEMES[teamIndex % TEAM_THEMES.length]

  useEffect(() => {
    if (waiting && !calloutOpen) drawButton.current?.focus({ preventScroll: true })
  }, [waiting, calloutOpen])

  if (phase.kind === 'finished' || phase.kind === 'round-break' || phase.kind === 'sudden-death-intro') return null

  const memberNote = team.players.length > 0
    ? `Anggota ${playerIndex + 1} dari ${team.players.length}`
    : 'Perwakilan tim'

  return <section className="pk-turn" aria-label="Giliran">
    <div className="pk-turn-team">
      <div className="pk-round">
        {isSuddenDeath ? `Sudden Death · Putaran ${round}` : `Putaran ${round} dari ${match.config.turns}`}
      </div>
      <div className="pk-turn-badge" style={{ background: theme.hex, color: theme.ink }}>
        {team.name}
      </div>
    </div>
    <div className="pk-turn-name" aria-live="polite">
      <span className="pk-responder-kicker">Penjawab</span>
      <h2>{player}</h2>
      <span>{memberNote}</span>
    </div>

    <DrawWidget match={match} stakes={stakes} />

    <div className="pk-turn-action">
      <button
        className="pk-btn pk-btn-lime pk-draw"
        type="button"
        ref={drawButton}
        disabled={!waiting}
        onClick={isSuddenDeath ? onOpenSuddenDeath : onDraw}
      >
        <Icon name={isSuddenDeath ? 'bolt' : 'spark'} />
        {phase.kind === 'waiting'
          ? (isSuddenDeath ? 'Buka Soal Penentu' : TURN_ACTION.waiting)
          : TURN_ACTION[phase.kind]}
      </button>
      <p className="pk-side-hint">Tekan <kbd>Spasi</kbd> untuk mulai</p>
    </div>
  </section>
}

export function ScorePanel({
  match,
  standingsOverride,
}: {
  match: Match
  standingsOverride?: PresentationStanding[]
}) {
  const { teamIndex } = getTurn(match)
  const { phase, history } = match
  const standings = standingsOverride ?? getStandings(match)
  const showActiveTeam = phase.kind !== 'finished' && phase.kind !== 'round-break' && phase.kind !== 'sudden-death-intro'
  const showThrows = match.roundStage === 2 && match.config.risk === 'medium'

  return <aside className="pk-side">
    <section className="pk-panel pk-scores" aria-labelledby="pk-score-heading">
      <div className="pk-panel-label-row">
        <h2 id="pk-score-heading"><Icon name="trophy" /> Skor tim</h2>
        <span>{showThrows ? 'Kartu lempar' : `${match.config.teams.length} tim`}</span>
      </div>
      <ol>
        {standings.map((entry) => {
          const entryTheme = TEAM_THEMES[entry.index % TEAM_THEMES.length]
          const active = entry.index === teamIndex && showActiveTeam
          const throwsRemaining = match.throwsLeft[entry.index] ?? 0
          return <li
            key={entry.index}
            className={active ? 'pk-score-active' : ''}
            style={{ '--team-color': entryTheme.hex, '--team-soft': entryTheme.soft, '--team-ink': entryTheme.text } as CSSProperties}
          >
            <div className="pk-score-row">
              <span className="pk-score-team">{entry.team.name}</span>
              <span className="pk-score-rank" aria-label={`Peringkat ${entry.rank}`}>#{entry.rank}</span>
            </div>
            <div className="pk-score-points">
              <strong>{entry.score < 0 ? scoreDelta(entry.score) : entry.score}</strong> <small>poin</small>
            </div>
            {showThrows && (
              <span className={`pk-throw-chip ${throwsRemaining > 0 ? 'has-throw' : ''}`} title="Jatah lempar bom">
                💣 {throwsRemaining}×
              </span>
            )}
          </li>
        })}
      </ol>
    </section>

    {history.length > 0 && (
      <section className="pk-panel pk-history" aria-labelledby="pk-history-heading">
        <div className="pk-panel-label-row">
          <h2 id="pk-history-heading">Jejak petak</h2>
          <span>{history.length} selesai</span>
        </div>
        <ul>
          {history.slice(0, 4).map((entry, idx) => {
            const entryTheme = TEAM_THEMES[entry.team % TEAM_THEMES.length]
            const good = entry.outcome === 'correct'
            const tag = entry.roundStage === 'sudden-death' ? '⚡SD' : `#${String(entry.tile + 1).padStart(2, '0')}`
            return <li key={`${entry.roundStage}-${entry.turn}-${entry.tile}-${idx}`}>
              <span className="pk-history-tile" style={{ background: entryTheme.soft, color: entryTheme.text }}>{tag}</span>
              <span className="pk-history-who">
                {entry.player}
                {entry.thrownFrom !== null && <em> (oper)</em>}
              </span>
              <span className={`pk-history-badge ${good ? 'is-good' : 'is-miss'}`}>
                {entry.tileKind === 'bomb' ? '💣 ' : ''}{scoreDelta(entry.delta)}
              </span>
            </li>
          })}
        </ul>
      </section>
    )}
  </aside>
}

export function AnswerCheck() {
  return <div className="pk-ceremony pk-checking" role="status">
    <div className="pk-ceremony-emblem"><Icon name="shield" /></div>
    <h3>Memeriksa jawaban…</h3>
    <span className="pk-check-dots" aria-hidden="true"><i /><i /><i /></span>
  </div>
}

export function TurnResult({
  match,
  tile,
  outcome,
  explanation,
  playerName,
  prize,
  showRemainingTime = false,
  onContinue,
  continueLabel = 'Lanjut',
  continueDisabled = false,
}: {
  match: Match
  tile: Tile
  outcome: Outcome
  explanation?: string | null
  playerName?: string | null
  prize?: { name: string; awarded: boolean }
  showRemainingTime?: boolean
  onContinue?: () => void
  continueLabel?: string
  continueDisabled?: boolean
}) {
  const bomb = tile.kind === 'bomb'
  const correct = outcome.kind === 'correct'
  const timeout = outcome.kind === 'timeout'
  const title = bomb
    ? (correct ? 'Bom padam!' : 'Bom meledak!')
    : (correct ? 'Jawaban benar!' : timeout ? 'Waktu habis!' : 'Jawaban salah!')
  const answeringTeam = match.config.teams[outcome.team]
  const thrownFromTeam = outcome.thrownFrom !== null && outcome.thrownFrom !== undefined
    ? match.config.teams[outcome.thrownFrom]
    : null
  const teamSummary = answeringTeam
    ? thrownFromTeam
      ? `Lemparan ${thrownFromTeam.name} ke ${answeringTeam.name}${playerName ? ` · ${playerName}` : ''}`
      : `${prize ? answeringTeam.name : `Tim ${answeringTeam.name}`}${playerName && playerName !== answeringTeam.name ? ` · ${playerName}` : ''}`
    : null

  return <div className="pk-result" data-outcome={outcome.kind} data-tile={tile.kind} data-prize={prize?.awarded ? 'won' : undefined} role="status">
    {prize?.awarded && <section className="pk-prize-reveal">
      <div className="pk-prize-gift" aria-hidden="true"><span className="pk-prize-lid" /><span className="pk-prize-box" /></div>
      <div><p>Selamat, {answeringTeam?.name ?? 'tim pemenang'}!</p><h3>{prize.name}</h3></div>
    </section>}
    <div className="pk-result-main">
      <div className="pk-result-icon" aria-hidden="true">
        {bomb ? (
          <svg viewBox="-39 -39 78 78">
            {correct ? <BombSymbol lit={false} /> : <BlastSymbol animate />}
          </svg>
        ) : (
          <Icon name={correct ? 'check' : timeout ? 'clock' : 'close'} />
        )}
      </div>
      <div className="pk-result-copy">
        <h3>{title}</h3>
        {teamSummary && <p>{teamSummary}</p>}
        {prize && !prize.awarded && <p>Petak hadiah terlewat.</p>}
      </div>
    </div>
    <div className="pk-result-points">
      <strong>{scoreDelta(outcome.delta)}</strong>
      <span>poin</span>
    </div>
    <div className="pk-result-answer">
      <div className="pk-result-key-row">
        <span>Kunci jawaban</span>
        <b>{tile.question.choices[tile.question.answer] ?? ''}</b>
      </div>
      {explanation && (
        <p className="pk-result-explanation">
          <strong>Pembahasan:</strong> {explanation}
        </p>
      )}
    </div>
    {(showRemainingTime || onContinue) && (
      <div className="pk-result-actions">
        <span className="pk-result-time">
          {showRemainingTime
            ? <>Sisa waktu: <b>{correct ? formatRemainingSeconds(outcome.remainingMs) : '0,0 dtk'}</b></>
            : null}
        </span>
        {onContinue && (
          <button
            type="button"
            className="pk-btn pk-btn-lime pk-btn-sm"
            disabled={continueDisabled}
            onClick={onContinue}
          >
            {continueLabel} <Icon name="arrowRight" />
          </button>
        )}
      </div>
    )}
  </div>
}

export function RoundBreakPanel({
  match,
  onNextRound,
  standingsOverride,
  bombCountOverride,
}: {
  match: Match
  onNextRound: () => void
  standingsOverride?: PresentationStanding[]
  bombCountOverride?: number
}) {
  const standings = standingsOverride ?? getStandings(match)
  const bombCount2 = bombCountOverride ?? computeBombCount(match.config.size, match.config.teams.length, match.config.risk, 2)

  return <section className="pk-finish pk-round-break" aria-labelledby="pk-round-break-title">
    <span className="pk-ceremony-tag">BABAK 1 TUNTAS!</span>
    <h2 id="pk-round-break-title">Siap Masuk Babak 2: Bom Misteri!</h2>
    <p className="pk-round-break-desc">
      {match.config.risk === 'medium'
        ? `Ada ${bombCount2} bom acak tersembunyi di papan baru. Setiap kelompok mendapat 1× Kartu Lempar Bom!`
        : `Papan baru ${match.config.size} petak siap dimainkan dengan skor yang terus berlanjut.`}
    </p>

    <ol className="pk-standing">
      {standings.map((item) => {
        const theme = TEAM_THEMES[item.index % TEAM_THEMES.length]
        return <li key={item.index}>
          <span className="pk-rank" style={{ background: theme.hex, color: theme.ink }}>{item.rank}</span>
          <strong>{item.team.name}</strong>
          <b style={{ color: theme.text }}>{item.score} poin</b>
        </li>
      })}
    </ol>

    <button className="pk-btn pk-btn-3d pk-btn-green pk-btn-hero" type="button" onClick={onNextRound}>
      <Icon name="play" /> Lanjut ke Babak 2
    </button>
  </section>
}

export function SuddenDeathIntroPanel({
  match,
  tiedTeams,
  onStart,
  nextTeamName,
  reserveRemaining,
  buttonLabel = 'Mulai Sudden Death',
  disabled = false,
}: {
  match: Match
  tiedTeams: number[]
  onStart: () => void
  nextTeamName?: string | null
  reserveRemaining?: number
  buttonLabel?: string
  disabled?: boolean
}) {
  const tiedScore = match.scores[tiedTeams[0]] ?? 0
  return <section className="pk-finish pk-sudden-intro" aria-labelledby="pk-sd-title">
    <span className="pk-ceremony-tag">SKOR TERTINGGI SERI ({tiedScore} POIN)</span>
    <h2 id="pk-sd-title">⚡ Babak Sudden Death!</h2>
    <p className="pk-round-break-desc">
      Setiap kelompok yang seri menjawab 1 soal bergantian (+100 benar, tanpa bom). Jika poin masih sama, sisa waktu menjawab benar tercepat menjadi penentu!
    </p>
    {(nextTeamName || reserveRemaining !== undefined) && (
      <p className="pk-round-break-desc">
        {nextTeamName && <>Giliran berikutnya: <strong>{nextTeamName}</strong></>}
        {nextTeamName && reserveRemaining !== undefined ? ' · ' : ''}
        {reserveRemaining !== undefined && <>Sisa cadangan: <strong>{reserveRemaining} soal</strong></>}
      </p>
    )}

    <div className="pk-sd-teams">
      {tiedTeams.map((idx) => {
        const theme = TEAM_THEMES[idx % TEAM_THEMES.length]
        return <span key={idx} className="pk-intro-team-chip" style={{ background: theme.hex, color: theme.ink }}>
          {match.config.teams[idx]?.name} · {match.scores[idx]} poin
        </span>
      })}
    </div>

    <button className="pk-btn pk-btn-3d pk-btn-amber pk-btn-hero" type="button" disabled={disabled} onClick={onStart}>
      <Icon name="bolt" /> {buttonLabel}
    </button>
  </section>
}

function fireChampionConfetti() {
  fireArcadeConfetti('finish')
  confetti({
    particleCount: 70,
    angle: 60,
    spread: 65,
    origin: { x: 0.08, y: 0.72 },
    colors: ['#fde047', '#fb923c', '#38bdf8', '#22c55e', '#fb7185'],
  })
  confetti({
    particleCount: 70,
    angle: 120,
    spread: 65,
    origin: { x: 0.92, y: 0.72 },
    colors: ['#fde047', '#fb923c', '#38bdf8', '#22c55e', '#fb7185'],
  })
}

export function VictoryCeremony({
  match,
  reducedMotion,
  muted,
  onToggleMute,
  onCue,
  onChampionRevealed,
  onReplayStart,
  onFinishView,
  standingsOverride,
  tieNoteOverride,
  titlePrefix,
}: {
  match: Match
  reducedMotion: boolean
  muted: boolean
  onToggleMute: () => void
  onCue: (cue: QuizSoundCue, step?: number) => void
  onChampionRevealed?: () => void
  onReplayStart?: () => void
  onFinishView: () => void
  standingsOverride?: PresentationStanding[]
  tieNoteOverride?: string | null
  titlePrefix?: string
}) {
  const standings = useMemo(() => standingsOverride ?? getStandings(match), [standingsOverride, match])
  const topSlots = useMemo(() => standings.slice(0, 3), [standings])
  const sharedChampion = standings[1]?.rank === 1
  const revealRanks = useMemo(
    () => Array.from(new Set(topSlots.map(entry => entry.rank))).sort((left, right) => right - left),
    [topSlots],
  )
  const [replayNonce, setReplayNonce] = useState(0)
  const [skipped, setSkipped] = useState(reducedMotion)
  const [revealedCount, setRevealedCount] = useState(reducedMotion ? revealRanks.length : 0)
  const skipRef = useRef<HTMLButtonElement>(null)
  const continueRef = useRef<HTMLButtonElement>(null)

  const isComplete = skipped || reducedMotion || revealedCount >= revealRanks.length
  const visibleRankFloor = isComplete
    ? 1
    : revealedCount === 0
      ? Number.POSITIVE_INFINITY
      : (revealRanks[revealedCount - 1] ?? 1)
  const activeRank = isComplete ? 1 : (revealRanks[revealedCount - 1] ?? null)

  useEffect(() => {
    if (reducedMotion || skipped) {
      if (reducedMotion) onChampionRevealed?.()
      return
    }
    const timers: number[] = []
    let cursorMs = 140

    timers.push(window.setTimeout(() => onCue('podium-drumroll'), cursorMs))

    revealRanks.forEach((rank, idx) => {
      const isLast = idx === revealRanks.length - 1
      const isMulti = revealRanks.length > 1
      if (idx === 0) {
        cursorMs = 1050
      } else if (isLast && isMulti) {
        const drumrollAt = cursorMs + 620
        timers.push(window.setTimeout(() => onCue('podium-drumroll'), drumrollAt))
        cursorMs += 2050
      } else {
        const drumrollAt = cursorMs + 520
        timers.push(window.setTimeout(() => onCue('podium-drumroll'), drumrollAt))
        cursorMs += 1600
      }

      const stepNumber = idx + 1
      timers.push(window.setTimeout(() => {
        setRevealedCount(stepNumber)
        if (isLast) {
          onCue('podium-champion')
          onChampionRevealed?.()
          fireChampionConfetti()
        } else {
          onCue('podium-step', rank)
          fireArcadeConfetti('round')
        }
      }, cursorMs))
    })

    return () => {
      for (const id of timers) window.clearTimeout(id)
    }
  }, [replayNonce, reducedMotion, skipped, revealRanks, onCue, onChampionRevealed])

  useEffect(() => {
    const button = isComplete ? continueRef : skipRef
    button.current?.focus({ preventScroll: true })
  }, [isComplete])

  const handleSkip = () => {
    if (isComplete) return
    setSkipped(true)
    setRevealedCount(revealRanks.length)
    onCue('podium-champion')
    onChampionRevealed?.()
    if (!reducedMotion) fireChampionConfetti()
  }

  const handleReplay = () => {
    onReplayStart?.()
    setSkipped(false)
    setRevealedCount(0)
    setReplayNonce(n => n + 1)
  }

  const tieNote = tieNoteOverride !== undefined ? tieNoteOverride : tieResolutionNote(match, standings)
  const showSdTime = match.tieResolution === 'sudden-death-time'
  const showTotalTime = match.tieResolution === 'total-time'
  const headline = isComplete
    ? (sharedChampion ? 'Juara Bersama!' : `${standings[0]?.team.name ?? 'Tim'} Juara 1!`)
    : activeRank !== null
      ? `Peringkat ${activeRank} terbuka`
      : 'Membuka klasemen…'

  return <div
    className={`pk-victory${skipped || reducedMotion ? ' is-skipped' : ''}`}
    role="dialog"
    aria-modal="true"
    aria-labelledby="pk-victory-title"
  >
    <div className="pk-victory-topbar">
      <strong>{titlePrefix ? `Mystery Board · ${titlePrefix}` : 'Mystery Board'}</strong>
      <div className="pk-tools">
        <button
          type="button"
          className="pk-icon-btn"
          aria-label={muted ? 'Nyalakan suara' : 'Matikan suara'}
          aria-pressed={!muted}
          onClick={onToggleMute}
        >
          <Icon name={muted ? 'volumeOff' : 'volume'} />
        </button>
        {!isComplete && (
          <button ref={skipRef} type="button" className="pk-pill-btn" onClick={handleSkip}>Lewati Animasi</button>
        )}
      </div>
    </div>

    <div className="pk-victory-stage">
      <header className="pk-victory-header">
        <div aria-live="polite">
          <p>{match.history.length} soal dimainkan{isComplete && tieNote ? ` · ${tieNote}` : ''}</p>
          <h2 id="pk-victory-title">{headline}</h2>
        </div>
        <div className="pk-victory-mascot" aria-hidden="true">
          <Icon name="spark" />
          <img src="/assets/papan-kuis/papan-kuis-maskot-lompat.webp" alt="" />
        </div>
      </header>

      <ol className="pk-victory-list" aria-label="Peringkat juara">
        {topSlots.map(entry => {
          const theme = TEAM_THEMES[entry.index % TEAM_THEMES.length]
          const revealed = entry.rank >= visibleRankFloor
          const timeText = showSdTime && entry.sdTimeMs > 0
            ? ` · ${formatRemainingSeconds(entry.sdTimeMs)}`
            : showTotalTime && entry.correctTimeMs > 0
              ? ` · ${formatRemainingSeconds(entry.correctTimeMs)}`
              : ''
          return <li
            key={entry.index}
            data-rank={entry.rank}
            data-revealed={revealed}
            data-active={activeRank === entry.rank}
            style={{ '--team-color': theme.hex, '--team-soft': theme.soft, '--team-ink': theme.text } as CSSProperties}
          >
            <span className="pk-victory-rank" aria-label={`Peringkat ${entry.rank}`}>{String(entry.rank).padStart(2, '0')}</span>
            {revealed ? (
              <>
                <strong>{entry.team.name}</strong>
                <span className="pk-victory-points"><b>{entry.score}</b> poin{timeText}</span>
              </>
            ) : <span className="pk-victory-sealed">Belum dibuka</span>}
          </li>
        })}
      </ol>

      {isComplete && (
        <div className="pk-victory-footer">
          <button ref={continueRef} type="button" className="pk-btn pk-btn-lime pk-btn-hero" onClick={onFinishView}>
            <Icon name="grid" /> Lanjut ke Rekap &amp; Papan
          </button>
          {!reducedMotion && (
            <button type="button" className="pk-btn pk-btn-soft" onClick={handleReplay}>
              <Icon name="refresh" /> Putar Ulang
            </button>
          )}
        </div>
      )}
    </div>
  </div>
}

export function FinishPanel({
  match,
  reset,
  onReplayCeremony,
  standingsOverride,
  tieNoteOverride,
  headlineOverride,
  onViewReport,
  onExit,
  resetLabel = 'Main lagi',
  exitLabel = 'Kembali ke Daftar Sesi',
  actionDisabled = false,
  incomplete = false,
  sdTiedTeams,
  showDetailedTimes = false,
}: {
  match: Match
  reset: () => void
  onReplayCeremony?: () => void
  standingsOverride?: PresentationStanding[]
  tieNoteOverride?: string | null
  headlineOverride?: string
  onViewReport?: () => void
  onExit?: () => void
  resetLabel?: string
  exitLabel?: string
  actionDisabled?: boolean
  incomplete?: boolean
  sdTiedTeams?: number[]
  showDetailedTimes?: boolean
}) {
  const standings = standingsOverride ?? getStandings(match)
  const shared = standings[1]?.rank === 1
  const tieNote = tieNoteOverride !== undefined ? tieNoteOverride : tieResolutionNote(match, standings)
  const showSdTime = match.tieResolution === 'sudden-death-time'
  const showTotalTime = match.tieResolution === 'total-time'
  const title = useRef<HTMLHeadingElement>(null)
  const championNames = standings.filter(entry => entry.rank === 1).map(entry => entry.team.name)

  useEffect(() => {
    title.current?.focus()
  }, [])

  const headingText = headlineOverride
    ?? (incomplete
      ? 'Sesi diakhiri'
      : shared
        ? 'Juara bersama!'
        : `${standings[0]?.team.name ?? 'Tim'} menang!`)

  return <section className="pk-finish pk-recap" aria-labelledby="pk-finish-title">
    <header className="pk-recap-heading">
      <span className="pk-recap-icon"><Icon name="trophy" /></span>
      <div>
        <h2 id="pk-finish-title" ref={title} tabIndex={-1}>
          {headingText}
        </h2>
        {shared && !incomplete && <p>{championNames.join(' · ')}</p>}
        {tieNote && <p className="pk-finish-reason">{tieNote}</p>}
        <p>{match.history.length} soal dimainkan</p>
      </div>
    </header>

    <ol className="pk-recap-list" aria-label="Skor akhir semua tim">
      {standings.map((item) => {
        const theme = TEAM_THEMES[item.index % TEAM_THEMES.length]
        let timeText = ''
        if (showDetailedTimes) {
          const showSdForRow = showSdTime
            ? (item.sdTimeMs > 0 || Boolean(sdTiedTeams?.includes(item.index)))
            : (!showTotalTime && item.sdTimeMs > 0)
          if (showSdForRow) {
            timeText = ` · SD ${formatRemainingSeconds(item.sdTimeMs)} · Utama ${formatRemainingSeconds(item.correctTimeMs)}`
          } else if (item.correctTimeMs > 0) {
            timeText = ` · ${formatRemainingSeconds(item.correctTimeMs)}`
          }
        } else {
          timeText = showSdTime && item.sdTimeMs > 0
            ? ` · ${formatRemainingSeconds(item.sdTimeMs)}`
            : showTotalTime && item.correctTimeMs > 0
              ? ` · ${formatRemainingSeconds(item.correctTimeMs)}`
              : ''
        }
        return <li key={item.index} style={{ '--team-soft': theme.soft, '--team-ink': theme.text } as CSSProperties}>
          <span aria-label={`Peringkat ${item.rank}`}>{String(item.rank).padStart(2, '0')}</span>
          <strong>{item.team.name}</strong>
          <span><b>{item.score}</b> poin{timeText}</span>
        </li>
      })}
    </ol>

    <div className="pk-finish-actions">
      {onViewReport && (
        <button className="pk-btn pk-btn-lime" type="button" onClick={onViewReport}>
          <Icon name="trophy" /> Lihat Rekap &amp; Unduh CSV
        </button>
      )}
      <button
        className={`pk-btn ${onViewReport ? 'pk-btn-soft' : 'pk-btn-lime'}`}
        type="button"
        disabled={actionDisabled}
        onClick={reset}
      >
        <Icon name="refresh" /> {resetLabel}
      </button>
      {onReplayCeremony && (
        <button className="pk-btn pk-btn-soft" type="button" onClick={onReplayCeremony}>
          <Icon name="trophy" /> Putar Selebrasi
        </button>
      )}
      {onExit && (
        <button className="pk-btn pk-btn-outline" type="button" onClick={onExit}>
          {exitLabel}
        </button>
      )}
    </div>
  </section>
}
