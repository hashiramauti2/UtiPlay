import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react'
import { QUESTION_LABELS } from '../games/arcade/engine'
import { ASSESSMENT_REVIEW_LABELS, DEFAULT_ARCADE_FLOW, FLOW_LABELS, normalizeAssessmentReview } from '../games/arcade/content'
import { formatScheduleDate } from '../games/arcade/access-schedule'
import { arenaDuration } from '../games/arcade/arena'
import { coverStyle } from '../games/arcade/covers'
import { ARCADE_VISIBILITY_LABELS, arcadeAssessmentsPath, arcadeChallengePath, arcadeReportPath, type ArcadeCloudPack, type ArcadePublishAction, type ArcadeVisibility } from '../services/arcade-api'
import { GameDialog } from '../games/shared/GameDialog'
import { Icon } from '../ui/Icon'
import { ArcadeCoverArt } from '../games/arcade/ArcadeCoverArt'
import { fridayPrizeHours, nextFridayPrizeDate } from '../games/arcade/access-schedule'
import { ArcadeBankFields } from './ArcadeBankFields'
import { ArcadeAccessFields, ArcadeVisibilityField } from './ArcadeAccessFields'
import { ArcadeCoverEditor } from './ArcadeCoverEditor'
import { StudioArchiveActions } from './StudioArchiveActions'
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
  move: (index: number, delta: number) => void; archiveQuestion: (id: string) => void
  subject: string; onSubject: (subject: string) => void
  visibility: ArcadeVisibility; onVisibility: (visibility: ArcadeVisibility) => void
  attemptLimit: number | null; onAttemptLimit: (value: number | null) => void
  opensAtLocal: string; onOpensAtLocal: (value: string) => void
  closesAtLocal: string; onClosesAtLocal: (value: string) => void
  fridayPrizeDate: string | null; onFridayPrizeDate: (value: string | null) => void
  isLocked: boolean; onIsLocked: (value: boolean) => void
  onDuplicatePublic?: () => void
  remote: ArcadeCloudPack | null; busy: boolean
  publishDisabled: boolean; onPublish: (action: ArcadePublishAction) => void
  feedback: ReactNode
  onCoverBusy: (busy: boolean) => void; onAudioBusy: (busy: boolean) => void
  onProblem: (problem: unknown, fallback: string) => void
  onPreview: (id: string) => void
  onPhonePreview: (id: string) => void
}

