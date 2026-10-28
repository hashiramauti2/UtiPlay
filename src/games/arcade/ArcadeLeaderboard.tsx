import type { ArcadeLeaderboard as Ranking } from '../../services/arcade-api'
import type { useArcadeRanking } from './use-arcade-ranking'
import { Icon } from '../../ui/Icon'
import { ACCURACY_RULESET, formatActiveTime } from './ranking-time'
import './arcade-results.css'

type RankingState = ReturnType<typeof useArcadeRanking>

export function ArcadeRecordBadge({ state: { ranking, error }, onClick }: { state: RankingState; onClick: () => void }) {
  const champion = ranking?.entries[0]
  const tied = ranking?.entries.filter((entry) => entry.rank === 1).length ?? 0
  return <button type="button" className="am-record-badge" onClick={onClick} aria-label="Lihat rekor tertinggi dan leaderboard" aria-haspopup="dialog">
    <span className="am-record-icon"><Icon name="crown" /></span>
    <span className="am-record-player"><small>{tied > 1 ? 'JUARA BERSAMA' : 'REKOR TERTINGGI'}</small><strong>{champion ? champion.name : error ? 'Coba muat peringkat' : ranking ? 'Jadilah yang pertama!' : 'Memuat rekor…'}</strong></span>
    {champion && <span className="am-record-points"><strong>{champion.score.toLocaleString('id-ID')}</strong><small>POIN{tied > 1 ? ` · +${tied - 1} juara` : ''}</small>{champion.active_ms != null && <small>{formatActiveTime(champion.active_ms)}</small>}</span>}
    <Icon name="chevronRight" />
  </button>
}

export function ArcadeLeaderboard({ state: { ranking, error, refresh }, title }: { state: RankingState; title: string }) {
  return <section className="am-leaderboard" aria-label={'Leaderboard ' + title}>
    <p className="am-ranking-title">{title}{ranking && ` · versi ${ranking.version}`}</p>
    {error ? <p role="alert">{error}</p> : !ranking ? <p role="status">Memuat peringkat…</p> : <>
      {!ranking.entries.length ? <div className="am-ranking-empty"><Icon name="trophy" /><p>Belum ada rekor. Jadilah pemain pertama yang menuntaskan paket ini!</p></div> : <>
        <Podium entries={ranking.entries} />
        <ol className="am-ranking" aria-label="Peringkat pemain">{ranking.entries.map((entry, index) => <li key={index} className={(entry.rank === 1 ? 'is-champion ' : '') + (entry.is_me ? 'is-me' : '')}><strong className="am-rank-number">#{entry.rank}</strong><span>{entry.name}{entry.is_me && <small>Kamu</small>}{entry.active_ms != null && <TimeBadge ms={entry.active_ms} />}</span><strong>{entry.score.toLocaleString('id-ID')}<small>POIN</small></strong></li>)}</ol>
      </>}
      {ranking.me && <div className="am-personal-record"><strong>Rekormu: {ranking.me.score.toLocaleString('id-ID')} poin · #{ranking.me.rank}</strong>{ranking.me.active_ms != null && <TimeBadge ms={ranking.me.active_ms} />}<span>{ranking.me.rank === 1 ? 'Rekormu berada di peringkat teratas!' : ranking.ruleset === ACCURACY_RULESET ? 'Kejar ketepatan lebih tinggi, atau waktu lebih cepat dengan skor yang sama.' : ranking.me.gap !== null ? (ranking.me.gap + 1).toLocaleString('id-ID') + ' poin lagi untuk melewati peringkat di atas.' : ''}</span></div>}
      <p className="am-rule-note">Rekor terbaik tiap pemain pada versi ini. {ranking.ruleset === ACCURACY_RULESET ? 'Ketepatan lebih tinggi didahulukan. Skor sama diurutkan dari waktu aktif tercepat hingga milidetik. Persiapan dan pembahasan tidak dihitung; tab tersembunyi atau koneksi putus tetap dihitung. Jika skor dan waktu identik, rekor yang tercatat lebih dulu unggul.' : 'Skor sama, peringkat sama.'} Hingga 50 pemain teratas.</p>
    </>}
    <button type="button" className="ui-button" onClick={refresh}><Icon name="refresh" />Segarkan peringkat</button>
  </section>
}

function Podium({ entries }: { entries: Ranking['entries'] }) {
  return <ol className="am-podium" aria-label="Podium tiga pemain teratas">{[0, 1, 2].map((index) => {
    const entry = entries[index]
    return <li key={index} data-place={index + 1} className={entry ? entry.is_me ? 'is-me' : '' : 'is-empty'}>
      <span className="am-podium-medal" aria-hidden="true"><Icon name={index === 0 ? 'crown' : 'trophy'} /></span>
      {entry ? <><strong className="am-podium-name">{entry.name}</strong>{entry.is_me && <span className="am-podium-you">Kamu</span>}<strong className="am-podium-score">{entry.score.toLocaleString('id-ID')}<small>poin</small></strong>{entry.active_ms != null && <TimeBadge ms={entry.active_ms} />}<strong className="am-podium-rank">#{entry.rank}</strong></> : <><span className="am-podium-name">Rebut posisi ini</span><span className="am-podium-score">Belum ada pemain</span><span className="am-podium-rank">—</span></>}
    </li>
  })}</ol>
}

function TimeBadge({ ms }: { ms: number }) {
  const label = formatActiveTime(ms)
  const [seconds, milliseconds] = label.replace(' detik', '').split(',')
  return <span className="am-time-badge" aria-label={'Waktu aktif ' + label}><Icon name="clock" /><span><span className="am-time-value">{seconds}<span className="am-time-fraction">,{milliseconds}</span> <span className="am-time-unit">detik</span></span><small>waktu aktif</small></span></span>
}
