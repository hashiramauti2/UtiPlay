import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { LiveParticipant } from '../../services/live-api'
import { Icon } from '../../ui/Icon'
import { RaceProjectorGlyph } from './RaceProjectorGlyph'

const medals = ['gold-medal', 'silver-medal', 'bronze-medal'] as const
type RankingPosition = { index: number; left: number; top: number; score: number }

const ranksPerColumn = 5
const pageSize = ranksPerColumn * 2
const number = new Intl.NumberFormat('id-ID')

export function RaceLeaderboard({ participants, questionCount, finished }: {
  participants: LiveParticipant[]
  questionCount: number
  finished: boolean
}) {
  const [selectedPage, setSelectedPage] = useState(0)
  const pageCount = Math.max(1, Math.ceil(participants.length / pageSize))
  const page = Math.min(selectedPage, pageCount - 1)
  const pageStart = page * pageSize
  const pageEnd = Math.min(pageStart + pageSize, participants.length)
  const movePage = (step: number) => setSelectedPage(Math.max(0, Math.min(page + step, pageCount - 1)))
  const board = useRef<HTMLOListElement>(null)
  const previous = useRef({ width: 0, positions: new Map<string, RankingPosition>() })

  useLayoutEffect(() => {
    const list = board.current
    if (!list) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const width = list.clientWidth
    const resized = width !== previous.current.width
    const next = new Map<string, RankingPosition>()
    const rows = Array.from(list.querySelectorAll<HTMLLIElement>('[data-participant]'))
    for (const [index, row] of rows.entries()) {
      const id = row.dataset.participant!
      const position = { index, left: row.offsetLeft, top: row.offsetTop, score: Number(row.dataset.score) }
      next.set(id, position)
      const before = previous.current.positions.get(id)
      if (!before || typeof row.animate !== 'function' || finished) continue
      if (resized) row.getAnimations().forEach(animation => animation.cancel())

      const dx = before.left - position.left
      const dy = before.top - position.top
      if (!resized && before.index !== index && (dx || dy) && !reducedMotion) {
        row.getAnimations().forEach(animation => animation.cancel())
        row.animate([{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'none' }], {
          duration: 450, easing: 'cubic-bezier(.2,.75,.25,1)',
        })
      }

      const change = row.querySelector<HTMLElement>('.race-score-change')
      if (change && position.score > before.score) {
        change.textContent = '+' + number.format(position.score - before.score)
        change.getAnimations().forEach(animation => animation.cancel())
        change.animate([{ opacity: 1 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: 1350 })
      }
    }
    previous.current = { width, positions: next }
  }, [participants, page, finished])

  return <section className="race-board" aria-labelledby="race-board-title">
    <div className="race-section-heading">
      <h2 id="race-board-title"><RaceProjectorGlyph name="trophy" />{finished ? 'Peringkat akhir' : 'Papan peringkat'}</h2>
      {pageCount > 1 && <nav className="race-board-pages" aria-label="Halaman papan peringkat" onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          movePage(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}>
        <button type="button" className="ui-button race-page-prev" aria-label="Peringkat sebelumnya" aria-keyshortcuts="ArrowLeft"
          disabled={page === 0} onClick={() => movePage(-1)}><Icon name="chevronLeft" /></button>
        <span className="race-page-range" role="status">{pageStart + 1}–{pageEnd} dari {number.format(participants.length)}</span>
        <button type="button" className="ui-button race-page-next" aria-label="Peringkat berikutnya" aria-keyshortcuts="ArrowRight"
          disabled={page === pageCount - 1} onClick={() => movePage(1)}><Icon name="chevronRight" /></button>
      </nav>}
    </div>
    <ol ref={board} className="race-board-grid" aria-label={finished ? 'Daftar peringkat akhir' : 'Daftar peringkat sementara'}
      start={pageStart + 1} style={{ '--race-rows': ranksPerColumn } as CSSProperties}>
      {participants.slice(pageStart, pageEnd).map((player, index) => <li
        data-column={index < ranksPerColumn ? 'left' : 'right'}
        key={player.id}
        data-participant={player.id}
        data-score={player.score}
        data-rank={player.rank}
      >
        <strong className="race-rank" aria-label={'Peringkat ' + player.rank}>
          <RaceProjectorGlyph name={medals[(player.rank ?? 0) - 1] ?? 'rank-shield'} />
          <span>{player.rank}</span>
        </strong>
        <span className="race-player-avatar" aria-hidden="true"><RaceProjectorGlyph name="players" /></span>
        <div className="race-player-name">
          <strong title={player.name}>{player.name}</strong>
          <small>{player.completed ?? 0}/{questionCount} soal{player.finished ? ' · Selesai' : ''}</small>
        </div>
        <div className="race-player-score">
          <strong>{number.format(player.score)}</strong><small>poin</small>
          {!finished && <span className="race-score-change" aria-hidden="true" />}
        </div>
      </li>)}
    </ol>
  </section>
}

export function RacePodium({ participants }: { participants: LiveParticipant[] }) {
  const places = medals.map((medal, index) => {
    const rank = index + 1
    return { medal, rank, players: participants.filter(player => player.rank === rank) }
  }).filter(({ players }) => players.length > 0)
  return <section className="race-podium" aria-labelledby="race-podium-title">
    <h1 id="race-podium-title" className="race-arena-heading"><RaceProjectorGlyph name="finish-flag" /><span>Podium Arcade Race</span></h1>
    {places.length > 0 ? <div className="race-podium-grid">{places.map(({ medal, rank, players }) => <div className="race-podium-place" data-rank={rank} key={rank}>
      <span className="race-podium-medal" role="img" aria-label={'Peringkat ' + rank}>
        <RaceProjectorGlyph name={medal} /><strong aria-hidden="true">{rank}</strong>
      </span>
      <ul className="race-podium-names" tabIndex={players.length > 1 ? 0 : undefined} aria-label={'Peserta peringkat ' + rank}>
        {players.map(player => <li key={player.id}>{player.name}</li>)}
      </ul>
      <span className="race-podium-score"><strong>{number.format(players[0].score)}</strong><small>poin</small></span>
    </div>)}</div> : <p>Belum ada peserta di podium.</p>}
  </section>
}