export function ArcadeEditorWorkspace(props: Props) {
  const { draft, onChange, step, onStep, onSelect } = props
  const [showQuestionArchive, setShowQuestionArchive] = useState(false)
  const archivedQuestions = draft.archived_questions ?? []
  const [unlockHint, setUnlockHint] = useState(false)
  const [infoDialog, setInfoDialog] = useState<'flow' | 'access' | 'cover' | null>(null)
  const bankQuotas = draft.question_banks
  const questionCount = bankQuotas ? arcadeBankTotal(bankQuotas) : draft.questions.length
  const flow = draft.flow ?? { ...DEFAULT_ARCADE_FLOW, mode: 'learn' as const }
  const isAssessment = flow.mode === 'assessment'
  const assessment = draft.assessment ?? null
  const standalone = isAssessment && assessment?.standalone_remedial === true
  const sharePath = isAssessment ? arcadeAssessmentsPath() : arcadeChallengePath(props.remote?.id ?? draft.id, props.remote?.short_code)
  const shareLabel = isAssessment ? 'Buka Asesmen Saya' : 'Buka tantangan & leaderboard'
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
  const prizeDate = flow.mode === 'sprint' ? props.fridayPrizeDate : null
  const scheduleSummary = prizeDate ? fridayPrizeHours(prizeDate) : !props.opensAtLocal && !props.closesAtLocal
      ? 'Selalu terbuka'
      : [
          props.opensAtLocal ? `Buka ${formatScheduleDate(new Date(props.opensAtLocal).toISOString(), true)}` : '',
          props.closesAtLocal ? `Tutup ${formatScheduleDate(new Date(props.closesAtLocal).toISOString(), true)}` : '',
        ].filter(Boolean).join(' · ')
  const invalidWindow =
    !prizeDate &&
    props.opensAtLocal.trim() !== '' &&
    props.closesAtLocal.trim() !== '' &&
    new Date(props.closesAtLocal).getTime() <= new Date(props.opensAtLocal).getTime()
  const accessSummary = isAssessment
    ? `Khusus kelas · ${assessment ? assessment.classrooms.length : 0} kelas · ${props.attemptLimit != null ? `maksimal ${props.attemptLimit}× per siswa` : 'tanpa batas percobaan'} · ${scheduleSummary}${props.isLocked ? ' · Dikunci sementara' : ''}`
    : `${prizeDate ? 'Sprint berhadiah · 1 percobaan' : props.attemptLimit != null ? `Maksimal ${props.attemptLimit}× per akun` : 'Tanpa batas percobaan'} · ${scheduleSummary}${props.isLocked ? ' · Dikunci sementara' : ''}`
  const flowSummary = standalone ? `Remedial mandiri · ${assessment?.students?.length ?? 0} siswa · 3 kesempatan` : isAssessment
    ? `${FLOW_LABELS[flow.mode]}${flow.shuffleQuestions ? ' · urutan acak' : ''} · ${assessment ? assessment.classrooms.length : 0} kelas · tuntas ${assessment ? assessment.passing_score : '—'}`
    : `${FLOW_LABELS[flow.mode]}${flow.shuffleQuestions ? ' · urutan acak' : ''} · ${Number.isFinite(flow.seconds) ? arenaDuration(flow) : '—'}`
  return <>
    <div id="arcade-editor-tabs" className="arcade-editor-tabs" role="tablist" aria-label="Tahap editor Arcade">
      {STEPS.map((item, index) => <button type="button" role="tab" key={item.id} id={'arcade-tab-' + item.id} aria-controls={'arcade-panel-' + item.id} aria-selected={step === item.id} tabIndex={step === item.id ? 0 : -1} onClick={() => changeStep(item.id)} onKeyDown={event => tabKey(event, index)}><span className="arcade-step-number">{index + 1}</span><span>{item.label}</span>{item.id === 'questions' && <span className="arcade-step-count">{questionCount}</span>}</button>)}
    </div>
    {props.feedback}
    <div role="tabpanel" id={'arcade-panel-' + step} aria-labelledby={'arcade-tab-' + step} className="arcade-editor-panel">
      {step === 'information' && <div className="arcade-info-layout">
        <section className="arcade-editor-card arcade-source-bar">
          <div className="arcade-source-copy">
            <h3>Sumber soal</h3>
            <p className="studio-help">Susun sendiri atau ambil jatah dari Bank Soal yang sudah terbit.</p>
            {bankQuotas && <p className="studio-help arcade-source-note">Jatah bank diatur di tahap <strong>Soal</strong>.</p>}
          </div>
          <div className="arcade-source-switch" role="group" aria-label="Sumber soal">
            <button type="button" aria-pressed={!bankQuotas} disabled={props.busy} onClick={() => { if (bankQuotas) onChange({ ...draft, question_banks: null }) }}>Susun sendiri</button>
            <button type="button" aria-pressed={!!bankQuotas} disabled={props.busy} onClick={() => { if (!bankQuotas) onChange({ ...draft, question_banks: [], flow: { ...(draft.flow ?? { ...DEFAULT_ARCADE_FLOW, mode: 'learn' }), shuffleQuestions: true } }) }}>Bank Soal</button>
          </div>
        </section>
        <section className="arcade-editor-card arcade-identity-card">
          <div className="arcade-cover-thumb">
            <div className={`arcade-cover-thumb-preview am-challenge-${coverStyle(draft.cover ?? { preset: 'controller' }).tone}`}>
              <div className="arcade-cover-thumb-art"><ArcadeCoverArt cover={draft.cover ?? { preset: 'controller' }} /></div>
              <strong>{draft.title || 'Judul paket'}</strong>
              <span>{questionCount} soal</span>
            </div>
            <button type="button" className="studio-button arcade-cover-thumb-button" aria-haspopup="dialog" disabled={props.busy} onClick={() => setInfoDialog('cover')}><Icon name="image" />Ganti cover</button>
          </div>
          <div className="arcade-identity-fields">
            <div className="arcade-identity-heading">
              <h3>Informasi paket</h3>
              <p className="studio-help">Nama, mapel, dan deskripsi tampil di kartu tantangan.</p>
            </div>
            <div className="studio-field"><label htmlFor="arcade-pack-name">Nama paket</label><input id="arcade-pack-name" maxLength={120} minLength={3} required value={draft.title} onChange={event => onChange({ ...draft, title: event.target.value })} /></div>
            <div className="studio-field-row">
              <div className="studio-field"><label htmlFor="arcade-subject">Mata pelajaran</label><input id="arcade-subject" required maxLength={64} value={props.subject} onChange={event => props.onSubject(event.target.value)} />{!props.remote && !prizeDate && <p className="studio-help">Mapel tampil di katalog dan laporan. Akses tantangan diatur setelah paket tersimpan ke akun.</p>}</div>
              {prizeDate ? <div className="studio-field"><span>Akses</span><strong>Khusus siswa NISN</strong></div> : props.remote && <ArcadeVisibilityField id="arcade-visibility" mode={flow.mode} value={props.visibility} onChange={props.onVisibility} disabled={props.busy} />}
            </div>
            <div className="studio-field"><label htmlFor="arcade-pack-description">Deskripsi</label><textarea id="arcade-pack-description" maxLength={500} rows={3} value={draft.description} onChange={event => onChange({ ...draft, description: event.target.value })} /></div>
          </div>
        </section>
        <div className="arcade-setting-rows">
          <section className="arcade-editor-card arcade-setting-row">
            <div className="arcade-setting-copy"><h3>Alur permainan</h3><p className="arcade-setting-summary">{flowSummary}</p></div>
            <button type="button" className="studio-button" aria-haspopup="dialog" aria-label="Ubah alur permainan" disabled={props.busy} onClick={() => setInfoDialog('flow')}><Icon name="settings" />Ubah</button>
          </section>
          <section className="arcade-editor-card arcade-setting-row">
            <div className="arcade-setting-copy"><h3>Akses &amp; jadwal</h3><p className={invalidWindow ? 'arcade-setting-summary is-error' : 'arcade-setting-summary'}>{invalidWindow ? <><Icon name="alert" />Jadwal perlu diperiksa</> : accessSummary}</p></div>
            <button type="button" className="studio-button" aria-haspopup="dialog" aria-label="Ubah akses & jadwal" disabled={props.busy} onClick={() => setInfoDialog('access')}><Icon name="settings" />Ubah</button>
          </section>
        </div>
        <p className="arcade-info-footnote"><Icon name="help" />Perubahan tersimpan saat kamu menekan <strong>Simpan</strong>.</p>
      </div>}
      {step === 'questions' && <div className="studio-archive-tabs">
        <button type="button" className="studio-button" aria-haspopup="dialog" disabled={props.busy} onClick={() => setShowQuestionArchive(true)}>Arsip soal ({archivedQuestions.length})</button>
      </div>}
      {step === 'questions' && showQuestionArchive && <GameDialog title="Arsip soal Arcade" onClose={() => setShowQuestionArchive(false)}>
        <p>Simpan paket setelah memulihkan atau menghapus soal.</p>
        {!archivedQuestions.length && <p>Belum ada soal di arsip.</p>}
        <ul className="studio-pack-list">{archivedQuestions.map(question => <li className="studio-pack-card" key={question.id}>
          <div><h3>{question.title || 'Soal tanpa judul'}</h3><p>{question.prompt || QUESTION_LABELS[question.type]}</p></div>
          <StudioArchiveActions title={question.title || 'Soal tanpa judul'} archived disabled={props.busy}
            deleteMessage="akan dihapus dari arsip setelah paket disimpan."
            onArchive={async () => {
              if (bankQuotas) throw new Error('Pilih sumber soal manual sebelum memulihkan soal ini.')
              if (isAssessment && question.type !== 'multiple-choice' && question.type !== 'true-false') throw new Error('Jenis soal ini tidak didukung dalam mode Asesmen.')
              if (draft.questions.length >= 50) throw new Error('Maksimal 50 soal aktif dalam satu paket.')
              onChange({ ...draft, questions: [...draft.questions, question], archived_questions: archivedQuestions.filter(item => item.id !== question.id) })
              onSelect(question.id)
            }}
            onDelete={async () => onChange({ ...draft, archived_questions: archivedQuestions.filter(item => item.id !== question.id) })} />
        </li>)}</ul>
      </GameDialog>}
      {step === 'questions' && (bankQuotas
        ? <section className="arcade-editor-card">
            <h3>Soal dari Bank Soal</h3>
            <ArcadeBankFields quotas={bankQuotas} onChange={question_banks => onChange({ ...draft, question_banks })} />
          </section>
        : <ArcadeQuestionWorkspace draft={draft} onChange={onChange} selectedId={props.selectedId} onSelect={onSelect} update={props.update} move={props.move} archiveQuestion={props.archiveQuestion} busy={props.busy} onAudioBusy={props.onAudioBusy} onPreview={props.onPreview} onPhonePreview={props.onPhonePreview} />
      )}
      {step === 'review' && <div className="arcade-review-layout">
        <section className="arcade-editor-card arcade-review-summary"><div className="arcade-review-cover"><ArcadeCoverArt cover={draft.cover ?? { preset: 'controller' }} /></div><h3>{draft.title || 'Paket tanpa nama'}</h3><p>{draft.description || 'Belum ada deskripsi.'}</p><dl><div><dt>Mata pelajaran</dt><dd>{props.subject || 'Belum diisi'}</dd></div><div><dt>Isi tantangan</dt><dd>{questionCount} soal · {bankQuotas ? bankQuotas.length + ' Bank Soal' : new Set(draft.questions.map(item => item.type)).size + ' jenis game'}</dd></div><div><dt>Mode permainan</dt><dd>{standalone ? 'Remedial mandiri' : FLOW_LABELS[draft.flow?.mode ?? 'learn']}{draft.flow?.shuffleQuestions ? ' · Urutan soal acak' : ''}</dd></div><div><dt>Akses tantangan</dt><dd>{isAssessment ? 'Khusus kelas peserta Asesmen' : prizeDate ? 'Khusus siswa (login NISN)' : ARCADE_VISIBILITY_LABELS[props.visibility]}{props.isLocked ? ' · Dikunci sementara' : ''}</dd></div>{isAssessment && <><div><dt>Kelas peserta</dt><dd>{assessment ? assessment.classrooms.map(classroom => classroom.name).join(', ') || 'Belum dipilih' : 'Belum diatur'}</dd></div><div><dt>Nilai ketuntasan</dt><dd>{assessment ? assessment.passing_score : '—'}</dd></div><div><dt>Pembahasan</dt><dd>{ASSESSMENT_REVIEW_LABELS[normalizeAssessmentReview(assessment?.review)]}</dd></div></>}<div><dt>Batas percobaan</dt><dd>{prizeDate ? '1× per siswa' : standalone ? '3× per siswa' : props.attemptLimit != null ? `Maksimal ${props.attemptLimit}× per ${isAssessment ? 'siswa' : 'akun'}` : 'Tidak dibatasi'}</dd></div><div><dt>Jadwal pengerjaan</dt><dd>{scheduleSummary}</dd></div></dl><button type="button" className="studio-button" onClick={() => changeStep('information')}>Edit informasi game</button></section>
        <div className="arcade-review-main">
          <section className="arcade-editor-card"><h3>{problem ? 'Ada isian yang perlu diperiksa' : 'Paket siap ditinjau'}</h3><p className="studio-help">{problem || 'Coba pratinjau untuk memeriksa permainan, lalu simpan perubahanmu.'}</p>{problem && <button type="button" className="studio-button" onClick={() => props.onProblem(new Error(problem), 'Periksa isi paket.')}>Perbaiki isian</button>}{bankQuotas ? <><button type="button" className="studio-button" onClick={() => changeStep('questions')}>Edit sumber soal</button>{isAssessment && (assessment?.bank_draw?.length ? <><h4 className="arcade-assessment-draw-heading">Set soal yang akan dibekukan</h4><ol className="arcade-assessment-draw">{assessment.bank_draw.map((item, index) => <li key={item.id}><span>{index + 1}. {item.title || 'Soal tanpa judul'}</span><small>{QUESTION_LABELS[item.type]}</small></li>)}</ol></> : <p className="studio-help" role="status">Menyiapkan set soal tinjauan…</p>)}</> : <ol className="arcade-review-questions">{draft.questions.map((item, index) => <li key={item.id}><button type="button" onClick={() => onSelect(item.id)}><span>{index + 1}. {item.title || 'Soal tanpa judul'}</span><small>{QUESTION_LABELS[item.type]}<Icon name="chevronRight" /></small></button></li>)}</ol>}</section>
          <section className="arcade-editor-card">
            <h3>{props.remote?.published_version ? `Versi terbit ${props.remote.published_version}` : 'Terbitkan tantangan'}</h3>
            <p className="studio-help">{prizeDate
              ? (props.remote?.published_version ? 'Versi lomba sudah dikunci. Buat paket baru untuk Jumat berikutnya.' : 'Terbitkan paket ini agar siswa bisa membukanya sesuai jadwal.')
              : props.remote
              ? props.remote.can_publish_correction
                ? 'Simpan draf dulu. Untuk typo atau pembahasan, terbitkan koreksi agar versi dan rekor siswa tetap sama. Untuk set soal atau aturan baru, terbitkan versi baru.'
                : 'Simpan perubahan paket, lalu terbitkan tantangan.'
              : 'Simpan ke akun untuk menerbitkan dan membagikan tantangan. Draf latihan tersimpan di browser ini.'}</p>
            {!prizeDate && props.remote?.can_publish_correction && !isAssessment && (
              <button type="button" className="studio-button studio-button-primary" disabled={props.publishDisabled}
                onClick={() => props.onPublish('correction')}>Terbitkan koreksi</button>
            )}
            {!prizeDate && props.remote?.previous_leaderboard_version != null && !isAssessment && (
              <details className="studio-inline-help">
                <summary>Peringkat versi sebelumnya</summary>
                <p>Gabungkan rekor v{props.remote.previous_leaderboard_version} dan v{props.remote.published_version} jika keduanya memakai soal dan tingkat kesulitan yang setara. Kartu akan menampilkan satu rekor terbaik per siswa.</p>
                <button type="button" className="studio-button" disabled={props.publishDisabled}
                  onClick={() => props.onPublish('merge_previous')}>Gabungkan peringkat</button>
              </details>
            )}
            <details className="studio-inline-help"><summary>Aturan peringkat</summary><p>Ketepatan menentukan peringkat. Jika poin sama, waktu aktif tercepat unggul.</p></details>
            {props.remote?.published_version && props.remote.status === 'published' && <>
              <a className="studio-button" href={sharePath}>{shareLabel}</a>
              {isAssessment && <p className="studio-help">Tautan membuka Asesmen Saya. Siswa diarahkan login UtiClass lalu kembali ke daftar asesmen kelasnya.</p>}
              <div className="studio-field"><label htmlFor="arcade-share">{isAssessment ? 'Tautan Asesmen' : 'Tautan tantangan'}</label><input id="arcade-share" readOnly value={new URL(sharePath, window.location.origin).href} onFocus={event => event.target.select()} /></div>
            </>}
          </section>
        </div>
      </div>}
    </div>
    {infoDialog === 'flow' && <GameDialog
      title="Atur alur permainan"
      onClose={() => setInfoDialog(null)}
      footer={<div className="arcade-info-dialog-footer is-single"><button type="button" className="studio-button studio-button-primary" onClick={() => setInfoDialog(null)}>Selesai</button></div>}
    >
      <div className="arcade-editor arcade-info-dialog arcade-flow-dialog">
        <ArcadeFlowFields draft={draft} onChange={onChange} showLegend={false} disabled={props.busy} published={!!props.remote?.published_version} />
      </div>
    </GameDialog>}
    {infoDialog === 'access' && <GameDialog
      title="Atur akses & jadwal"
      onClose={() => setInfoDialog(null)}
      footer={<div className="arcade-info-dialog-footer">
        <div className="arcade-info-dialog-presets">
          {props.remote && hasRestrictions && !isAssessment && !prizeDate && <button type="button" className="studio-button" disabled={props.busy} onClick={openUnlockPublic}><Icon name="users" />Buka bebas untuk umum</button>}
          {props.remote && props.onDuplicatePublic && !isAssessment && <button type="button" className="studio-button" disabled={props.busy} onClick={() => { setInfoDialog(null); props.onDuplicatePublic?.() }}><Icon name="layers" />Duplikasi jadi paket umum baru</button>}
        </div>
        <button type="button" className="studio-button studio-button-primary" onClick={() => setInfoDialog(null)}>Selesai</button>
      </div>}
    >
      <div className="arcade-editor arcade-info-dialog arcade-access-dialog">
        <p className={invalidWindow ? 'arcade-dialog-summary is-error' : 'arcade-dialog-summary'}>{invalidWindow ? <><Icon name="alert" />Jadwal perlu diperiksa sebelum disimpan.</> : accessSummary}</p>
        <fieldset className="arcade-dialog-fieldset" disabled={props.busy}>
          {flow.mode === 'sprint' && (!props.remote?.published_version || prizeDate) && <div className="studio-field">
            <label className="arcade-lock-toggle">
              <input type="checkbox" checked={prizeDate !== null} disabled={!!props.remote?.published_version} onChange={event => props.onFridayPrizeDate(event.target.checked ? nextFridayPrizeDate() : null)} />
              <span>Sprint Jumat berhadiah DANA Kaget</span>
            </label>
            {prizeDate && <>
              <label>Tanggal Jumat <input type="date" value={prizeDate} disabled={!!props.remote?.published_version} onChange={event => props.onFridayPrizeDate(event.target.value || nextFridayPrizeDate())} /></label>
              <p className="studio-help">13.00–22.00 WITA · Khusus akun siswa NISN · 1 percobaan resmi. Tautan hadiah diisi setelah Sprint tutup.</p>
            </>}
          </div>}
          {!prizeDate && <ArcadeAccessFields
            idPrefix="editor-access"
            attemptLimit={props.attemptLimit}
            fixedAttemptLimit={standalone ? 3 : undefined}
            opensAtLocal={props.opensAtLocal}
            closesAtLocal={props.closesAtLocal}
            onAttemptLimit={props.onAttemptLimit}
            onOpensAtLocal={props.onOpensAtLocal}
            onClosesAtLocal={props.onClosesAtLocal}
          />}
          <label className="arcade-lock-toggle">
            <input
              type="checkbox"
              checked={props.isLocked}
              disabled={props.busy}
              onChange={event => props.onIsLocked(event.target.checked)}
            />
            <span>Kunci akses tantangan sementara (tahan percobaan baru siswa)</span>
          </label>
        </fieldset>
        {!prizeDate && <details className="studio-inline-help">
          <summary>Cara kerja batas &amp; jadwal</summary>
          <p>{props.remote ? 'Perubahan batas dan jadwal langsung berlaku saat disimpan ke akun tanpa membuat versi leaderboard baru.' : 'Pengaturan ini aktif setelah paket disimpan ke akun & diterbitkan.'} Batas berlaku per paket lintas versi terbit. Klik batal sebelum soal ke-1 tidak memakai kuota; sesi yang dihentikan paksa atau kedaluwarsa sesudah soal dibuka tetap terhitung.</p>
        </details>}
        {unlockHint && props.remote && (
          <p className="studio-notice" role="status">
            Disiapkan terbuka di lobby publik tanpa batas &amp; jadwal. Unduh{' '}
            <a href={arcadeReportPath(props.remote.id)}>laporan Excel</a> terlebih dahulu bila nilai lama ingin
            dibekukan, lalu klik <strong>Simpan</strong>.
          </p>
        )}
      </div>
    </GameDialog>}
    {infoDialog === 'cover' && <GameDialog
      title="Cover paket"
      onClose={() => setInfoDialog(null)}
      footer={<div className="arcade-info-dialog-footer is-single"><button type="button" className="studio-button studio-button-primary" onClick={() => setInfoDialog(null)}>Selesai</button></div>}
    >
      <div className="arcade-editor arcade-info-dialog arcade-cover-dialog">
        <ArcadeCoverEditor value={draft.cover} title={draft.title} count={questionCount} disabled={props.busy} onBusy={props.onCoverBusy} onChange={cover => onChange({ ...draft, cover })} />
      </div>
    </GameDialog>}
    <nav className="arcade-step-navigation" aria-label="Pindah tahap editor"><span>{stepIndex + 1} / 3</span><div>{stepIndex > 0 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex - 1].id)}><Icon name="arrowLeft" />Kembali</button>}{stepIndex < STEPS.length - 1 && <button type="button" className="studio-button" onClick={() => changeStep(STEPS[stepIndex + 1].id)}>{step === 'information' ? 'Lanjut ke soal' : 'Tinjau paket'}<Icon name="arrowRight" /></button>}</div></nav>
  </>
}
