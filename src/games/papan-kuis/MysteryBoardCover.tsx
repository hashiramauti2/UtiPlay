import type { CSSProperties, ReactNode } from 'react'
import { Icon } from '../../ui/Icon'
import { TEAM_THEMES } from './QuizBoard'
import type { Risk, RoundCount } from './engine'

export type MysteryBoardCoverTeam = {
  name: string
  memberCount: number | null
}

type Props = {
  eyebrow: string
  title: string
  description: string
  statusBadge?: { label: string; status: string } | null
  teams: MysteryBoardCoverTeam[]
  rounds: RoundCount
  risk: Risk
  tilesPerRound: number
  normalPoints: number
  bomb1Count: number
  bomb2Count: number
  preferHardBombs: boolean
  actions: ReactNode
}

function splitCoverTitle(title: string): { lead: string; accent: string | null; isCustom: boolean } {
  const clean = title.trim().replace(/\s+/g, ' ') || 'Mystery Board'
  const isCustom = clean.toLowerCase() !== 'mystery board'
  const words = clean.split(' ')
  if (words.length < 2) {
    return { lead: clean, accent: null, isCustom }
  }
  return {
    lead: words.slice(0, -1).join(' '),
    accent: words[words.length - 1],
    isCustom,
  }
}

export function MysteryBoardCover({
  eyebrow,
  title,
  description,
  statusBadge,
  teams,
  rounds,
  risk,
  tilesPerRound,
  normalPoints,
  bomb1Count,
  bomb2Count,
  preferHardBombs,
  actions,
}: Props) {
  const heading = splitCoverTitle(title)
  const teamCount = Math.max(1, teams.length)
  const bombsPerTeam = Math.max(0, Math.round(bomb1Count / teamCount))

  return (
    <>
      <div className="pk-intro-hero">
        <div className="pk-intro-copy">
          {statusBadge ? (
            <div className="pk-intro-eyebrow-row">
              <p className="pk-intro-brand">{eyebrow}</p>
              <span className={`pk-status-pill is-${statusBadge.status}`}>{statusBadge.label}</span>
            </div>
          ) : (
            <p className="pk-intro-brand">{eyebrow}</p>
          )}
          <h1 className={heading.isCustom ? 'is-custom-title' : undefined}>
            {heading.lead}
            {heading.accent ? (
              <>
                {' '}
                <span>{heading.accent}</span>
              </>
            ) : null}
          </h1>
          <p className="pk-intro-description">{description}</p>
        </div>

        <div className="pk-cover-art">
          <div className="pk-cover-decor" aria-hidden="true">
            <span className="pk-cover-shadow" />
            <span className="pk-cover-tile pk-cover-tile-question">?</span>
            <span className="pk-cover-tile pk-cover-tile-spark"><Icon name="star" /></span>
            <span className="pk-cover-tile pk-cover-tile-bolt"><Icon name="bolt" /></span>
            <Icon name="spark" className="pk-cover-glint pk-cover-glint-start" />
            <Icon name="spark" className="pk-cover-glint pk-cover-glint-end" />
          </div>
          <img
            className="pk-cover-mascot"
            src="/assets/papan-kuis/papan-kuis-maskot-lompat.webp"
            alt="Maskot robot UtiPlay melompat sambil membawa petak kejutan"
            fetchPriority="high"
          />
        </div>

        <div className="pk-intro-actions">{actions}</div>
      </div>

      <div className="pk-intro-details">
        <section className="pk-intro-roster" aria-labelledby="pk-intro-roster-title">
          <h2 id="pk-intro-roster-title">{teams.length} tim bermain</h2>
          <div className="pk-intro-teams" aria-label="Daftar tim">
            {teams.map((team, index) => {
              const theme = TEAM_THEMES[index % TEAM_THEMES.length]
              return (
                <span
                  key={`${index}-${team.name}`}
                  className="pk-intro-team-chip"
                  style={{ '--team-color': theme.hex, '--team-soft': theme.soft } as CSSProperties}
                >
                  <span className="pk-team-dot" aria-hidden="true" />
                  <span>
                    {team.name}
                    {team.memberCount !== null && (
                      <small>
                        {team.memberCount > 0 ? ` · ${team.memberCount} siswa` : ' · siap'}
                      </small>
                    )}
                  </span>
                </span>
              )
            })}
          </div>
        </section>

        <section className="pk-intro-format" aria-labelledby="pk-intro-format-title">
          <h2 id="pk-intro-format-title">
            {rounds} babak · {tilesPerRound} petak{rounds === 2 ? ' per babak' : ''}
          </h2>
          <div className="pk-intro-rounds">
            <div className="pk-intro-round-card">
              <Icon name="grid" />
              <div>
                <b>Babak 1 · Sapu Bersih</b>
                <span>
                  {risk === 'medium'
                    ? `${bomb1Count} bom dibagi rata (${bombsPerTeam}/tim)${preferHardBombs ? ' · soal Sulit' : ''}`
                    : `Semua petak soal biasa (+${normalPoints})`}
                </span>
              </div>
            </div>
            {rounds === 2 && (
              <div className="pk-intro-round-card is-mystery">
                <Icon name="bolt" />
                <div>
                  <b>Babak 2 · Bom Misteri</b>
                  <span>
                    {risk === 'medium'
                      ? `${bomb2Count} bom tersembunyi · Kerjakan atau Lempar (1×)`
                      : 'Babak penentu habis petak'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
