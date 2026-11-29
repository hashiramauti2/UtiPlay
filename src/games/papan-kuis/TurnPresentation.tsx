import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import confetti from 'canvas-confetti'
import { Icon } from '../../ui/Icon'
import { fireArcadeConfetti } from '../arcade/arcade-fx'
import type { QuizSoundCue } from './audio'
import { BlastSymbol, BombSymbol, MysteryEmblem, TEAM_THEMES } from './QuizBoard'
import {
  computeBombCount, formatRemainingSeconds, getStandings, getTurn, POINTS, scoreDelta,
  type Match, type Outcome, type Tile,
} from './engine'

function tieResolutionNote(match: Match): string | null {
  const standings = getStandings(match)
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

export function TurnCallout({ match, onReady, onDismiss }: {
  match: Match
  onReady: () => void
  onDismiss: () => void
}) {
  const { team, teamIndex, round, player, playerIndex } = getTurn(match)
  const theme = TEAM_THEMES[teamIndex % TEAM_THEMES.length]
  const suddenDeath = match.roundStage === 'sudden-death'
  const readyButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    readyButton.current?.focus({ preventScroll: true })
  }, [])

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
      <p className="pk-callout-note">Anggota {playerIndex + 1} dari {team.players.length}</p>
    </div>
    <div className="pk-callout-actions">
      <button
        ref={readyButton}
        type="button"
        className="pk-btn pk-btn-lime"
        aria-describedby="pk-callout-responder"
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

export function TileReveal({ tile, tileIndex }: { tile: Tile; tileIndex: number }) {
  const bomb = tile.kind === 'bomb'

  return <div className={`pk-ceremony pk-reveal${bomb ? ' pk-ceremony-bomb' : ''}`} role="status">
    {!bomb && <div className="pk-ceremony-emblem"><MysteryEmblem /></div>}
    <div className="pk-reveal-copy">
      <span className="pk-ceremony-tag">{bomb ? 'Awas, petak bom!' : 'Petak pertanyaan'}</span>
      <h3>{bomb ? 'Petak bom' : 'Petak biasa'} {String(tileIndex + 1).padStart(2, '0')}</h3>
      <div className="pk-ceremony-stakes">
        <span className="pk-stake-good"><b>{scoreDelta(POINTS[tile.kind].correct)}</b> jika benar</span>
        {bomb && <span className="pk-stake-risk"><b>{scoreDelta(POINTS.bomb.miss)}</b> jika salah atau waktu habis</span>}
      </div>
    </div>
    {bomb && <BombMascot />}
  </div>
}

export function BombChoiceCard({
  match,
  tileIndex,
  onChoose,
}: {
  match: Match
  tileIndex: number
  onChoose: (action: 'keep' | 'throw') => void
}) {
  const { team, teamIndex, player } = getTurn(match)
  const nextIndex = (teamIndex + 1) % match.config.teams.length
  const nextTeam = match.config.teams[nextIndex]
  const throwsLeft = match.throwsLeft[teamIndex] ?? 0

  return <section className="pk-ceremony pk-ceremony-bomb pk-bomb-choice" aria-labelledby="pk-bomb-choice-title">
    <div className="pk-reveal-copy">
      <span className="pk-ceremony-tag">Babak 2 · Kartu lempar ({throwsLeft}× tersisa)</span>
      <h3 id="pk-bomb-choice-title">Petak bom {String(tileIndex + 1).padStart(2, '0')}!</h3>
      <p className="pk-bomb-choice-lead">{player}, pilih tim yang akan menjawab.</p>
    </div>
    <BombMascot />
    <div className="pk-bomb-choice-actions">
      <button type="button" className="pk-btn pk-bomb-option" onClick={() => onChoose('keep')}>
        <span className="pk-bomb-option-icon"><Icon name="shield" /></span>
        <span className="pk-bomb-option-name">
          <b>Kerjakan Sendiri</b>
          <span>Tim {team.name} menjawab</span>
        </span>
        <span className="pk-bomb-option-stakes">
          <span className="pk-stake-good"><b>{scoreDelta(POINTS.bomb.correct)}</b> benar</span>
          <span className="pk-stake-risk"><b>{scoreDelta(POINTS.bomb.miss)}</b> salah/habis</span>
        </span>
      </button>
      <button type="button" className="pk-btn pk-bomb-option pk-bomb-option-throw" onClick={() => onChoose('throw')}>
        <span className="pk-bomb-option-icon"><Icon name="arrowUpRight" /></span>
        <span className="pk-bomb-option-name">
          <b>Lempar ke {nextTeam.name}</b>
          <span>Tim {team.name} mendapat 0 poin</span>
        </span>
        <span className="pk-bomb-option-stakes">
          <span className="pk-stake-good"><b>{scoreDelta(POINTS.bombThrown.correct)}</b> benar</span>
          <span className="pk-stake-risk"><b>{scoreDelta(POINTS.bombThrown.miss)}</b> salah/habis</span>
        </span>
      </button>
    </div>
  </section>
}

export function AnswerCheck() {
  return <div className="pk-ceremony pk-checking" role="status">
    <div className="pk-ceremony-emblem"><Icon name="shield" /></div>
    <h3>Memeriksa jawaban…</h3>
    <span className="pk-check-dots" aria-hidden="true"><i /><i /><i /></span>
  </div>
}

