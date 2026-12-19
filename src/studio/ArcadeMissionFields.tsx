import { MISSION_MAX_ATTEMPTS, MISSION_MAX_STAGES, type ArcadeMissionConfig, type ArcadeMissionStageConfig } from '../games/arcade/content'
import { QUESTION_LABELS } from '../games/arcade/engine'
import type { ArcadeQuestionDraft } from './arcade-draft'
import { Icon } from '../ui/Icon'

type Props = {
  mission: ArcadeMissionConfig
  questions: ArcadeQuestionDraft[]
  onChange: (mission: ArcadeMissionConfig) => void
  disabled?: boolean
  published?: boolean
}

function newStage(index: number): ArcadeMissionStageConfig {
  return { id: `stage-${index + 1}`, title: `Tahap ${index + 1}`, instructions: '', seconds: 300, passing_score: 80, question_ids: [] }
}

function stageNumber(question: ArcadeQuestionDraft, mission: ArcadeMissionConfig): number | null {
  const at = mission.stages.findIndex((stage) => stage.question_ids.includes(question.id))
  return at === -1 ? null : at
}

/** Map each question to at most one stage; assigning a question moves it. */
function assignQuestion(mission: ArcadeMissionConfig, stageIndex: number, questionId: string): ArcadeMissionConfig {
  const stages = mission.stages.map((stage, index) => {
    const ids = stage.question_ids.filter((id) => id !== questionId)
    return index === stageIndex ? { ...stage, question_ids: [...ids, questionId] } : { ...stage, question_ids: ids }
  })
  return { ...mission, stages }
}

function defaultStages(questions: ArcadeQuestionDraft[]): ArcadeMissionStageConfig[] {
  return questions.length ? [{ id: 'stage-1', title: 'Tahap 1', instructions: '', seconds: 300, passing_score: 80, question_ids: questions.map((question) => question.id) }] : []
}

