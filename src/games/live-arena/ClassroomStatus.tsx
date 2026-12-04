import type { LiveSnapshot } from '../../services/live-api'
import { Icon } from '../../ui/Icon'
import { CLASSROOM_RULES, type LiveArenaMode } from './game-definition'
import { LiveResultBanner, LiveRulebook } from './LiveVisuals'

export function ClassroomRules({ mode }: { mode: LiveArenaMode }) {
  const rules = CLASSROOM_RULES[mode]
  return rules ? <LiveRulebook><p className="live-rules">{rules}</p></LiveRulebook> : null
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
