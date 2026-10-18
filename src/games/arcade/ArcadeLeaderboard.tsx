import { useEffect, useState } from 'react'
import { arcadeApi, type ArcadeLeaderboard as Ranking } from '../../services/arcade-api'

export function ArcadeLeaderboard({ packId, title, version }: { packId: string; title: string; version?: number }) {
  const [ranking, setRanking] = useState<Ranking | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void arcadeApi.leaderboard(packId, version).then((data) => { if (active) { setRanking(data); setError('') } }).catch(() => { if (active) setError('Peringkat belum dapat dimuat. Coba lagi.') })
    return () => { active = false }
  }, [packId, version, attempt])
  return <section className="am-card am-leaderboard" aria-label={'Leaderboard ' + title}>
    <div className="am-section-heading"><div><span className="ws-eyebrow">Kejar rekor berikutnya</span><h2>Leaderboard</h2><p>{title}{ranking && ' · versi ' + ranking.version}</p></div><button type="button" className="ui-button" onClick={() => setAttempt((v) => v + 1)}>Segarkan peringkat</button></div>
    {error ? <p role="alert">{error}</p> : !ranking ? <p role="status">Memuat peringkat…</p> : <>
      {ranking.me && <div className="am-personal-record"><strong>Rekormu: {ranking.me.score.toLocaleString('id-ID')} poin · #{ranking.me.rank}</strong><span>{ranking.me.gap === null ? 'Kamu berada di peringkat teratas!' : ranking.me.gap.toLocaleString('id-ID') + ' poin lagi untuk menyamai peringkat di atas.'}</span></div>}
      {!ranking.entries.length ? <p className="am-empty">Belum ada rekor. Jadilah pemain pertama yang menuntaskan paket ini!</p> : <ol className="am-ranking" aria-label="Peringkat pemain">{ranking.entries.map((entry, index) => <li key={index} className={(entry.rank === 1 ? 'is-champion ' : '') + (entry.is_me ? 'is-me' : '')}><strong className="am-rank-number">#{entry.rank}</strong><span>{entry.name}{entry.is_me && <small>Kamu</small>}</span><strong>{entry.score.toLocaleString('id-ID')}<small>POIN</small></strong></li>)}</ol>}
      <p className="am-rule-note">Rekor terbaik setiap pemain pada versi ini. Skor sama mendapat peringkat sama. Menampilkan hingga 50 pemain teratas.</p>
    </>}
  </section>
}
