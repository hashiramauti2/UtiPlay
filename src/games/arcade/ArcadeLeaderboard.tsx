import { useEffect, useState, type ReactNode, type Ref } from 'react'
import { arcadeApi, type ArcadeLeaderboard as Ranking } from '../../services/arcade-api'
import { Icon } from '../../ui/Icon'
import './arcade-results.css'

type ResultSummary = { score: number; newTopScore: boolean; headingRef: Ref<HTMLHeadingElement>; actions: ReactNode }

export function ArcadeLeaderboard({ packId, title, version, result }: { packId: string; title: string; version?: number; result?: ResultSummary }) {
  const [ranking, setRanking] = useState<Ranking | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void arcadeApi.leaderboard(packId, version).then((data) => { if (active) { setRanking(data); setError('') } }).catch(() => { if (active) setError('Peringkat belum dapat dimuat. Coba lagi.') })
    return () => { active = false }
  }, [packId, version, attempt])
  const refresh = <button type="button" className="ui-button" onClick={() => setAttempt((v) => v + 1)}><Icon name="refresh" />Segarkan peringkat</button>
  const list = ranking && <ol className="am-ranking" aria-label="Peringkat pemain">{ranking.entries.map((entry, index) => <li key={index} className={(entry.rank === 1 ? 'is-champion ' : '') + (entry.is_me ? 'is-me' : '')}><strong className="am-rank-number">#{entry.rank}</strong><span>{entry.name}{entry.is_me && <small>Kamu</small>}</span><strong>{entry.score.toLocaleString('id-ID')}<small>POIN</small></strong></li>)}</ol>
  return <section className={`am-card am-leaderboard${result ? ' am-result-leaderboard' : ''}`} aria-label={'Leaderboard ' + title}>
    {result ? <>
      <div className="am-result-header"><span className="ws-eyebrow">Hasil tersimpan</span><h1 ref={result.headingRef} tabIndex={-1}>Rekormu sudah tercatat!</h1><p>{title} · versi {version}</p>{result.newTopScore && <p className="am-new-record"><Icon name="crown" />Rekor tertinggi baru saat finis!</p>}</div>
      <div className="am-result-metrics">
        <div><strong>{result.score.toLocaleString('id-ID')}</strong><span>POIN PUTARAN</span></div>
        <div><strong>{ranking?.me ? '#' + ranking.me.rank : error || ranking ? '—' : '…'}</strong><span>PERINGKAT TERBAIKMU</span>{ranking?.me && <small>Rekor {ranking.me.score.toLocaleString('id-ID')} poin</small>}</div>
      </div>
    </> : <div className="am-section-heading"><div><span className="ws-eyebrow">Kejar rekor berikutnya</span><h2>Leaderboard</h2><p>{title}{ranking && ' · versi ' + ranking.version}</p></div>{refresh}</div>}
    {error ? <p role="alert">{error}</p> : !ranking ? <p role="status">Memuat peringkat…</p> : <>
      {ranking.me && <div className={result ? 'am-rival-gap' : 'am-personal-record'}>{!result && <strong>Rekormu: {ranking.me.score.toLocaleString('id-ID')} poin · #{ranking.me.rank}</strong>}<span>{ranking.me.gap === null ? 'Rekormu berada di peringkat teratas!' : (ranking.me.gap + 1).toLocaleString('id-ID') + ' poin lagi untuk melewati peringkat di atas.'}</span></div>}
      {!ranking.entries.length ? <p className="am-empty">Belum ada rekor. Jadilah pemain pertama yang menuntaskan paket ini!</p> : result ? <>
        <h2 className="am-podium-heading">Podium tantangan</h2><Podium entries={ranking.entries} />
        <details className="am-ranking-details"><summary>Lihat semua peringkat <Icon name="chevronDown" /></summary>{list}</details>
      </> : list}
      <p className="am-rule-note">Rekor terbaik setiap pemain pada versi ini. Skor sama mendapat peringkat sama. Menampilkan hingga 50 pemain teratas.</p>
    </>}
    {result && <div className="am-result-actions">{result.actions}{refresh}</div>}
  </section>
}

function Podium({ entries }: { entries: Ranking['entries'] }) {
  return <ol className="am-podium" aria-label="Podium tiga pemain teratas">{[0, 1, 2].map((index) => {
    const entry = entries[index]
    return <li key={index} data-place={index + 1} className={entry ? entry.is_me ? 'is-me' : '' : 'is-empty'}>
      <span className="am-podium-medal" aria-hidden="true"><Icon name={index === 0 ? 'crown' : 'trophy'} /></span>
      {entry ? <><strong className="am-podium-name">{entry.name}</strong>{entry.is_me && <span className="am-podium-you">Kamu</span>}<span className="am-podium-score">{entry.score.toLocaleString('id-ID')}<small>poin</small></span><strong className="am-podium-rank">#{entry.rank}</strong></> : <><span className="am-podium-name">Podium terbuka</span><span className="am-podium-score">Belum ada pemain</span><span className="am-podium-rank">—</span></>}
    </li>
  })}</ol>
}
