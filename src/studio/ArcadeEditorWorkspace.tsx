import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { QUESTION_LABELS } from '../games/arcade/engine'
import { DEFAULT_ARCADE_FLOW, FLOW_LABELS } from '../games/arcade/content'
import { formatScheduleDate } from '../games/arcade/access-schedule'
import { arcadeChallengePath, arcadeReportPath, type ArcadeCloudPack, type ArcadeVisibility } from '../services/arcade-api'
import { Icon } from '../ui/Icon'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { ArcadeBankFields } from './ArcadeBankFields'
import { ArcadeAccessFields } from './ArcadeAccessFields'
import { ArcadeCoverEditor } from './ArcadeCoverEditor'
import { ArcadeFlowFields } from './ArcadeFlowFields'
import { ArcadeQuestionWorkspace } from './ArcadeQuestionWorkspace'
import { arcadeBankTotal, studioPackOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'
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
  attemptLimit: number | null; onAttemptLimit: (value: number | null) => void
  opensAtLocal: string; onOpensAtLocal: (value: string) => void
  closesAtLocal: string; onClosesAtLocal: (value: string) => void
  isLocked: boolean; onIsLocked: (value: boolean) => void
  onDuplicatePublic?: () => void
  remote: ArcadeCloudPack | null; busy: boolean
  feedback: ReactNode
  onCoverBusy: (busy: boolean) => void; onAudioBusy: (busy: boolean) => void
  onProblem: (problem: unknown, fallback: string) => void
  onPreview: (id: string) => void
  onPhonePreview: (id: string) => void
}

