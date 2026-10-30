import { useMemo, type KeyboardEvent, type ReactNode } from 'react'
import { QUESTION_LABELS } from '../games/arcade/engine'
import { FLOW_LABELS } from '../games/arcade/content'
import type { ArcadeCloudPack, ArcadeVisibility } from '../services/arcade-api'
import { Icon } from '../ui/Icon'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { ArcadeCoverEditor } from './ArcadeCoverEditor'
import { ArcadeFlowFields } from './ArcadeFlowFields'
import { ArcadeQuestionWorkspace } from './ArcadeQuestionWorkspace'
import { packOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
import './arcade-editor.css'
import './arcade-question-workspace.css'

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
  onPreview: (id: string) => void
}

export function ArcadeEditorWorkspace(props: Props) {
  const { draft, onChange, step, onStep, onSelect } = props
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
      {step === 'questions' && <ArcadeQuestionWorkspace draft={draft} onChange={onChange} selectedId={props.selectedId} onSelect={onSelect} update={props.update} move={props.move} remove={props.remove} busy={props.busy} onAudioBusy={props.onAudioBusy} onPreview={props.onPreview} />}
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
