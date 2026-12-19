import { FLOW_LABELS, DEFAULT_ARCADE_FLOW, DEFAULT_ARCADE_ASSESSMENT, DEFAULT_ARCADE_MISSION, type ArcadeFlow } from '../games/arcade/content'
import { ArcadeAssessmentFields } from './ArcadeAssessmentFields'
import { ArcadeMissionFields } from './ArcadeMissionFields'
import type { ArcadeDraft, ArcadeQuestionDraft } from './arcade-draft'

export function ArcadeFlowFields({ draft, onChange, showLegend = true, disabled = false, published = false }: { draft: ArcadeDraft; onChange: (draft: ArcadeDraft) => void; showLegend?: boolean; disabled?: boolean; published?: boolean }) {
  const flow = draft.flow ?? { ...DEFAULT_ARCADE_FLOW, mode: 'learn' }
  const totalTime = flow.mode === 'sprint' || flow.mode === 'assessment'
  const timeValue = totalTime ? flow.seconds / 60 : flow.seconds
  const change = (values: Partial<ArcadeFlow>) => {
    const nextFlow = { ...flow, ...values }
    const next = { ...draft, flow: nextFlow }
    if (nextFlow.mode === 'assessment' && !next.assessment) next.assessment = { ...DEFAULT_ARCADE_ASSESSMENT, classrooms: [] }
    if (nextFlow.mode === 'mission' && !next.mission) next.mission = { ...DEFAULT_ARCADE_MISSION, stages: next.questions.length ? [{ id: 'stage-1', title: 'Tahap 1', instructions: '', seconds: 300, passing_score: 80, question_ids: next.questions.map((question) => question.id) }] : [] }
    onChange(next)
  }
  return <fieldset className="am-editor-question" disabled={disabled}>{showLegend && <legend>Alur permainan</legend>}
    <div className="studio-field"><label htmlFor="arcade-flow-mode">Mode permainan</label><select id="arcade-flow-mode" value={flow.mode} onChange={e => change({ mode: e.target.value as ArcadeFlow['mode'] })}>{Object.entries(FLOW_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></div>
    <p className="studio-help">{flow.mode === 'sprint' ? 'Satu timer untuk seluruh paket. Skor tampil singkat, lalu otomatis lanjut. Pembahasan dibuka di akhir.' : flow.mode === 'staged' ? 'Otomatis lanjut dalam babak. Tandai soal yang memulai babak baru untuk memberi jeda. Pembahasan dibuka di akhir putaran.' : flow.mode === 'assessment' ? (draft.assessment?.standalone_remedial ? 'Remedial untuk siswa pilihan setelah ujian berlangsung di aplikasi lain.' : 'Asesmen khusus kelas dengan satu set soal tetap. Nilai 0–100 adalah rata-rata semua percobaan sah; waktu hanya menentukan Papan Rekor.') : flow.mode === 'mission' ? 'Misi belajar bertahap: setiap tahap punya soal, waktu, dan ambang lulus sendiri. Tahap berikutnya terbuka setelah tahap sebelumnya lulus.' : 'Waktu per soal. Jawaban dan pembahasan tampil setiap selesai soal, lalu pemain menekan Lanjut.'}</p>
    <div className="studio-field">
      <label><input type="checkbox" checked={flow.shuffleQuestions ?? false} aria-describedby="arcade-shuffle-help" onChange={e => change({ shuffleQuestions: e.target.checked })} />Acak urutan soal</label>
      <p id="arcade-shuffle-help" className="studio-help">{flow.mode === 'staged' ? 'Arcade solo dan Race mengacak soal di dalam tiap babak.' : 'Arcade solo dan Race mengacak urutan soal untuk setiap pemain.'}</p>
    </div>
    {flow.mode !== 'learn' && <>
      <div className="studio-field">
        <label htmlFor="arcade-flow-seconds">{totalTime ? 'Waktu total (menit)' : 'Waktu bawaan tiap babak (detik)'}</label>
        <input id="arcade-flow-seconds" type="number" min={totalTime ? 0.5 : 10} max={totalTime ? 60 : 3600} step={totalTime ? 0.5 : 1} required value={Number.isNaN(timeValue) ? '' : timeValue} onChange={e => change({ seconds: totalTime ? Math.round(e.target.valueAsNumber * 60) : e.target.valueAsNumber })} />
        {totalTime && <p className="studio-help">Isi dalam menit. Contoh: 30 untuk 30 menit.</p>}
      </div>
      {flow.mode !== 'assessment' && <>
        <div className="studio-field"><label htmlFor="arcade-flow-bonus">Bonus setiap 3 soal tuntas beruntun (detik)</label><input id="arcade-flow-bonus" type="number" min={0} max={60} required value={Number.isNaN(flow.bonusSeconds) ? '' : flow.bonusSeconds} onChange={e => change({ bonusSeconds: e.target.valueAsNumber })} /></div>
        <div className="studio-field"><label htmlFor="arcade-flow-cap">Maksimal tambahan waktu satu putaran (detik)</label><input id="arcade-flow-cap" type="number" min={0} max={600} required value={Number.isNaN(flow.bonusCapSeconds) ? '' : flow.bonusCapSeconds} onChange={e => change({ bonusCapSeconds: e.target.valueAsNumber })} /></div>
        <p className="studio-help">Timer berjalan sejak soal pertama, termasuk saat kilasan skor dan pindah tab. Bonus dari soal tuntas, termasuk yang memakai bantuan. Isi 0 untuk mematikan bonus.</p>
      </>}
      {flow.mode === 'assessment' && <p className="studio-help">Bonus waktu, streak, petunjuk, dan power-up dinonaktifkan pada Asesmen. Timer berjalan sejak soal pertama.</p>}
      {flow.mode === 'mission' && <p className="studio-help">Misi tidak memakai bonus waktu, streak, petunjuk, atau power-up. Waktu tiap tahap diatur di daftar tahap di bawah.</p>}
    </>}
    {flow.mode === 'assessment' && <ArcadeAssessmentFields assessment={draft.assessment ?? { ...DEFAULT_ARCADE_ASSESSMENT, classrooms: [] }} onChange={assessment => onChange({ ...draft, assessment })} disabled={disabled} published={published} />}
    {flow.mode === 'mission' && <ArcadeMissionFields mission={draft.mission ?? DEFAULT_ARCADE_MISSION} questions={draft.questions} onChange={mission => onChange({ ...draft, mission })} disabled={disabled} published={published} />}
  </fieldset>
}
export function ArcadeStageFields({ q, index, seconds, update }: { q: ArcadeQuestionDraft; index: number; seconds: number; update: (values: Partial<ArcadeQuestionDraft>) => void }) {
  return <div className="studio-field">
    {index > 0 && <label><input type="checkbox" checked={q.stageStart ?? false} onChange={e => update({ stageStart: e.target.checked })} />Mulai babak baru di soal {index + 1}</label>}
    {(index === 0 || q.stageStart) && <><label htmlFor={'stage-time-' + q.id}>Waktu babak mulai soal {index + 1} (detik)</label><input id={'stage-time-' + q.id} type="number" min={10} max={3600} required value={q.stageSeconds !== undefined && Number.isNaN(q.stageSeconds) ? '' : q.stageSeconds ?? seconds} onChange={e => update({ stageSeconds: e.target.valueAsNumber })} /><p className="studio-help">Saat waktu habis, soal tersisa dalam babak ditandai belum selesai.</p></>}
  </div>
}
