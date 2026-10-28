import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { FLOW_LABELS } from '../games/arcade/content'
import type { ArcadeCloudPack, ArcadeVisibility } from '../services/arcade-api'
import { Icon } from '../ui/Icon'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { ArcadeCoverEditor } from './ArcadeCoverEditor'
import { ArcadeFlowFields, ArcadeStageFields } from './ArcadeFlowFields'
import { ArcadeQuestionFields } from './ArcadeQuestionFields'
import { newArcadeQuestion, packOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
import './arcade-editor.css'

const STEPS = [
  { id: 'information', label: 'Informasi game', hint: 'Identitas & cara bermain' },
  { id: 'questions', label: 'Soal', hint: 'Susun isi tantangan' },
  { id: 'review', label: 'Tinjau & terbitkan', hint: 'Periksa & bagikan' },
] as const
export type ArcadeEditorStep = typeof STEPS[number]['id']

type Props = {
  draft: ArcadeDraft; onChange: (draft: ArcadeDraft) => void
  step: ArcadeEditorStep; onStep: (step: ArcadeEditorStep) => void
  selectedId: string; onSelect: (id: string) => void
  update: (id: string, values: Partial<ArcadeQuestionDraft>) => void
  move: (index: number, delta: number) => void; remove: (id: string) => Promise<void>
  subject: string; onSubject: (subject: string) => void
  visibility: ArcadeVisibility; onVisibility: (visibility: ArcadeVisibility) => void
  remote: ArcadeCloudPack | null; busy: boolean
  feedback: ReactNode
  onCoverBusy: (busy: boolean) => void; onAudioBusy: (busy: boolean) => void
  onProblem: (problem: unknown, fallback: string) => void
}

export function ArcadeEditorWorkspace(props: Props) {
  const { draft, onChange, step, onStep, selectedId, onSelect, update, move, remove } = props
  const [newType, setNewType] = useState<QuestionType>('word-search')
  const selectedIndex = Math.max(0, draft.questions.findIndex(q => q.id === selectedId))
  const q = draft.questions[selectedIndex]
  const stepIndex = STEPS.findIndex(item => item.id === step)
  const problem = useMemo(() => {
    try { packOf(draft); return '' }
    catch (error) { return error instanceof Error ? error.message : 'Periksa isi paket.' }
  }, [draft])
  const changeStep = (next: ArcadeEditorStep) => {
    onStep(next)
    requestAnimationFrame(() => {
      document.getElementById('arcade-editor-form')?.scrollIntoView({ block: 'start', behavior: 'instant' })
    })
  }
  const tabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = event.key === 'ArrowRight' ? (index + 1) % STEPS.length : event.key === 'ArrowLeft' ? (index + STEPS.length - 1) % STEPS.length : event.key === 'Home' ? 0 : event.key === 'End' ? STEPS.length - 1 : -1
    if (target < 0) return
    event.preventDefault()
    changeStep(STEPS[target].id)
    document.getElementById('arcade-tab-' + STEPS[target].id)?.focus({ preventScroll: true })
  }
  return <>
    <div id="arcade-editor-tabs" className="arcade-editor-tabs" role="tablist" aria-label="Tahap editor Arcade">
      {STEPS.map((item, index) => <button type="button" role="tab" key={item.id} id={'arcade-tab-' + item.id} aria-controls={'arcade-panel-' + item.id} aria-selected={step === item.id} tabIndex={step === item.id ? 0 : -1} onClick={() => changeStep(item.id)} onKeyDown={event => tabKey(event, index)}><span className="arcade-step-number">{index + 1}</span><span>{item.label}<small>{item.hint}</small></span>{item.id === 'questions' && <span className="arcade-step-count">{draft.questions.length}</span>}</button>)}
    </div>
    {props.feedback}
    <div role="tabpanel" id={'arcade-panel-' + step} aria-labelledby={'arcade-tab-' + step} className="arcade-editor-panel">
      {step === 'information' && <div className="arcade-info-layout">
        <div className="arcade-info-main">
          <section className="arcade-editor-card">
            <h3>Informasi paket</h3><p className="studio-help">Beri nama yang mudah dikenali siswa.</p>
            <div className="studio-field"><label htmlFor="arcade-pack-name">Nama paket</label><input id="arcade-pack-name" maxLength={120} minLength={3} required value={draft.title} onChange={event => onChange({ ...draft, title: event.target.value })} /></div>
            {props.remote && <><div className="studio-field-row">
              <div className="studio-field"><label htmlFor="arcade-subject">Mata pelajaran</label><input id="arcade-subject" required maxLength={64} value={props.subject} onChange={event => props.onSubject(event.target.value)} /></div>
              <div className="studio-field"><label htmlFor="arcade-visibility">Akses tantangan</label><select id="arcade-visibility" value={props.visibility} onChange={event => props.onVisibility(event.target.value as ArcadeVisibility)}><option value="unlisted">Melalui tautan</option><option value="public">Tampil di lobby publik</option><option value="private">Pribadi</option></select></div>
            </div>
            <p className="studio-help">Akses berlaku setelah disimpan ke akun, termasuk untuk versi yang sudah terbit.</p></>}
            <div className="studio-field"><label htmlFor="arcade-pack-description">Deskripsi</label><textarea id="arcade-pack-description" maxLength={500} rows={3} value={draft.description} onChange={event => onChange({ ...draft, description: event.target.value })} /></div>
          </section>
          <ArcadeFlowFields draft={draft} onChange={onChange} />
        </div>
        <ArcadeCoverEditor value={draft.cover} title={draft.title} count={draft.questions.length} disabled={props.busy} onBusy={props.onCoverBusy} onChange={cover => onChange({ ...draft, cover })} />
      </div>}
      {step === 'questions' && <div className="arcade-question-workspace">
        <aside className="arcade-question-sidebar">
          <nav className="studio-question-picker" aria-label="Daftar soal Arcade">
            <div className="arcade-question-list-heading"><h3>Daftar soal</h3><span>{draft.questions.length} / 50</span></div>
            <p className="studio-help">Pilih satu soal untuk diedit.</p>
            <ol>{draft.questions.map((item, index) => <li key={item.id}><button type="button" aria-label={`Buka soal ${index + 1} · ${QUESTION_LABELS[item.type]}`} aria-current={item.id === q.id ? 'step' : undefined} onClick={() => onSelect(item.id)}><strong>{index + 1}</strong><span>{item.title || 'Soal tanpa judul'}<small>{QUESTION_LABELS[item.type]}</small></span></button></li>)}</ol>
          </nav>
          <div className="arcade-add-question"><div className="studio-field"><label htmlFor="arcade-new-type">Jenis soal baru</label><select id="arcade-new-type" value={newType} onChange={event => setNewType(event.target.value as QuestionType)}>{(Object.entries(QUESTION_LABELS) as [QuestionType, string][]).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></div><button type="button" className="studio-button" aria-label={'Tambah soal ' + QUESTION_LABELS[newType]} disabled={draft.questions.length >= 50} onClick={() => { const next = { ...newArcadeQuestion(newType), title: `Tantangan ${draft.questions.length + 1}` }; onChange({ ...draft, questions: [...draft.questions, next] }); onSelect(next.id) }}><Icon name="plus" />Tambah soal</button></div>
        </aside>
        <div className="arcade-question-main">
          <div className="arcade-question-toolbar"><span>SOAL {selectedIndex + 1} DARI {draft.questions.length}</span><div><button type="button" className="studio-button" aria-label="Soal sebelumnya" disabled={selectedIndex === 0} onClick={() => onSelect(draft.questions[selectedIndex - 1].id)}><Icon name="arrowLeft" /></button><button type="button" className="studio-button" aria-label="Soal berikutnya" disabled={selectedIndex === draft.questions.length - 1} onClick={() => onSelect(draft.questions[selectedIndex + 1].id)}><Icon name="arrowRight" /></button></div></div>
          <fieldset key={q.id} id="arcade-question-editor" tabIndex={-1} className="am-editor-question"><legend>Soal {selectedIndex + 1} · {QUESTION_LABELS[q.type]}</legend>
            {draft.flow?.mode === 'staged' && <ArcadeStageFields q={q} index={selectedIndex} seconds={draft.flow.seconds} update={values => update(q.id, values)} />}
            <ArcadeQuestionFields q={q} index={selectedIndex} timed={!draft.flow || draft.flow.mode === 'learn'} update={values => update(q.id, values)} onAudioBusy={props.onAudioBusy} />
            <div className="studio-field arcade-question-explanation"><label htmlFor={'explanation-' + q.id}>Pembahasan soal {selectedIndex + 1} (opsional)</label><textarea id={'explanation-' + q.id} rows={3} maxLength={1000} value={q.explanation ?? ''} onChange={event => update(q.id, { explanation: event.target.value })} /><p className="studio-help">Belajar: tampil setelah soal. Sprint dan Per Babak: tampil di akhir putaran.</p></div>
            <div className="am-actions arcade-question-tools"><button type="button" className="studio-button" disabled={selectedIndex === 0} aria-label={`Naikkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, -1)}>Naik</button><button type="button" className="studio-button" disabled={selectedIndex === draft.questions.length - 1} aria-label={`Turunkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, 1)}>Turun</button><button type="button" className="studio-button" disabled={draft.questions.length >= 50} aria-label={`Gandakan soal ${selectedIndex + 1}`} onClick={() => { const id = crypto.randomUUID(); onChange({ ...draft, questions: [...draft.questions.slice(0, selectedIndex + 1), { ...q, id }, ...draft.questions.slice(selectedIndex + 1)] }); onSelect(id) }}>Gandakan</button><button type="button" className="studio-button" disabled={draft.questions.length === 1} aria-label={`Hapus soal ${selectedIndex + 1}`} onClick={() => { void remove(q.id) }}>Hapus</button></div>
          </fieldset>
        </div>
      </div>}
      {step === 'review' && <div className="arcade-review-layout">
        <section className="arcade-editor-card arcade-review-summary"><div className="arcade-review-cover"><ArcadeCoverArt cover={draft.cover ?? { preset: 'controller' }} /></div><h3>{draft.title || 'Paket tanpa nama'}</h3><p>{draft.description || 'Belum ada deskripsi.'}</p><dl><div><dt>Mata pelajaran</dt><dd>{props.subject || 'Belum diisi'}</dd></div><div><dt>Isi tantangan</dt><dd>{draft.questions.length} soal · {new Set(draft.questions.map(item => item.type)).size} jenis game</dd></div><div><dt>Mode permainan</dt><dd>{FLOW_LABELS[draft.flow?.mode ?? 'learn']}</dd></div><div><dt>Akses tantangan</dt><dd>{props.visibility === 'public' ? 'Tampil di lobby publik' : props.visibility === 'private' ? 'Pribadi' : 'Melalui tautan'}</dd></div></dl><button type="button" className="studio-button" onClick={() => changeStep('information')}>Edit informasi game</button></section>
        <div className="arcade-review-main">
          <section className="arcade-editor-card"><h3>{problem ? 'Ada isian yang perlu diperiksa' : 'Paket siap ditinjau'}</h3><p className="studio-help">{problem || 'Coba pratinjau untuk memeriksa permainan, lalu simpan perubahanmu.'}</p>{problem && <button type="button" className="studio-button" onClick={() => props.onProblem(new Error(problem), 'Periksa isi paket.')}>Perbaiki isian</button>}<ol className="arcade-review-questions">{draft.questions.map((item, index) => <li key={item.id}><button type="button" onClick={() => onSelect(item.id)}><span>{index + 1}. {item.title || 'Soal tanpa judul'}</span><small>{QUESTION_LABELS[item.type]}<Icon name="chevronRight" /></small></button></li>)}</ol></section>
          <section className="arcade-editor-card"><h3>{props.remote?.published_version ? `Versi terbit: ${props.remote.published_version}` : 'Terbitkan tantangan'}</h3><p className="studio-help">{props.remote ? 'Simpan perubahan paket, lalu terbitkan versi baru. Pratinjau selalu berupa latihan.' : 'Simpan ke akun untuk menerbitkan dan membagikan tantangan. Draf latihan tersimpan di browser ini.'}</p><p className="studio-help">Publikasi baru memakai nilai ketepatan, lalu waktu aktif hingga milidetik untuk skor seri. Terbitkan ulang paket lama untuk memakai aturan ini; rekor versi sebelumnya tetap tersimpan.</p>{props.remote?.published_version && props.remote.status === 'published' && <><a className="studio-button" href={'/?game=arcade&view=play&pack=' + encodeURIComponent(props.remote.id)}>Buka tantangan & leaderboard</a><div className="studio-field"><label htmlFor="arcade-share">Tautan tantangan</label><input id="arcade-share" readOnly value={window.location.origin + '/?game=arcade&view=play&pack=' + encodeURIComponent(props.remote.id)} onFocus={event => event.target.select()} /></div></>}</section>
        </div>
      </div>}
    </div>
    <nav className="arcade-step-navigation" aria-label="Pindah tahap editor"><span>Langkah {stepIndex + 1} dari 3 · Isian tetap ada saat berpindah tab.</span><div>{stepIndex > 0 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex - 1].id)}><Icon name="arrowLeft" />Kembali</button>}{stepIndex < STEPS.length - 1 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex + 1].id)}>{step === 'information' ? 'Lanjut ke soal' : 'Tinjau paket'}<Icon name="arrowRight" /></button>}</div></nav>
  </>
}
