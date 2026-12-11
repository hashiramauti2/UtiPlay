import { useEffect, useState, type ReactNode, type Ref } from 'react'
import { arcadeApi, type ArcadeCatalogPack, type ArcadeSnapshot } from '../../services/arcade-api'
import { Icon } from '../../ui/Icon'
import { describeAccessQuota, describePackSchedule, formatScheduleDate } from './access-schedule'
import { ArcadeLaunchCover } from './ArcadeLaunchCover'
import { ArcadeRecordBadge } from './ArcadeLeaderboard'
import type { useArcadeRanking } from './use-arcade-ranking'

const blockedLabels = {
  not_eligible: 'Akses asesmen tidak tersedia',
  pack_locked: 'Paket dikunci',
  not_open_yet: 'Asesmen belum dibuka',
  schedule_closed: 'Jadwal asesmen sudah tutup',
  attempt_limit_reached: 'Kesempatan habis',
}

export type ArcadeAssessmentCoverInfo = Pick<ArcadeSnapshot, 'pack_id' | 'title' | 'count' | 'run_kind' | 'assessment'>

export function ArcadeAssessmentCover({ snapshot, ranking, headingRef, busy, canStart, onStart, onRanking, onHistory, onInfo, children }: {
  snapshot: ArcadeAssessmentCoverInfo
  ranking: ReturnType<typeof useArcadeRanking>
  headingRef: Ref<HTMLHeadingElement>
  busy: boolean
  canStart: boolean
  onStart: () => void
  onRanking: () => void
  onHistory: () => void
  onInfo: () => void
  children: ReactNode
}) {
  const { pack_id: packId, title, count, assessment: access } = snapshot
  const remedial = snapshot.run_kind === 'remedial'
  const standalone = access?.standalone_remedial === true
  const [pack, setPack] = useState<ArcadeCatalogPack | null>(null)
  useEffect(() => {
    let active = true
    void arcadeApi.catalogPack(packId).then(detail => { if (active) setPack(detail) }).catch(() => {})
    return () => { active = false }
  }, [packId])
  const detail = pack?.id === packId ? pack : null
  const reason = access?.blocked_reason
  const buttonLabel = canStart ? 'Mainkan' : reason ? (blockedLabels[reason] ?? 'Asesmen belum bisa dimulai') : 'Asesmen belum bisa dimulai'
  const remedialClose = formatScheduleDate(access?.remedial?.closes_at, true)

  return <ArcadeLaunchCover packId={packId} cover={detail?.cover} title={title} headingRef={headingRef}
    eyebrow={<>{detail?.subject && <>{detail.subject} <span>·</span> </>}{count} soal · {standalone ? 'Remedial mandiri' : remedial ? 'Remedial' : 'Asesmen'}</>}
    status={canStart && <div className="am-launch-status is-open"><Icon name="spark" /><span>Siap Dimulai</span></div>}>
    {!standalone && <ArcadeRecordBadge state={ranking} onClick={onRanking} />}
    {access && <div className="am-access-panel"><div className="am-access-badges">
      {remedial ? (remedialClose && <span className="am-access-pill"><Icon name="clock" />Remedial s/d {remedialClose}</span>) : <>
        <span className={`am-access-pill is-${access.schedule_status}`}><Icon name="clock" />{describePackSchedule(access)}</span>
        <span className="am-access-pill">{describeAccessQuota(access)}</span>
      </>}
      <span className="am-access-pill">Target ketuntasan {access.passing_score}</span>
    </div></div>}
    <div className="am-launch-actions">
      <button type="button" className={`am-launch-play${canStart ? '' : ' is-blocked'}`} disabled={busy || !canStart} onClick={onStart} aria-haspopup={canStart ? 'dialog' : undefined}><Icon name={canStart ? 'play' : 'lock'} />{buttonLabel}</button>
      {!standalone && <button type="button" className="am-stage-secondary am-launch-ranking" onClick={onRanking} aria-haspopup="dialog"><Icon name="trophy" /><span>Papan Rekor</span></button>}
      <button type="button" className="am-stage-secondary am-launch-history" aria-label="Riwayat belajar" onClick={onHistory}><Icon name="layers" /><span>Riwayat</span></button>
      <button type="button" className="am-stage-help ws-icon-button" aria-label="Info dan cara main" onClick={onInfo} aria-haspopup="dialog"><Icon name="help" /></button>
    </div>
    {children}
  </ArcadeLaunchCover>
}
