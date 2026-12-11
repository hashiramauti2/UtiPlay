import { useEffect, useState } from 'react'
import { computeColumns, POINTS, scoreDelta, type Match } from './engine'

export const TEAM_THEMES = [
  { name: 'Merah', hex: '#e11d48', edge: '#9f1239', soft: '#ffe4e6', ink: '#ffffff', text: '#be123c' },
  { name: 'Biru', hex: '#0284c7', edge: '#075985', soft: '#e0f2fe', ink: '#ffffff', text: '#0369a1' },
  { name: 'Amber', hex: '#f59e0b', edge: '#b45309', soft: '#fef3c7', ink: '#451a03', text: '#b45309' },
  { name: 'Ungu', hex: '#7c3aed', edge: '#5b21b6', soft: '#ede9fe', ink: '#ffffff', text: '#6d28d9' },
  { name: 'Oranye', hex: '#ea580c', edge: '#9a3412', soft: '#ffedd5', ink: '#ffffff', text: '#c2410c' },
  { name: 'Teal', hex: '#0d9488', edge: '#115e59', soft: '#ccfbf1', ink: '#ffffff', text: '#0f766e' },
] as const

export const TEAM_COLORS = TEAM_THEMES.map(theme => theme.hex)

const CLOSED_TILES = [
  { face: '#cceeff', edge: '#82bddd', markInk: '#2b7199', mark: 'M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2Z' },
  { face: '#fff0ae', edge: '#ddbb64', markInk: '#8c641c', mark: 'M-7 0A7 7 0 1 0 7 0 7 7 0 1 0-7 0Z' },
  { face: '#ffd5e1', edge: '#e6a0b6', markInk: '#a0476c', mark: 'M0-9 7 0 0 9-7 0Z' },
  { face: '#c9f3df', edge: '#86cbb2', markInk: '#2b7a66', mark: 'M-8 4-3-4 2 4 7-4' },
  { face: '#e9dcff', edge: '#b9a2de', markInk: '#6e4ba7', mark: 'M-8 0H8M0-8V8' },
] as const

export function BombSymbol({ lit = true }: { lit?: boolean }) {
  return <g>
    <path d="M6-14c0-11 4-17 15-18" fill="none" stroke="#f59e0b" strokeWidth="4.2" strokeLinecap="round" />
    {lit && <path d="M23-34l2.5 5.2 5.8 1-4.6 3.3 1 5.7-4.8-3.7-4.8 3.1 1-5.8-4.1-3.9 5.8.8Z" fill="#fde047" stroke="#ea580c" strokeWidth="1.4" />}
    <path d="M-2-23h12a3 3 0 0 1 3 3v7H-5v-7a3 3 0 0 1 3-3Z" fill="#64748b" stroke="#0f172a" strokeWidth="2.2" />
    <circle cy="3" r="22" fill="#1e293b" stroke="#ffffff" strokeWidth="2.8" />
    <path d="M-16 6a17 17 0 0 0 32 2" fill="none" stroke="#0f172a" strokeWidth="5" strokeLinecap="round" />
    <ellipse cx="-8" cy="-6" rx="7" ry="4" transform="rotate(-28 -8 -6)" fill="#64748b" />
    <circle cx="-13" cy="10" r="2.2" fill="#475569" />
    {!lit && <>
      <circle cx="0" cy="3" r="14" fill="#10b981" stroke="#ffffff" strokeWidth="2.2" />
      <path d="m-6 3 4.2 4.5 7.5-8.5" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </>}
  </g>
}

export function BlastSymbol({ animate }: { animate: boolean }) {
  return <g className={animate ? 'pk-blast' : undefined} aria-hidden="true">
    <circle r="20" fill="none" stroke="#fb923c" strokeWidth="4" />
    <path d="M0-32 5-11 21-25 15-7 33-6 17 4 30 18 11 14 9 32 0 16-15 29-13 12-32 12-17 1-27-17-10-12Z" fill="#f97316" stroke="#7c2d12" strokeWidth="2" strokeLinejoin="round" />
    <path d="m0-15 5 9 10 1-7 7 2 10-10-5-10 5 2-10-7-7 10-1Z" fill="#fef08a" />
  </g>
}

export function MysteryEmblem({ className = '' }: { className?: string }) {
  return <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <rect x="6" y="8" width="36" height="34" rx="10" fill="#ca8a04" />
    <rect x="6" y="4" width="36" height="34" rx="10" fill="#fde047" stroke="#ffffff" strokeWidth="3" />
    <text x="24" y="29" textAnchor="middle" fontSize="22" fontWeight="900" fill="#713f12">?</text>
  </svg>
}

