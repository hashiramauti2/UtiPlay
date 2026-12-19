import { useEffect, useRef, useState } from 'react'
import { arcadeApi, type ArcadeMissionStage, type ArcadeMissionSummary } from '../../services/arcade-api'
import { PlayApiError } from '../../services/play-api'
import { ArcadeStage } from './ArcadeStage'
import { Icon } from '../../ui/Icon'
import './arcade-missions.css'

const STATE_LABELS: Record<ArcadeMissionStage['state'], string> = {
  locked: 'Terkunci',
  available: 'Siap dikerjakan',
  exhausted: 'Kesempatan habis',
  passed: 'Lulus',
}

function stageActionLabel(stage: ArcadeMissionStage, ongoingStage: number | null, busy: boolean): string {
  if (stage.state === 'passed') return 'Sudah lulus'
  if (stage.state === 'locked') return 'Selesaikan tahap sebelumnya'
  if (stage.state === 'exhausted') return 'Kesempatan habis'
  if (busy) return 'Menyiapkan…'
  if (stage.cooldown_until) return `Coba lagi ${new Date(stage.cooldown_until).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
  return ongoingStage === stage.index ? 'Lanjutkan tahap' : stage.attempts > 0 ? 'Coba lagi' : 'Mulai tahap'
}

export function ArcadeMissions({ onBack, onHistory, onOpenRun }: { onBack: () => void; onHistory: () => void; onOpenRun: (runId: string) => void }) {
  const [missions, setMissions] = useState<ArcadeMissionSummary[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [authRequired, setAuthRequired] = useState(false)
  const [busyStage, setBusyStage] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  const load = () => {
    setLoading(true)
    setError('')
    arcadeApi.missions()
      .then((list) => { setMissions(list); setSelectedId((current) => current && list.some((item) => item.id === current) ? current : list[0]?.id ?? null) })
      .catch((problem) => {
        if (problem instanceof PlayApiError && problem.status === 401) setAuthRequired(true)
        else setError(problem instanceof Error ? problem.message : 'Misi belum dapat dimuat.')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const selected = missions.find((item) => item.id === selectedId) ?? null
  const refresh = async (packId: string) => {
    try {
      const updated = await arcadeApi.mission(packId)
      setMissions((list) => list.map((item) => item.id === packId ? updated : item))
    } catch { /* Keep the last good map; the next visit refreshes it. */ }
  }

  const startStage = async (pack: ArcadeMissionSummary, stage: ArcadeMissionStage) => {
    if (busyStage !== null || stage.state !== 'available') return
    setBusyStage(stage.index); setActionError('')
    try {
      const run = await arcadeApi.createRun(pack.id, crypto.randomUUID(), pack.version, stage.attempts > 0 ? 'resume' : 'start', null, stage.index)
      onOpenRun(run.id)
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : 'Tahap belum dapat dimulai.')
      void refresh(pack.id)
    } finally { setBusyStage(null) }
  }

  const resumeOngoing = (pack: ArcadeMissionSummary) => {
    if (pack.mission.ongoing) onOpenRun(pack.mission.ongoing.id)
  }

  return <ArcadeStage onBack={onBack} onHistory={onHistory} backLabel="Kembali ke lobi" label="Misi Arcade">
    <section className="am-missions">
      <header className="am-missions-head">
        <span className="ws-eyebrow">Misi belajar</span>
        <h1 ref={heading} tabIndex={-1}>Petualangan bertahap</h1>
        <p>Kerjakan tiap tahap sampai lulus untuk membuka tahap berikutnya. Progres tersimpan di akunmu, bukan di perangkat ini.</p>
      </header>
      {loading && missions.length === 0 && <p role="status" className="am-missions-state">Memuat misi…</p>}
      {authRequired && <div className="am-missions-state" role="alert"><Icon name="lock" /><p>Masuk ke akunmu untuk mengerjakan misi dan menyimpan progres.</p><a className="ui-button ui-button-primary" href="/?view=login">Masuk ke akun</a></div>}
      {error && !authRequired && <div className="am-missions-state" role="alert"><Icon name="alert" /><p>{error}</p><button type="button" className="ui-button" onClick={load}>Coba lagi</button></div>}
      {!loading && !error && !authRequired && missions.length === 0 && <div className="am-missions-state"><Icon name="layers" /><p>Belum ada misi yang dibagikan untukmu. Tanyakan kepada gurumu atau buka Misi dari paket yang tersedia.</p></div>}
      {missions.length > 0 && <div className="am-missions-layout">
        <nav className="am-missions-list" aria-label="Daftar misi">
          {missions.map((item) => {
            const stages = item.mission.stages
            const passed = stages.filter((stage) => stage.passed).length
            return <button type="button" key={item.id} className={`am-mission-card${item.id === selectedId ? ' is-active' : ''}`} aria-pressed={item.id === selectedId} onClick={() => setSelectedId(item.id)}>
              <span className="am-mission-card-top"><strong>{item.title}</strong>{item.mission.completed && <span className="am-mission-badge is-done"><Icon name="check" />Tuntas</span>}</span>
              <span className="am-mission-card-meta">{item.subject} · v{item.version} · {passed}/{stages.length} tahap lulus</span>
              <span className="am-mission-progress" aria-hidden="true"><span style={{ width: `${stages.length ? Math.round(100 * passed / stages.length) : 0}%` }} /></span>
            </button>
          })}
        </nav>
        {selected && <article className="am-mission-detail" aria-label={`Misi ${selected.title}`}>
          <header className="am-mission-detail-head">
            <div>
              <span className="ws-eyebrow">{selected.subject} · versi {selected.version}</span>
              <h2>{selected.title}</h2>
              {selected.description && <p>{selected.description}</p>}
            </div>
            {selected.mission.completed && <div className="am-mission-done" role="status"><Icon name="trophy" /><div><strong>Misi selesai!</strong><small>Semua {selected.mission.stages.length} tahap sudah lulus.</small></div></div>}
          </header>
          {selected.mission.ongoing && <div className="am-mission-ongoing" role="status"><Icon name="play" /><p>Tahap {selected.mission.ongoing.stage_index + 1} sedang berjalan. Lanjutkan sebelum waktunya habis.</p><button type="button" className="ui-button ui-button-primary" onClick={() => resumeOngoing(selected)}>Lanjutkan tahap {selected.mission.ongoing!.stage_index + 1}</button></div>}
          <ol className="am-mission-map" aria-label="Peta tahap misi">
            {selected.mission.stages.map((stage, index) => {
              const stateLabel = STATE_LABELS[stage.state]
              const canStart = stage.state === 'available' && !stage.cooldown_until && busyStage === null
              return <li key={`${selected.id}-${stage.id}`} className={`am-mission-stage is-${stage.state}${stage.cooldown_until ? ' is-cooldown' : ''}`} aria-current={stage.index === selected.mission.next_stage ? 'step' : undefined}>
                <div className="am-mission-marker" aria-hidden="true">{stage.state === 'passed' ? <Icon name="check" /> : stage.state === 'locked' ? <Icon name="lock" /> : <span>{index + 1}</span>}</div>
                <div className="am-mission-stage-body">
                  <div className="am-mission-stage-title">
                    <h3><span className="am-mission-stage-index">Tahap {index + 1}</span> {stage.title}</h3>
                    <span className={`am-mission-state is-${stage.state}`}>{stateLabel}</span>
                  </div>
                  {stage.instructions && <p className="am-mission-instructions">{stage.instructions}</p>}
                  <dl className="am-mission-facts">
                    <div><dt>Soal</dt><dd>{stage.questions_count}</dd></div>
                    <div><dt>Waktu</dt><dd>{Math.round(stage.seconds / 60)} menit</dd></div>
                    <div><dt>Ambang lulus</dt><dd>{stage.passing_score}%</dd></div>
                    <div><dt>Nilai terbaik</dt><dd>{stage.best_ratio == null ? '—' : `${Math.round(stage.best_ratio * 100)}%`}</dd></div>
                    <div><dt>Percobaan</dt><dd>{stage.attempts}{stage.attempts_left == null ? '' : ` · sisa ${stage.attempts_left}`}</dd></div>
                  </dl>
                  <div className="am-mission-stage-actions">
                    <button type="button" className={`am-launch-play${canStart ? '' : ' is-blocked'}`} disabled={!canStart} onClick={() => { void startStage(selected, stage) }} aria-label={`${stageActionLabel(stage, selected.mission.ongoing?.stage_index ?? null, busyStage === stage.index)}: tahap ${index + 1} ${stage.title}`}>
                      <Icon name={stage.state === 'passed' ? 'check' : stage.state === 'locked' ? 'lock' : stage.state === 'exhausted' ? 'clock' : 'play'} />
                      {stageActionLabel(stage, selected.mission.ongoing?.stage_index ?? null, busyStage === stage.index)}
                    </button>
                  </div>
                </div>
              </li>
            })}
          </ol>
          {actionError && <p className="am-missions-error" role="alert">{actionError}</p>}
          <p className="am-mission-footnote"><Icon name="help" />Kelulusan dihitung server dari ketepatan jawaban per unit soal. Kecepatan tidak menambah nilai lulus. Bantuan, bonus waktu, dan power-up tidak aktif.</p>
        </article>}
      </div>}
    </section>
  </ArcadeStage>
}
