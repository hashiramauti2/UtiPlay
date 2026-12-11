import type { ArcadeLeaderboard as Ranking } from '../../services/arcade-api'
import type { useArcadeRanking } from './use-arcade-ranking'
import { Icon } from '../../ui/Icon'
import { ACCURACY_RULESET, formatActiveTime } from './ranking-time'
import './arcade-results.css'

type RankingState = ReturnType<typeof useArcadeRanking>
type RankedTime = Pick<Ranking['entries'][number], 'rank' | 'score' | 'active_ms'>

function needsMilliseconds(record: RankedTime, ranking: Ranking): boolean {
  if (record.active_ms == null) return false
  const entries = Array.isArray(ranking.entries) ? ranking.entries : []
  const seconds = Math.floor(record.active_ms / 1000)
  const sharesSecond = (other: RankedTime) => other.rank !== record.rank && other.score === record.score
    && other.active_ms != null && Math.floor(other.active_ms / 1000) === seconds
  return entries.some(sharesSecond) || (ranking.me !== null && sharesSecond(ranking.me))
}

function PlayerClass({ name }: { name?: string | null }) {
  const label = name?.trim()
  if (!label) return null
  return <span className="am-player-class">{/^kelas\b/i.test(label) ? label : 'Kelas ' + label}</span>
}

export function ArcadeRecordBadge({ state: { ranking, error }, onClick }: { state: RankingState; onClick: () => void }) {
  const entries = Array.isArray(ranking?.entries) ? ranking.entries : []
  const champion = entries[0]
  const tied = entries.filter((entry) => entry.rank === 1).length
  return <button type="button" className="am-record-badge" onClick={onClick} aria-label="Lihat rekor tertinggi dan leaderboard" aria-haspopup="dialog">
    <span className="am-record-icon"><Icon name="crown" /></span>
    <span className="am-record-player">
      <small>{tied > 1 ? 'JUARA BERSAMA' : 'REKOR TERTINGGI'}</small>
      <strong>{champion ? champion.name : error ? 'Coba muat peringkat' : ranking ? 'Jadilah yang pertama!' : 'Memuat rekor…'}</strong>
      <PlayerClass name={champion?.class_name} />
    </span>
    {champion && ranking && <span className="am-record-points"><strong>{champion.score.toLocaleString('id-ID')}</strong><small>POIN{tied > 1 ? ` · +${tied - 1} juara` : ''}</small>{champion.active_ms != null && <small title={'Waktu aktif ' + formatActiveTime(champion.active_ms, true) + ' (menit:detik,milidetik)'}>{formatActiveTime(champion.active_ms, needsMilliseconds(champion, ranking))}</small>}</span>}
    <Icon name="chevronRight" />
  </button>
}

export function ArcadeLeaderboard({ state: { ranking, error, refresh }, title }: { state: RankingState; title: string }) {
  const entries = Array.isArray(ranking?.entries) ? ranking.entries : []
  return <section className="am-leaderboard" aria-label={'Leaderboard ' + title}>
    <p className="am-ranking-title">{title}{ranking && ranking.ruleset !== ACCURACY_RULESET && ` · versi ${ranking.version}`}</p>
    {error ? <p role="alert">{error}</p> : !ranking ? <p role="status">Memuat peringkat…</p> : <>
      {!entries.length ? <div className="am-ranking-empty"><Icon name="trophy" /><p>Belum ada rekor. Jadilah pemain pertama yang menuntaskan paket ini!</p></div> : <>
        <Podium ranking={ranking} />
        <ol className="am-ranking" aria-label="Peringkat pemain">{entries.map((entry, index) =>
          <li key={index} className={(entry.rank === 1 ? 'is-champion ' : '') + (entry.is_me ? 'is-me' : '')}>
            <strong className="am-rank-number">#{entry.rank}</strong>
            <span>{entry.name}<PlayerClass name={entry.class_name} />{entry.is_me && <small>Kamu</small>}<TimeBadge record={entry} ranking={ranking} /></span>
            <strong>{entry.score.toLocaleString('id-ID')}<small>POIN</small></strong>
          </li>)}</ol>
      </>}
      {ranking.me && <div className="am-personal-record"><strong>Rekormu: {ranking.me.score.toLocaleString('id-ID')} poin · #{ranking.me.rank}</strong><TimeBadge record={ranking.me} ranking={ranking} /><span>{ranking.me.rank === 1 ? 'Rekormu berada di peringkat teratas!' : ranking.ruleset === ACCURACY_RULESET ? 'Kejar ketepatan lebih tinggi, atau waktu lebih cepat dengan skor yang sama.' : ranking.me.gap !== null ? (ranking.me.gap + 1).toLocaleString('id-ID') + ' poin lagi untuk melewati peringkat di atas.' : ''}</span></div>}
      <p className="am-rule-note">Satu rekor terbaik per pemain. {ranking.ruleset === ACCURACY_RULESET ? 'Poin tertinggi menang. Jika poin sama, waktu aktif tercepat unggul. Milidetik ditampilkan jika poin dan detik yang terlihat sama. Jika waktunya juga persis sama, rekor yang tercatat lebih dulu unggul. Waktu aktif mengecualikan persiapan dan pembahasan, tetapi tetap berjalan saat tab tersembunyi atau koneksi putus.' : 'Skor sama, peringkat sama.'} Hingga 50 pemain teratas.</p>
    </>}
    <button type="button" className="ui-button" onClick={refresh}><Icon name="refresh" />Segarkan peringkat</button>
  </section>
}

function Podium({ ranking }: { ranking: Ranking }) {
  return <ol className="am-podium" aria-label="Podium tiga pemain teratas">{[0, 1, 2].map((index) => {
    const entry = ranking.entries[index]
    return <li key={index} data-place={index + 1} className={entry ? entry.is_me ? 'is-me' : '' : 'is-empty'}>
      <span className="am-podium-medal" aria-hidden="true"><Icon name={index === 0 ? 'crown' : 'trophy'} /></span>
      {entry ? <>
        <strong className="am-podium-name">{entry.name}</strong>
        <PlayerClass name={entry.class_name} />
        {entry.is_me && <span className="am-podium-you">Kamu</span>}
        <strong className="am-podium-score">{entry.score.toLocaleString('id-ID')}<small>poin</small></strong>
        <TimeBadge record={entry} ranking={ranking} />
        <strong className="am-podium-rank">#{entry.rank}</strong>
      </> : <><span className="am-podium-name">Rebut posisi ini</span><span className="am-podium-score">Belum ada pemain</span><span className="am-podium-rank">—</span></>}
    </li>
  })}</ol>
}

function TimeBadge({ record, ranking }: { record: RankedTime; ranking: Ranking }) {
  if (record.active_ms == null) return null
  const time = formatActiveTime(record.active_ms, needsMilliseconds(record, ranking))
  const description = 'Waktu aktif ' + formatActiveTime(record.active_ms, true) + ' (menit:detik,milidetik)'
  return <span className="am-time-badge" title={description} aria-label={description} tabIndex={0}>
    <Icon name="clock" /><span className="am-time-value">{time}</span>
  </span>
}