export function TurnResult({ match, tile, outcome }: { match: Match; tile: Tile; outcome: Outcome }) {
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

  return <div className="pk-result" data-outcome={outcome.kind} data-tile={tile.kind} role="status">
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
        {answeringTeam && (
          <p>{thrownFromTeam ? `Lemparan ${thrownFromTeam.name} ke ${answeringTeam.name}` : `Tim ${answeringTeam.name}`}</p>
        )}
      </div>
    </div>
    <div className="pk-result-points">
      <strong>{scoreDelta(outcome.delta)}</strong>
      <span>poin</span>
    </div>
    <div className="pk-result-answer">
      <span>Kunci jawaban</span>
      <b>{tile.question.choices[tile.question.answer]}</b>
    </div>
  </div>
}

export function RoundBreakPanel({ match, onNextRound }: { match: Match; onNextRound: () => void }) {
  const standings = getStandings(match)
  const bombCount2 = computeBombCount(match.config.size, match.config.teams.length, match.config.risk, 2)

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
}: {
  match: Match
  tiedTeams: number[]
  onStart: () => void
}) {
  const tiedScore = match.scores[tiedTeams[0]] ?? 0
  return <section className="pk-finish pk-sudden-intro" aria-labelledby="pk-sd-title">
    <span className="pk-ceremony-tag">SKOR TERTINGGI SERI ({tiedScore} POIN)</span>
    <h2 id="pk-sd-title">⚡ Babak Sudden Death!</h2>
    <p className="pk-round-break-desc">
      Setiap kelompok yang seri menjawab 1 soal bergantian (+100 benar, tanpa bom). Jika poin masih sama, sisa waktu menjawab benar tercepat menjadi penentu!
    </p>

    <div className="pk-sd-teams">
      {tiedTeams.map((idx) => {
        const theme = TEAM_THEMES[idx % TEAM_THEMES.length]
        return <span key={idx} className="pk-intro-team-chip" style={{ background: theme.hex, color: theme.ink }}>
          {match.config.teams[idx].name} · {match.scores[idx]} poin
        </span>
      })}
    </div>

    <button className="pk-btn pk-btn-3d pk-btn-amber pk-btn-hero" type="button" onClick={onStart}>
      <Icon name="bolt" /> Mulai Sudden Death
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
}: {
  match: Match
  reducedMotion: boolean
  muted: boolean
  onToggleMute: () => void
  onCue: (cue: QuizSoundCue, step?: number) => void
  onChampionRevealed?: () => void
  onReplayStart?: () => void
  onFinishView: () => void
}) {
  const standings = useMemo(() => getStandings(match), [match])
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

  const tieNote = tieResolutionNote(match)
  const showSdTime = match.tieResolution === 'sudden-death-time'
  const showTotalTime = match.tieResolution === 'total-time'
  const headline = isComplete
    ? (sharedChampion ? 'Juara Bersama!' : `${standings[0].team.name} Juara 1!`)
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
      <strong>Mystery Board</strong>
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
}: {
  match: Match
  reset: () => void
  onReplayCeremony?: () => void
}) {
  const standings = getStandings(match)
  const shared = standings[1]?.rank === 1
  const tieNote = tieResolutionNote(match)
  const showSdTime = match.tieResolution === 'sudden-death-time'
  const showTotalTime = match.tieResolution === 'total-time'
  const title = useRef<HTMLHeadingElement>(null)
  const championNames = standings.filter(entry => entry.rank === 1).map(entry => entry.team.name)

  useEffect(() => {
    title.current?.focus()
  }, [])

  return <section className="pk-finish pk-recap" aria-labelledby="pk-finish-title">
    <header className="pk-recap-heading">
      <span className="pk-recap-icon"><Icon name="trophy" /></span>
      <div>
        <h2 id="pk-finish-title" ref={title} tabIndex={-1}>
          {shared ? 'Juara bersama!' : `${standings[0].team.name} menang!`}
        </h2>
        {shared && <p>{championNames.join(' · ')}</p>}
        {!shared && tieNote && <p>{tieNote}</p>}
        <p>{match.history.length} soal dimainkan</p>
      </div>
    </header>

    <ol className="pk-recap-list" aria-label="Skor akhir semua tim">
      {standings.map((item) => {
        const theme = TEAM_THEMES[item.index % TEAM_THEMES.length]
        const timeText = showSdTime && item.sdTimeMs > 0
          ? ` · ${formatRemainingSeconds(item.sdTimeMs)}`
          : showTotalTime && item.correctTimeMs > 0
            ? ` · ${formatRemainingSeconds(item.correctTimeMs)}`
            : ''
        return <li key={item.index} style={{ '--team-soft': theme.soft, '--team-ink': theme.text } as CSSProperties}>
          <span aria-label={`Peringkat ${item.rank}`}>{String(item.rank).padStart(2, '0')}</span>
          <strong>{item.team.name}</strong>
          <span><b>{item.score}</b> poin{timeText}</span>
        </li>
      })}
    </ol>

    <div className="pk-finish-actions">
      <button className="pk-btn pk-btn-lime" type="button" onClick={reset}>
        <Icon name="refresh" /> Main lagi
      </button>
      {onReplayCeremony && (
        <button className="pk-btn pk-btn-soft" type="button" onClick={onReplayCeremony}>
          <Icon name="trophy" /> Putar Selebrasi
        </button>
      )}
    </div>
  </section>
}
