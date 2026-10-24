import type { LiveSnapshot } from '../../services/live-api'
import { Icon } from '../../ui/Icon'
import { LiveResultBanner, LiveRulebook } from './LiveVisuals'

export function ClassroomRules({ mode }: { mode: LiveSnapshot['mode'] }) {
  if (mode === 'battle-royale') return <LiveRulebook><p className="live-rules">Tiga nyawa. Salah atau tidak menjawab mengurangi satu nyawa saat pembahasan dibuka. Peserta gugur dapat menjawab sebagai latihan, tanpa menambah skor kompetitif. Satu survivor menang; saat soal habis, nyawa lalu skor menentukan pemenang. Nilai sama menjadi pemenang bersama. Jika semuanya gugur bersamaan, skor kompetitif menentukan hasil. Tanpa power-up; jeda guru berlaku untuk semua.</p></LiveRulebook>
  if (mode === 'boss-raid') return <LiveRulebook><p className="live-rules">Kerja sama kelas: satu jawaban benar menyumbang satu damage saat pembahasan dibuka. Target boss = pembulatan ke atas 60% dari jumlah peserta × jumlah soal, minimal satu; dibekukan saat mulai. Semua peserta mendapat waktu pada ronde yang sama. Kelas menang ketika target tercapai, atau boss bertahan saat soal habis/guru mengakhiri sesi. Tidak ada ranking versus atau power-up. Jeda guru berlaku untuk semua.</p></LiveRulebook>
  return null
}

export function ClassroomStatus({ snapshot }: { snapshot: LiveSnapshot }) {
  if (snapshot.mode === 'boss-raid' && snapshot.class_state?.target) {
    const { target, damage } = snapshot.class_state
    const hp = Math.max(0, target - damage)
    return <div className="live-boss" role="status" aria-label="Status boss"><Icon name="shield" /><strong>HP boss: {hp}/{target}</strong><progress aria-label="HP boss" max={target} value={hp} /><span>Kelas: {damage} damage</span></div>
  }
  if (snapshot.mode === 'battle-royale') {
    const me = snapshot.participants.find(player => player.is_me)
    const alive = snapshot.participants.filter(player => !player.eliminated).length
    return <div className="live-lives" role="status">{me && <span className="live-life-pips" aria-hidden="true">{[1, 2, 3].map(life => <Icon key={life} name="bolt" className={life <= (me.lives ?? 0) ? 'is-alive' : ''} />)}</span>}{me ? me.eliminated ? `Mode latihan · 0 nyawa · ${snapshot.practice_score ?? 0} poin latihan` : `Nyawamu: ${me.lives}/3` : `Bertahan: ${alive}/${snapshot.participants.length}`}</div>
  }
  return null
}

export function ClassroomOutcome({ snapshot }: { snapshot: LiveSnapshot }) {
  if (snapshot.mode === 'boss-raid') return <LiveResultBanner team title={snapshot.outcome?.team_won ? 'Kelas menang!' : 'Boss bertahan'} description={snapshot.outcome?.team_won ? 'Jawaban benar bersama mencapai target boss.' : 'Target belum tercapai saat sesi berakhir. Coba bersama lagi.'}><ClassroomStatus snapshot={snapshot} /></LiveResultBanner>
  if (snapshot.mode !== 'battle-royale') return null
  const winners = snapshot.participants.filter(player => snapshot.outcome?.winners.includes(player.id))
  return <LiveResultBanner title={winners.length > 1 ? 'Pemenang bersama!' : 'Pemenang Battle Royale'} description={winners.map(player => player.name).join(', ')}><p>{snapshot.outcome?.reason === 'last-survivor' ? 'Satu peserta terakhir masih memiliki nyawa.' : snapshot.outcome?.reason === 'all-eliminated' ? 'Semua gugur bersama. Hasil memakai skor kompetitif; skor identik menjadi seri.' : 'Hasil memakai nyawa, lalu skor kompetitif; nilai identik menjadi seri.'}</p><p className="live-muted">Skor latihan setelah gugur terpisah dari hasil kompetisi.</p></LiveResultBanner>
}