export function ArcadeMissionFields({ mission: rawMission, questions, onChange, disabled = false }: Props) {
  // A freshly switched mission has no stages yet; derive the first stage from the current questions.
  const mission = rawMission.stages.length === 0 && questions.length > 0 ? { ...rawMission, stages: defaultStages(questions) } : rawMission
  const change = (values: Partial<ArcadeMissionConfig>) => onChange({ ...mission, ...values })
  const changeStage = (index: number, values: Partial<ArcadeMissionStageConfig>) => change({ stages: mission.stages.map((stage, at) => at === index ? { ...stage, ...values } : stage) })
  const moveStage = (index: number, delta: number) => {
    const target = index + delta
    if (target < 0 || target >= mission.stages.length) return
    const stages = [...mission.stages]
    ;[stages[index], stages[target]] = [stages[target], stages[index]]
    change({ stages })
  }
  const addStage = () => {
    if (mission.stages.length >= MISSION_MAX_STAGES) return
    change({ stages: [...mission.stages, newStage(mission.stages.length)] })
  }
  const removeStage = (index: number) => change({ stages: mission.stages.filter((_, at) => at !== index) })
  const stages = mission.stages
  const averageSeconds = stages.length ? Math.round(stages.reduce((total, stage) => total + stage.seconds, 0) / stages.length) : 180

  return <fieldset className="studio-row-builder arcade-mission-builder" disabled={disabled}>
    <legend>Jalur Misi</legend>
    <p className="studio-help">Susun tahap berurutan. Tahap berikutnya terbuka setelah tahap sebelumnya lulus. Kunci jawaban dan urutan soal tidak pernah bocor sebelum tahap selesai. Kecepatan tidak menambah nilai kelulusan.</p>
    {questions.length === 0 && <p className="studio-pack-meta" role="status"><Icon name="alert" /> Tambahkan soal terlebih dahulu, lalu bagi soal ke dalam tahap misi.</p>}
    <div className="arcade-mission-settings">
      <div className="studio-field">
        <label htmlFor="arcade-mission-attempts">Batas percobaan per tahap</label>
        <input id="arcade-mission-attempts" type="number" min={1} max={MISSION_MAX_ATTEMPTS} placeholder="Tidak terbatas" value={mission.attempts_per_stage ?? ''} onChange={(event) => change({ attempts_per_stage: event.target.value === '' ? null : event.target.valueAsNumber })} />
        <p className="studio-help">1–{MISSION_MAX_ATTEMPTS}. Kosongkan agar siswa boleh mencoba ulang sebanyak yang diperlukan.</p>
      </div>
      <div className="studio-field">
        <label htmlFor="arcade-mission-cooldown">Jeda sebelum mencoba ulang (menit)</label>
        <input id="arcade-mission-cooldown" type="number" min={0} max={1440} value={mission.cooldown_minutes} onChange={(event) => change({ cooldown_minutes: Number.isNaN(event.target.valueAsNumber) ? 0 : event.target.valueAsNumber })} />
        <p className="studio-help">0 = boleh langsung mengulang. Maksimal 1440 menit (24 jam).</p>
      </div>
    </div>
    {stages.map((stage, index) => <section className="arcade-mission-stage" key={stage.id} aria-label={`Tahap ${index + 1}: ${stage.title || 'tanpa nama'}`}>
      <header className="arcade-mission-stage-head">
        <strong><span className="arcade-mission-stage-number">{index + 1}</span>{stage.title || 'Tanpa nama'}</strong>
        <div className="arcade-order-actions">
          <button type="button" className="studio-button" disabled={index === 0} aria-label={`Naikkan tahap ${index + 1}`} onClick={() => moveStage(index, -1)}><Icon name="arrowLeft" /></button>
          <button type="button" className="studio-button" disabled={index === stages.length - 1} aria-label={`Turunkan tahap ${index + 1}`} onClick={() => moveStage(index, 1)}><Icon name="arrowRight" /></button>
          <button type="button" className="studio-button arcade-mission-delete" disabled={stages.length <= 1} aria-label={`Hapus tahap ${index + 1}`} onClick={() => removeStage(index)}><Icon name="close" />Hapus</button>
        </div>
      </header>
      <div className="studio-field">
        <label htmlFor={`mission-title-${stage.id}`}>Nama tahap {index + 1}</label>
        <input id={`mission-title-${stage.id}`} maxLength={80} required value={stage.title} onChange={(event) => changeStage(index, { title: event.target.value })} />
      </div>
      <div className="studio-field">
        <label htmlFor={`mission-instructions-${stage.id}`}>Petunjuk tahap {index + 1} (opsional)</label>
        <textarea id={`mission-instructions-${stage.id}`} maxLength={300} rows={2} value={stage.instructions} onChange={(event) => changeStage(index, { instructions: event.target.value })} />
      </div>
      <div className="arcade-mission-stage-grid">
        <div className="studio-field">
          <label htmlFor={`mission-seconds-${stage.id}`}>Waktu tahap {index + 1} (detik)</label>
          <input id={`mission-seconds-${stage.id}`} type="number" min={10} max={7200} required value={Number.isNaN(stage.seconds) ? '' : stage.seconds} onChange={(event) => changeStage(index, { seconds: event.target.valueAsNumber })} />
        </div>
        <div className="studio-field">
          <label htmlFor={`mission-passing-${stage.id}`}>Ambang lulus tahap {index + 1} (%)</label>
          <input id={`mission-passing-${stage.id}`} type="number" min={1} max={100} required value={Number.isNaN(stage.passing_score) ? '' : stage.passing_score} onChange={(event) => changeStage(index, { passing_score: event.target.valueAsNumber })} />
        </div>
      </div>
      <div className="arcade-mission-pool">
        <p className="studio-pack-meta">{stage.question_ids.length} soal di tahap ini. Klik soal untuk memindahkannya ke tahap ini.</p>
        <div className="arcade-mission-question-list" role="group" aria-label={`Soal tahap ${index + 1}`}>
          {questions.map((question, questionIndex) => {
            const at = stageNumber(question, mission)
            const inStage = at === index
            return <button type="button" key={question.id} className={`arcade-mission-question${inStage ? ' is-in-stage' : at !== null ? ' is-other' : ''}`} aria-pressed={inStage} aria-label={`Soal ${questionIndex + 1}${inStage ? ' sudah di tahap ini' : at !== null ? ` pindah dari tahap ${(at ?? 0) + 1}` : ' tambahkan ke tahap ini'}: ${question.title || 'Soal tanpa judul'}`} onClick={() => {
              if (!inStage) change(assignQuestion(mission, index, question.id))
            }} title={at !== null && !inStage ? `Ada di Tahap ${(at ?? 0) + 1}; klik untuk memindahkan` : undefined}>
              <span className="arcade-mission-question-number">{questionIndex + 1}</span>
              <span className="arcade-mission-question-copy"><strong>{question.title || 'Soal tanpa judul'}</strong><small>{QUESTION_LABELS[question.type] ?? question.type}{at !== null && !inStage ? ` · Tahap ${(at ?? 0) + 1}` : ''}</small></span>
              {inStage && <Icon name="check" />}
            </button>
          })}
        </div>
      </div>
      {stage.question_ids.length === 0 && <p className="studio-pack-meta is-warning" role="status"><Icon name="alert" /> Pilih minimal satu soal untuk tahap ini.</p>}
    </section>)}
    <div className="arcade-mission-add-row">
      <button type="button" className="studio-button" disabled={stages.length >= MISSION_MAX_STAGES || questions.length === 0} onClick={addStage}>Tambah tahap</button>
      <span className="studio-pack-meta">{stages.length}/{MISSION_MAX_STAGES} tahap · perkiraan total waktu {Math.round(averageSeconds * stages.length / 60)} menit</span>
    </div>
  </fieldset>
}