export function ArcadeEditorWorkspace(props: Props) {
  const { draft, onChange, step, onStep, onSelect } = props
  const [unlockHint, setUnlockHint] = useState(false)
  const bankQuotas = draft.question_banks
  const questionCount = bankQuotas ? arcadeBankTotal(bankQuotas) : draft.questions.length
  const stepIndex = STEPS.findIndex(item => item.id === step)
  const problem = useMemo(() => {
    try { studioPackOf(draft); return '' }
    catch (error) { return error instanceof Error ? error.message : 'Periksa isi paket.' }
  }, [draft])
  const hasRestrictions =
    props.isLocked ||
    props.attemptLimit != null ||
    props.opensAtLocal.trim() !== '' ||
    props.closesAtLocal.trim() !== '' ||
    props.visibility !== 'public'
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
  const openUnlockPublic = () => {
    props.onVisibility('public')
    props.onAttemptLimit(null)
    props.onOpensAtLocal('')
    props.onClosesAtLocal('')
    props.onIsLocked(false)
    setUnlockHint(true)
  }
  const scheduleSummary =
    !props.opensAtLocal && !props.closesAtLocal
      ? 'Selalu terbuka'
      : [
          props.opensAtLocal ? `Buka ${formatScheduleDate(new Date(props.opensAtLocal).toISOString(), true)}` : '',
          props.closesAtLocal ? `Tutup ${formatScheduleDate(new Date(props.closesAtLocal).toISOString(), true)}` : '',
        ].filter(Boolean).join(' · ')
  return <>
    <div id="arcade-editor-tabs" className="arcade-editor-tabs" role="tablist" aria-label="Tahap editor Arcade">
      {STEPS.map((item, index) => <button type="button" role="tab" key={item.id} id={'arcade-tab-' + item.id} aria-controls={'arcade-panel-' + item.id} aria-selected={step === item.id} tabIndex={step === item.id ? 0 : -1} onClick={() => changeStep(item.id)} onKeyDown={event => tabKey(event, index)}><span className="arcade-step-number">{index + 1}</span><span>{item.label}</span>{item.id === 'questions' && <span className="arcade-step-count">{questionCount}</span>}</button>)}
    </div>
    {props.feedback}
    <div role="tabpanel" id={'arcade-panel-' + step} aria-labelledby={'arcade-tab-' + step} className="arcade-editor-panel">
      {step === 'information' && <div className="arcade-info-layout">
        <div className="arcade-info-main">
          <section className="arcade-editor-card arcade-question-source">
            <h3>Sumber soal</h3>
            <p className="studio-help">Pilih menyusun soal sendiri atau mengambil jatah dari Bank Soal yang sudah terbit.</p>
            <div className="studio-field">
              <label htmlFor="arcade-question-source">Sumber soal</label>
              <select id="arcade-question-source" value={bankQuotas ? 'banks' : 'manual'} onChange={event => {
                if (event.target.value === 'manual') onChange({ ...draft, question_banks: null })
                else onChange({ ...draft, question_banks: [], flow: { ...(draft.flow ?? { ...DEFAULT_ARCADE_FLOW, mode: 'learn' }), shuffleQuestions: true } })
              }}>
                <option value="manual">Susun sendiri</option>
                <option value="banks">Ambil dari Bank Soal</option>
              </select>
            </div>
          </section>
          <section className="arcade-editor-card">
            <h3>Informasi paket</h3>
            <div className="studio-field"><label htmlFor="arcade-pack-name">Nama paket</label><input id="arcade-pack-name" maxLength={120} minLength={3} required value={draft.title} onChange={event => onChange({ ...draft, title: event.target.value })} /></div>
            {props.remote && <><div className="studio-field-row">
              <div className="studio-field"><label htmlFor="arcade-subject">Mata pelajaran</label><input id="arcade-subject" required maxLength={64} value={props.subject} onChange={event => props.onSubject(event.target.value)} /></div>
              <div className="studio-field"><label htmlFor="arcade-visibility">Akses tantangan</label><select id="arcade-visibility" value={props.visibility} onChange={event => props.onVisibility(event.target.value as ArcadeVisibility)}><option value="unlisted">Melalui tautan</option><option value="public">Tampil di lobby publik</option><option value="private">Pribadi</option></select></div>
            </div>
            <p className="studio-help">Akses berlaku setelah disimpan ke akun, termasuk untuk versi yang sudah terbit.</p></>}
            <div className="studio-field"><label htmlFor="arcade-pack-description">Deskripsi</label><textarea id="arcade-pack-description" maxLength={500} rows={3} value={draft.description} onChange={event => onChange({ ...draft, description: event.target.value })} /></div>
          </section>
          <section className="arcade-editor-card">
            <h3>Batas percobaan &amp; jadwal</h3>
            <p className="studio-help">{props.remote ? 'Perubahan batas dan jadwal langsung berlaku saat disimpan ke akun tanpa membuat versi leaderboard baru.' : 'Pengaturan ini aktif setelah paket disimpan ke akun & diterbitkan.'}</p>
            <ArcadeAccessFields
              idPrefix="editor-access"
              attemptLimit={props.attemptLimit}
              opensAtLocal={props.opensAtLocal}
              closesAtLocal={props.closesAtLocal}
              onAttemptLimit={props.onAttemptLimit}
              onOpensAtLocal={props.onOpensAtLocal}
              onClosesAtLocal={props.onClosesAtLocal}
            />
            <label className="arcade-lock-toggle">
              <input
                type="checkbox"
                checked={props.isLocked}
                disabled={props.busy}
                onChange={event => props.onIsLocked(event.target.checked)}
              />
              <span>Kunci akses tantangan sementara (tahan percobaan baru siswa)</span>
            </label>
            {props.remote && (hasRestrictions || props.onDuplicatePublic) && (
              <div className="ar-access-presets">
                {hasRestrictions && (
                  <button type="button" className="studio-button" disabled={props.busy} onClick={openUnlockPublic}>
                    <Icon name="users" />
                    Buka bebas untuk umum
                  </button>
                )}
                {props.onDuplicatePublic && (
                  <button type="button" className="studio-button" disabled={props.busy} onClick={props.onDuplicatePublic}>
                    <Icon name="layers" />
                    Duplikasi jadi paket umum baru
                  </button>
                )}
              </div>
            )}
            {unlockHint && props.remote && (
              <p className="studio-notice" role="status">
                Disiapkan terbuka di lobby publik tanpa batas &amp; jadwal. Unduh{' '}
                <a href={arcadeReportPath(props.remote.id)}>laporan Excel</a> terlebih dahulu bila nilai lama ingin
                dibekukan, lalu klik <strong>Simpan</strong>.
              </p>
            )}
          </section>
          <ArcadeFlowFields draft={draft} onChange={onChange} />
        </div>
        <ArcadeCoverEditor value={draft.cover} title={draft.title} count={questionCount} disabled={props.busy} onBusy={props.onCoverBusy} onChange={cover => onChange({ ...draft, cover })} />
      </div>}
      {step === 'questions' && (bankQuotas
        ? <section className="arcade-editor-card">
            <h3>Soal dari Bank Soal</h3>
            <ArcadeBankFields quotas={bankQuotas} onChange={question_banks => onChange({ ...draft, question_banks })} />
          </section>
        : <ArcadeQuestionWorkspace draft={draft} onChange={onChange} selectedId={props.selectedId} onSelect={onSelect} update={props.update} move={props.move} remove={props.remove} busy={props.busy} onAudioBusy={props.onAudioBusy} onPreview={props.onPreview} onPhonePreview={props.onPhonePreview} />
      )}
      {step === 'review' && <div className="arcade-review-layout">
        <section className="arcade-editor-card arcade-review-summary"><div className="arcade-review-cover"><ArcadeCoverArt cover={draft.cover ?? { preset: 'controller' }} /></div><h3>{draft.title || 'Paket tanpa nama'}</h3><p>{draft.description || 'Belum ada deskripsi.'}</p><dl><div><dt>Mata pelajaran</dt><dd>{props.subject || 'Belum diisi'}</dd></div><div><dt>Isi tantangan</dt><dd>{questionCount} soal · {bankQuotas ? bankQuotas.length + ' Bank Soal' : new Set(draft.questions.map(item => item.type)).size + ' jenis game'}</dd></div><div><dt>Mode permainan</dt><dd>{FLOW_LABELS[draft.flow?.mode ?? 'learn']}{draft.flow?.shuffleQuestions ? ' · Urutan soal acak' : ''}</dd></div><div><dt>Akses tantangan</dt><dd>{props.visibility === 'public' ? 'Tampil di lobby publik' : props.visibility === 'private' ? 'Pribadi' : 'Melalui tautan'}{props.isLocked ? ' · Dikunci sementara' : ''}</dd></div><div><dt>Batas percobaan</dt><dd>{props.attemptLimit != null ? `Maksimal ${props.attemptLimit}× per akun` : 'Tidak dibatasi'}</dd></div><div><dt>Jadwal pengerjaan</dt><dd>{scheduleSummary}</dd></div></dl><button type="button" className="studio-button" onClick={() => changeStep('information')}>Edit informasi game</button></section>
        <div className="arcade-review-main">
          <section className="arcade-editor-card"><h3>{problem ? 'Ada isian yang perlu diperiksa' : 'Paket siap ditinjau'}</h3><p className="studio-help">{problem || 'Coba pratinjau untuk memeriksa permainan, lalu simpan perubahanmu.'}</p>{problem && <button type="button" className="studio-button" onClick={() => props.onProblem(new Error(problem), 'Periksa isi paket.')}>Perbaiki isian</button>}{bankQuotas ? <button type="button" className="studio-button" onClick={() => changeStep('questions')}>Edit sumber soal</button> : <ol className="arcade-review-questions">{draft.questions.map((item, index) => <li key={item.id}><button type="button" onClick={() => onSelect(item.id)}><span>{index + 1}. {item.title || 'Soal tanpa judul'}</span><small>{QUESTION_LABELS[item.type]}<Icon name="chevronRight" /></small></button></li>)}</ol>}</section>
          <section className="arcade-editor-card"><h3>{props.remote?.published_version ? `Versi terbit: ${props.remote.published_version}` : 'Terbitkan tantangan'}</h3><p className="studio-help">{props.remote ? 'Simpan perubahan paket, lalu terbitkan versi baru. Pratinjau selalu berupa latihan.' : 'Simpan ke akun untuk menerbitkan dan membagikan tantangan. Draf latihan tersimpan di browser ini.'}</p><details className="studio-inline-help"><summary>Aturan peringkat</summary><p>Ketepatan menentukan peringkat, lalu waktu aktif hingga milidetik untuk skor seri. Terbitkan ulang paket lama untuk memakai aturan ini. Rekor versi sebelumnya tetap tersimpan.</p></details>{props.remote?.published_version && props.remote.status === 'published' && <><a className="studio-button" href={arcadeChallengePath(props.remote.id, props.remote.short_code)}>Buka tantangan & leaderboard</a><div className="studio-field"><label htmlFor="arcade-share">Tautan tantangan</label><input id="arcade-share" readOnly value={new URL(arcadeChallengePath(props.remote.id, props.remote.short_code), window.location.origin).href} onFocus={event => event.target.select()} /></div></>}</section>
        </div>
      </div>}
    </div>
    <nav className="arcade-step-navigation" aria-label="Pindah tahap editor"><span>{stepIndex + 1} / 3</span><div>{stepIndex > 0 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex - 1].id)}><Icon name="arrowLeft" />Kembali</button>}{stepIndex < STEPS.length - 1 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex + 1].id)}>{step === 'information' ? 'Lanjut ke soal' : 'Tinjau paket'}<Icon name="arrowRight" /></button>}</div></nav>
  </>
}
