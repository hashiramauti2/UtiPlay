import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { TournamentRanking } from '../../services/tournament-api'
import { Icon } from '../../ui/Icon'
import './tournament-podium.css'

type Props = {
  ranking: TournamentRanking[]
  resultState: 'provisional' | 'final'
  expired: boolean
  onSummary: () => void
}

const MEDALS = ['Emas', 'Perak', 'Perunggu']

function Medal({ rank }: { rank: number }) {
  return <span className="tp-medal" aria-hidden="true"><svg viewBox="0 0 80 72"><path d="M21 64C2 47 6 25 16 15M16 15l-1 15m1-15l10 9M12 35l11 6M15 49l12 2M59 64c19-17 15-39 5-49m0 0l1 15m-1-15l-10 9m14 11l-11 6m8 8l-12 2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><path d="m40 3 23 12v28L40 59 17 43V15Z" fill="currentColor" opacity=".12"/><path d="m40 6 20 11v25L40 56 20 42V17Z" fill="none" stroke="currentColor" strokeWidth="1.5"/></svg><b>{rank}</b></span>
}

/** The accessible result text stays in the DOM; WebGL only paints the stage. */
export function TournamentPodium({ ranking, resultState, expired, onSummary }: Props) {
  const [replay, setReplay] = useState(0)
  return <section className="tp-awards" aria-label="Podium juara Tournament">
    <div className="tp-ambience" aria-hidden="true"><i /><i /><i /><div className="tp-orbit" /></div>
    <header className="tp-heading">
      <span className="tp-eyebrow"><span /> GRAND FINALE <span /></span>
      <h1>{expired ? 'Sesi telah berakhir' : 'Panggung para juara'}</h1>
      <p>{ranking.length ? 'Setiap jawaban, sebuah perjuangan. Inilah bintang hari ini.' : 'Terima kasih sudah bermain bersama UtiPlay.'}</p>
      <span className={'tp-result-state' + (resultState === 'final' ? ' is-final' : '')}><span />{resultState === 'final' ? 'Hasil final · Disahkan guru' : 'Hasil sementara · Belum disahkan guru'}</span>
    </header>
    {ranking.length ? <PodiumStage key={replay + ':' + ranking.slice(0, 3).map(p => p.id + ':' + p.rank).join(',')} ranking={ranking} /> : <div className="tp-empty"><Icon name="trophy" /><h2>Belum ada peserta dalam peringkat</h2><p>Hasil akan tampil saat peserta tercatat di sesi.</p></div>}
    <footer className="tp-actions">
      {!!ranking.length && <button type="button" className="tp-replay" onClick={() => setReplay(value => value + 1)}><Icon name="refresh" />Putar ulang</button>}
      <button type="button" className="tp-summary" onClick={onSummary}>Ringkasan sesi<Icon name="arrowRight" /></button>
    </footer>
  </section>
}

function PodiumStage({ ranking }: { ranking: TournamentRanking[] }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const labelsRef = useRef<(HTMLLIElement | null)[]>([])
  const [engine, setEngine] = useState<'loading' | 'webgl' | 'fallback'>('loading')
  const [skipped, setSkipped] = useState(false)
  const [complete, setComplete] = useState(false)
  const skipRef = useRef(false)
  // Polling can replace ranking arrays. Only a changed podium remounts the scene.
  const winnersKey = JSON.stringify(ranking.slice(0, 3).map(p => [p.id, p.rank]))
  const winners = ranking.slice(0, 3)

  useEffect(() => {
    let disposed = false
    let destroy: (() => void) | undefined
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    void import('./podium-scene').then(({ createPodiumScene }) => {
      if (disposed || !hostRef.current) return
      destroy = createPodiumScene({ host: hostRef.current, labels: labelsRef.current, winners: JSON.parse(winnersKey) as [string, number][], reducedMotion: reduced, skip: () => skipRef.current, onReady: () => { if (!disposed) setEngine('webgl') }, onFailure: () => { if (!disposed) setEngine('fallback') } })
    }).catch(() => { if (!disposed) setEngine('fallback') })
    return () => { disposed = true; destroy?.() }
  }, [winnersKey])

  useEffect(() => {
    if (engine === 'loading') return
    const timer = window.setTimeout(() => setComplete(true), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : winners.length === 1 ? 1800 : winners.length === 2 ? 3500 : 5600)
    return () => clearTimeout(timer)
  }, [engine, winners.length])

  return <div className={'tp-stage tp-engine-' + engine + (skipped ? ' is-skipped' : '') + (complete || skipped ? ' is-complete' : '')} data-winners={winners.length}>
    <div className="tp-webgl" ref={hostRef} aria-hidden="true" />
    <div className="tp-stage-floor" aria-hidden="true" />
    <div className="tp-sparkles" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--i': i, left: `${(i * 37) % 100}%`, top: `${(i * 23) % 92}%` } as CSSProperties} />)}</div>
    <ol className="tp-winners" aria-label="Tiga pemain teratas">
      {winners.map((person, slot) => <li key={person.id} data-rank={person.rank} ref={node => { labelsRef.current[slot] = node }} className={'tp-winner tp-place-' + slot} style={{ '--reveal-delay': `${winners.length === 1 ? .25 : winners.length === 2 ? slot === 0 ? 1.9 : .25 : slot === 0 ? 3.6 : slot === 1 ? 1.9 : .25}s` } as CSSProperties} aria-label={`Peringkat ${person.rank}, ${person.name}, ${person.class_name}, ${person.score} poin`}>
        <div className="tp-fallback-robot" aria-hidden="true"><span className="tp-robot-head"><i /><i /></span><span className="tp-robot-body" /></div>
        <div className="tp-winner-label"><span className="tp-medal-label">{MEDALS[Math.min(Math.max(person.rank - 1, 0), 2)]} · Peringkat {person.rank}</span><Medal rank={person.rank} /><strong className="tp-name" title={person.name}>{person.name}</strong><span className="tp-class">{person.class_name}</span><span className="tp-score">{person.score.toLocaleString('id-ID')}<small>poin</small></span>{person.tie_score > 0 && <small className="tp-tie">+{person.tie_score.toLocaleString('id-ID')} pemecah seri</small>}</div>
      </li>)}
    </ol>
    {!complete && !skipped && <button type="button" className="tp-skip" onClick={() => { skipRef.current = true; setSkipped(true) }}>Tampilkan semua <span aria-hidden="true">↠</span></button>}
    <p className="tp-stage-caption">{ranking.length > 3 ? `${ranking.length} pemain. Satu panggung. Usaha yang luar biasa.` : 'Rayakan usaha. Apresiasi setiap pemain.'}</p>
    {ranking.slice(0, 3).some((p, i, list) => list.some((other, j) => i !== j && p.rank === other.rank)) && <p className="tp-tie-note">Peringkat sama mengikuti hasil seri dari sesi.</p>}
  </div>
}
