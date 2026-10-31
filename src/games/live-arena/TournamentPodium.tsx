import { useEffect, useState, type CSSProperties } from 'react'
import type { TournamentRanking } from '../../services/tournament-api'
import { Icon } from '../../ui/Icon'
import { PlayerAvatar } from './TournamentCharacter'
import './tournament-podium.css'

type Props = {
  ranking: TournamentRanking[]
  resultState: 'provisional' | 'final'
  expired: boolean
  onSummary: () => void
}

export function TournamentPodium({ ranking, resultState, expired, onSummary }: Props) {
  const [replay, setReplay] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hidden, setHidden] = useState(() => document.hidden)
  useEffect(() => {
    const visibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  const winnersKey = ranking.slice(0, 3).map(person => person.id + ':' + person.rank).join(',')
  return <section className={'tp-awards' + (paused || hidden ? ' is-motion-paused' : '')} aria-label="Podium juara Tournament">
    <header className="tp-heading">
      <span className="tp-eyebrow">Satu permainan, banyak bintang</span>
      <h1>{expired ? 'Petualangan hari ini selesai!' : <>Wih, ini dia <em>juaranya!</em></>}</h1>
      <p>{ranking.length ? 'Tepuk tangan buat para bintang hari ini.' : 'Terima kasih sudah bermain bersama UtiPlay.'}</p>
      <span className={'tp-result-state' + (resultState === 'final' ? ' is-final' : '')}><span />{resultState === 'final' ? 'Hasil final · Disahkan guru' : 'Hasil sementara · Belum disahkan guru'}</span>
    </header>
    {ranking.length ? <PodiumStage key={replay + ':' + winnersKey} ranking={ranking} /> : <div className="tp-empty"><Icon name="trophy" /><h2>Belum ada peserta dalam peringkat</h2><p>Hasil akan tampil saat peserta tercatat di sesi.</p></div>}
    <footer className="tp-actions">
      {!!ranking.length && <><button type="button" className="tp-replay" onClick={() => setReplay(value => value + 1)}><Icon name="refresh" />Putar perayaan</button><button type="button" className="tp-motion" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Lanjutkan gerakan' : 'Jeda gerakan'}</button></>}
      <button type="button" className="tp-summary" onClick={onSummary}>Ringkasan sesi<Icon name="arrowRight" /></button>
    </footer>
  </section>
}

function PodiumStage({ ranking }: { ranking: TournamentRanking[] }) {
  const winners = ranking.slice(0, 3)
  const [revealOrder] = useState(() => winners.slice().reverse().map(person => ({ name: person.name, rank: person.rank })))
  const [revealed, setRevealed] = useState(0)
  const [skipped, setSkipped] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [announcement, setAnnouncement] = useState('Siapa bintang hari ini?')
  const complete = skipped || revealed >= winners.length

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotion = () => { if (media.matches) setSkipped(true) }
    media.addEventListener('change', onMotion)
    if (media.matches) return () => media.removeEventListener('change', onMotion)
    const timers = revealOrder.map((person, index) => window.setTimeout(() => {
      setRevealed(index + 1)
      setAnnouncement(`${person.name}, peringkat ${person.rank}!`)
    }, 250 + index * 1000))
    return () => { timers.forEach(clearTimeout); media.removeEventListener('change', onMotion) }
  }, [revealOrder])

  const tied = winners.some((person, index) => winners.some((other, otherIndex) => index !== otherIndex && person.rank === other.rank))
  return <div className={'tp-stage' + (complete ? ' is-complete' : '') + (skipped ? ' is-skipped' : '')} data-winners={winners.length}>
    <div className="tp-confetti" aria-hidden="true">{Array.from({ length: 22 }, (_, index) => <i key={index} style={{ '--i': index, '--drift': `${index % 2 ? 36 : -36}px`, left: `${index % 2 ? 87 + index * 7 % 9 : 2 + index * 7 % 9}%`, top: `${index * 19 % 60}%` } as CSSProperties} />)}</div>
    <div className="tp-host-mascot" aria-hidden="true"><img src="/assets/landing/arcade-loading-mascot.webp" alt="" width={160} height={160} /><span>Kalian keren!</span></div>
    <ol className="tp-winners" aria-label="Tiga pemain teratas">
      {winners.map((person, slot) => <li key={person.id} data-rank={person.rank} className={'tp-winner tp-place-' + slot + (skipped || slot >= winners.length - revealed ? ' is-revealed' : '')} aria-label={`Peringkat ${person.rank}, ${person.name}, ${person.class_name}, ${person.score} poin`}>
        <PlayerAvatar id={person.id} characterId={person.character_id} className="tp-character" animated crowned={person.rank === 1} />
        <div className="tp-identity"><strong className="tp-name" title={person.name}>{person.name}</strong><span className="tp-class">{person.class_name}</span></div>
        <div className="tp-block"><span className="tp-rank-label">Peringkat</span><strong className="tp-rank">{person.rank}</strong><span className="tp-score">{person.score.toLocaleString('id-ID')}<small>poin</small></span>{person.tie_score > 0 && <small className="tp-tie">+{person.tie_score.toLocaleString('id-ID')} pemecah seri</small>}</div>
      </li>)}
    </ol>
    <div className="tp-stage-notes">
      {!complete && <button type="button" className="tp-skip" onClick={() => { setSkipped(true); setAnnouncement('Tepuk tangan buat semua pemain!') }}>Tampilkan semua <span aria-hidden="true">↠</span></button>}
      <p className="tp-stage-caption">{ranking.length > 1 ? `${ranking.length} pemain hebat. Terima kasih sudah ikut seru-seruan!` : 'Makasih sudah bermain. Sampai di petualangan berikutnya!'}</p>
      {tied && <p className="tp-tie-note">Peringkat sama mengikuti hasil seri dari sesi.</p>}
      <span className="tp-announcement" role="status">{skipped ? 'Tepuk tangan buat para juara!' : announcement}</span>
    </div>
  </div>
}