export function QuizBoard({
  match,
  onTileClick,
  canPickTile = false,
  normalPointsOverride,
  bombTotalOverride,
}: {
  match: Match
  onTileClick?: (tileIndex: number) => void
  canPickTile?: boolean
  normalPointsOverride?: number
  bombTotalOverride?: number
}) {
  const { phase, roundStage, tiles } = match
  const { size, risk } = match.config
  const columns = computeColumns(size)
  const rows = Math.ceil(size / columns)
  const stepX = 114
  const stepY = rows >= 5 ? 92 : 96
  const tileHeight = stepY - 12
  const boardWidth = columns * stepX
  const boardHeight = rows * stepY
  const drawing = phase.kind === 'draw' ? phase : null
  const [clock, setClock] = useState(0)

  useEffect(() => {
    if (!drawing) return
    const id = window.setInterval(() => setClock(Date.now()), 32)
    return () => window.clearInterval(id)
  }, [drawing])

  const highlight = drawing?.path[Math.min(
    drawing.path.length - 1,
    Math.max(0, Math.floor((clock - drawing.startedAt) / drawing.stepMs)),
  )]
  const remaining = size - tiles.filter(tile => tile.outcome).length
  const bombTotal = bombTotalOverride ?? tiles.filter(tile => tile.kind === 'bomb').length
  const normalCorrect = normalPointsOverride ?? POINTS.normal.correct

  const stagePill = roundStage === 'sudden-death'
    ? 'Sudden Death'
    : roundStage === 2
      ? `${bombTotal} bom misteri`
      : risk === 'medium'
        ? `${bombTotal} bom adil`
        : 'Mode santai'

  return <>
    <svg
      className="pk-board-svg"
      viewBox={`0 0 ${boardWidth} ${boardHeight}`}
      role="img"
      aria-label={`Papan ${size} petak, ${remaining} belum dijawab`}
    >
      {Array.from({ length: size }, (_, index) => {
        const row = Math.floor(index / columns)
        const x = (index % columns) * stepX + 4
        const y = row * stepY + 2
        const palette = CLOSED_TILES[(index + row * 2) % CLOSED_TILES.length]
        const tile = tiles[index]
        const outcome = tile?.outcome
        const opened = (phase?.kind === 'reveal'
          || phase?.kind === 'bomb-choice'
          || phase?.kind === 'question'
          || phase?.kind === 'checking') && phase.tile === index
        const resolving = phase?.kind === 'result' && phase.tile === index
        const isCurrent = highlight === index || opened || resolving
        const revealed = Boolean(opened || outcome)
        const isBomb = revealed && tile?.kind === 'bomb'
        const isPrize = revealed && !!tile?.prizeName
        const teamTheme = outcome ? TEAM_THEMES[outcome.team % TEAM_THEMES.length] : null
        const clickable = Boolean(onTileClick && canPickTile && !revealed)

        const faceFill = !revealed
          ? isCurrent ? '#ffed91' : palette.face
          : isPrize ? '#ffe7ac' : isBomb && outcome && outcome.kind !== 'correct'
            ? '#fee2e2'
            : outcome?.kind === 'correct'
              ? '#ecfdf5'
              : '#f1f5f9'
        const edgeFill = !revealed ? palette.edge : isPrize ? '#a45e0c' : teamTheme?.edge ?? '#94a3b8'
        const strokeColor = isCurrent ? '#a82969' : revealed ? (teamTheme?.hex ?? '#cbd5e1') : palette.edge

        return <g
          key={index}
          transform={`translate(${x} ${y})`}
          className={[
            'pk-tile',
            isCurrent ? 'pk-tile-current' : '',
            clickable ? 'pk-tile-clickable' : '',
          ].filter(Boolean).join(' ')}
          role={clickable ? 'button' : undefined}
          tabIndex={clickable ? 0 : undefined}
          aria-label={clickable ? `Pilih petak ${String(index + 1).padStart(2, '0')}` : undefined}
          onClick={clickable ? () => onTileClick?.(index) : undefined}
          onKeyDown={clickable ? (event) => {
            if (event.repeat) return
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              event.stopPropagation()
              onTileClick?.(index)
            }
          } : undefined}
        >
          <rect x="0" y="5" width="106" height={tileHeight} rx="14" fill={edgeFill} opacity={revealed ? 0.38 : 1} />
          <rect
            className="pk-tile-face"
            width="106"
            height={tileHeight}
            rx="14"
            fill={faceFill}
            stroke={strokeColor}
            strokeWidth={isCurrent ? 4 : 2}
          />

          {!revealed ? <>
            <path d="M12 12h16" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.78" />
            <path
              d={palette.mark}
              transform="translate(86 20)"
              fill="none"
              stroke={isCurrent ? '#a82969' : palette.markInk}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="53"
              y={tileHeight / 2 + 12}
              textAnchor="middle"
              className="pk-tile-number"
              fill="#302345"
            >
              {String(index + 1).padStart(2, '0')}
            </text>
          </> : <>
            <text x="12" y="23" className="pk-tile-small" fill="#334155">
              {String(index + 1).padStart(2, '0')}
            </text>
            {teamTheme && (
              <g transform="translate(88 18)">
                <circle r="10" fill={teamTheme.hex} stroke="#ffffff" strokeWidth="2.2" />
                <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill={teamTheme.ink}>
                  {match.config.teams[outcome!.team]?.name.trim().charAt(0).toUpperCase() || '?'}
                </text>
              </g>
            )}
            <g transform={`translate(53 ${outcome ? tileHeight / 2 - 6 : tileHeight / 2 + 2})`}>
              {isBomb ? (
                <g transform="scale(.56)">
                  {outcome && outcome.kind !== 'correct'
                    ? <BlastSymbol animate={resolving} />
                    : <BombSymbol lit={!outcome} />}
                </g>
              ) : (
                <text
                  textAnchor="middle"
                  y="9"
                  className="pk-tile-symbol"
                  fill={outcome?.kind === 'correct' ? '#059669' : outcome ? '#e11d48' : '#0284c7'}
                >
                  {outcome ? (outcome.kind === 'correct' ? '✓' : '×') : '?'}
                </text>
              )}
            </g>
            {outcome && (
              <text
                textAnchor="middle"
                x="53"
                y={tileHeight - 9}
                className="pk-tile-score"
                fill={outcome.delta > 0 ? '#047857' : outcome.delta < 0 ? '#be123c' : '#475569'}
              >
                {scoreDelta(outcome.delta)}
              </text>
            )}
          </>}
        </g>
      })}
    </svg>
    <div className="pk-board-status" data-round={roundStage}>
      <span>{stagePill}</span>
      <strong>{remaining}/{size} petak tersisa</strong>
      <span>Soal biasa {scoreDelta(normalCorrect)}</span>
    </div>
  </>
}
