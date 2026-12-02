import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { GameDialog } from '../games/shared/GameDialog'
import { Icon } from '../ui/Icon'
import { ArcadeQuestionFields } from './ArcadeQuestionFields'
import { ArcadeQuestionProperties } from './ArcadeQuestionProperties'
import { ArcadeQuestionPalette } from './ArcadeQuestionPalette'
import { ARCADE_EDITOR_TYPES } from './arcade-editor-types'
import { newArcadeQuestion, packOf, type ArcadeDraft, type ArcadeQuestionDraft } from './arcade-draft'

type Props = {
  draft: ArcadeDraft; onChange: (draft: ArcadeDraft) => void
  selectedId: string; onSelect: (id: string) => void
  update: (id: string, values: Partial<ArcadeQuestionDraft>) => void
  move: (index: number, delta: number) => void; remove: (id: string) => Promise<void>
  busy: boolean; onAudioBusy: (busy: boolean) => void; onPreview: (id: string) => void; onPhonePreview?: (id: string) => void
}

function subscribeViewport(listener: () => void) {
  const media = window.matchMedia('(min-width: 1101px)')
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
const wideViewport = () => window.matchMedia('(min-width: 1101px)').matches

function questionProblem(question: ArcadeQuestionDraft) {
  try { packOf({ id: 'editor-check', revision: 1, title: 'Periksa soal', description: '', questions: [question] }); return '' }
  catch (error) { return error instanceof Error ? error.message.replace(/^Periksa soal 1:\s*/, '') : 'Periksa isian soal.' }
}
function questionSummary(q: ArcadeQuestionDraft) {
  if (['multiple-choice', 'true-false', 'image-quiz', 'audio-quiz'].includes(q.type)) return q.prompt
  if (q.type === 'word-search') return q.words.replace(/\n/g, ' · ')
  if (q.type === 'memory' || q.type === 'matching') return q.pairs.replace(/\|/g, ' ↔ ').replace(/\n/g, ' · ')
  if (q.type === 'grouping') return q.groups.replace(/\|/g, ': ').replace(/\n/g, ' · ')
  return q.sentence.replace(/\*/g, '')
}

export function ArcadeQuestionWorkspace({ draft, onChange, selectedId, onSelect, update, move, remove, busy, onAudioBusy, onPreview, onPhonePreview }: Props) {
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const wide = useSyncExternalStore(subscribeViewport, wideViewport)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const selectedIndex = Math.max(0, draft.questions.findIndex(q => q.id === selectedId))
  const q = draft.questions[selectedIndex]
  const issues = useMemo(() => draft.questions.map(questionProblem), [draft.questions])
  const query = search.trim().toLocaleLowerCase('id')
  const filtered = draft.questions.map((question, index) => ({ question, index })).filter(({ question }) => !query || `${question.title} ${questionSummary(question)} ${QUESTION_LABELS[question.type]}`.toLocaleLowerCase('id').includes(query))
  useEffect(() => { selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [q?.id])
  const add = (type: QuestionType) => {
    if (busy || draft.questions.length >= 50) return
    const next = { ...newArcadeQuestion(type), title: `Tantangan ${draft.questions.length + 1}` }
    onChange({ ...draft, questions: [...draft.questions, next] })
    setSearch(''); setAdding(false); onSelect(next.id)
  }
  if (!q) return <section className="arcade-question-empty" aria-label="Kanvas soal Arcade">
    <Icon name="spark" />
    <h3>Belum ada soal</h3>
    <p>Pilih jenis permainan, lalu tulis soalmu sendiri.</p>
    <button id="arcade-first-question" type="button" className="studio-button studio-button-primary" aria-label="Tambah soal" aria-haspopup="dialog" disabled={busy} onClick={() => setAdding(true)}><Icon name="plus" />Tambah soal</button>
    {adding && <ArcadeQuestionPalette disabled={busy} onClose={() => setAdding(false)} onAdd={add} />}
  </section>
  const change = (values: Partial<ArcadeQuestionDraft>) => update(q.id, values)
  const duplicate = () => {
    if (busy || draft.questions.length >= 50) return
    const id = crypto.randomUUID()
    onChange({ ...draft, questions: [...draft.questions.slice(0, selectedIndex + 1), { ...q, id }, ...draft.questions.slice(selectedIndex + 1)] })
    setSearch(''); onSelect(id)
  }
  const properties = <fieldset className="arcade-properties-fields" disabled={busy}>
    <legend className="arcade-editor-sr-only">Pengaturan soal {selectedIndex + 1}</legend>
    <ArcadeQuestionProperties q={q} index={selectedIndex} flow={draft.flow} update={change} />
    <div className="arcade-question-tools"><button type="button" className="studio-button" disabled={draft.questions.length >= 50} aria-label={`Gandakan soal ${selectedIndex + 1}`} onClick={duplicate}><Icon name="layers" />Gandakan soal</button><div><button type="button" className="studio-button" disabled={selectedIndex === 0} aria-label={`Naikkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, -1)}><Icon name="arrowLeft" />Naik</button><button type="button" className="studio-button" disabled={selectedIndex === draft.questions.length - 1} aria-label={`Turunkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, 1)}><Icon name="arrowRight" />Turun</button></div><button type="button" className="studio-button arcade-delete-question" aria-label={`Hapus soal ${selectedIndex + 1}`} onClick={() => { setPropertiesOpen(false); void remove(q.id) }}><Icon name="close" />Hapus soal</button></div>
  </fieldset>
  return <div className="arcade-question-workspace">
    <aside className="arcade-question-sidebar" aria-label="Koleksi soal Arcade">
      <div className="arcade-question-list-heading"><div><span className="arcade-editor-eyebrow">KOLEKSI SOAL</span><h3>Soal <span>{draft.questions.length}/50</span></h3></div><Icon name="layers" /></div>
      <div className="arcade-rail-search"><Icon name="search" /><input aria-label="Cari soal Arcade" placeholder="Cari soal…" value={search} onChange={event => setSearch(event.target.value)} /></div>
      <nav className="studio-question-picker" aria-label="Daftar soal Arcade"><ol>{filtered.map(({ question: item, index }) => <li key={item.id}><button type="button" ref={item.id === q.id ? selectedButton : undefined} aria-label={`Buka soal ${index + 1} · ${QUESTION_LABELS[item.type]}`} aria-current={item.id === q.id ? 'step' : undefined} disabled={busy} onClick={() => onSelect(item.id)}>
        <span className="arcade-mini-top"><strong>{index + 1}</strong><span>{QUESTION_LABELS[item.type]}</span>{issues[index] && <Icon name="alert" />}</span>
        <span className="arcade-mini-body"><span className={'arcade-mini-icon arcade-type-' + item.type}><Icon name={ARCADE_EDITOR_TYPES[item.type].icon} /></span><span>{questionSummary(item) || 'Isi tantanganmu…'}</span></span>
        <span className="arcade-mini-title">{item.title || 'Soal tanpa judul'}</span>
        <span className="arcade-mini-foot"><span><Icon name="clock" />{!draft.flow || draft.flow.mode === 'learn' ? `${item.seconds || '—'} dtk` : draft.flow.mode === 'sprint' ? 'Sprint' : 'Per Babak'}</span><span>{issues[index] ? 'Periksa isian' : 'Siap'}</span></span>
      </button></li>)}</ol></nav>
      {!filtered.length && <p className="arcade-rail-empty">Tidak ada soal yang cocok.</p>}
      <button type="button" className="studio-button studio-button-primary arcade-add-question" aria-label="Tambah soal" aria-haspopup="dialog" disabled={busy || draft.questions.length >= 50} onClick={() => setAdding(true)}><Icon name="plus" /><span>Tambah soal</span></button>
    </aside>
    <section className="arcade-question-main" aria-label="Kanvas soal Arcade">
      <div className="arcade-question-toolbar"><div><span className="arcade-editor-eyebrow">RUANG KREASIMU</span><h3>Soal {selectedIndex + 1}</h3></div><div className="arcade-canvas-actions"><select aria-label="Lompat ke soal Arcade" value={q.id} disabled={busy} onChange={event => onSelect(event.target.value)}>{draft.questions.map((question, index) => <option key={question.id} value={question.id}>Soal {index + 1}</option>)}</select><button type="button" className="studio-button" aria-label="Soal sebelumnya" disabled={busy || selectedIndex === 0} onClick={() => onSelect(draft.questions[selectedIndex - 1].id)}><Icon name="arrowLeft" /></button><button type="button" className="studio-button" aria-label="Soal berikutnya" disabled={busy || selectedIndex === draft.questions.length - 1} onClick={() => onSelect(draft.questions[selectedIndex + 1].id)}><Icon name="arrowRight" /></button><button type="button" className="studio-button arcade-properties-toggle" aria-label="Properti soal" aria-haspopup="dialog" disabled={busy} onClick={() => setPropertiesOpen(true)}><Icon name="settings" /><span>Properti soal</span></button></div></div>
      <div className="arcade-canvas-scroll">
        <fieldset className="am-editor-question arcade-question-canvas" id="arcade-question-editor" tabIndex={-1} disabled={busy}>
          <legend className="arcade-editor-sr-only">Isi soal {selectedIndex + 1}</legend>
          <div className="arcade-canvas-meta"><span><Icon name={ARCADE_EDITOR_TYPES[q.type].icon} />{QUESTION_LABELS[q.type]}</span><div className="arcade-canvas-preview-actions">{onPhonePreview && <button id="arcade-question-phone-preview" type="button" className="studio-button" aria-label="Pratinjau soal ini di HP" onClick={() => onPhonePreview(q.id)} disabled={busy}><Icon name="smartphone" /><span>Coba di HP</span></button>}<button id="arcade-question-preview" type="button" className="studio-button" aria-label="Pratinjau soal ini" onClick={() => onPreview(q.id)} disabled={busy}><Icon name="play" /><span>Coba soal</span></button></div></div>
          {ARCADE_EDITOR_TYPES[q.type].family === 'puzzle' && <p className="arcade-canvas-hint">{ARCADE_EDITOR_TYPES[q.type].hint}</p>}
          {issues[selectedIndex] && <p className="arcade-question-issue"><Icon name="alert" />{issues[selectedIndex]}</p>}
          <ArcadeQuestionFields key={q.id} q={q} index={selectedIndex} timed={!draft.flow || draft.flow.mode === 'learn'} update={change} onAudioBusy={onAudioBusy} />
        </fieldset>
      </div>
    </section>
    {wide && <aside className="arcade-question-properties" aria-label="Properti soal aktif"><div className="arcade-properties-heading"><Icon name="settings" /><h3>Properti soal</h3></div>{properties}</aside>}
    {!wide && propertiesOpen && <GameDialog title="Properti soal" onClose={() => setPropertiesOpen(false)}><div className="arcade-editor arcade-properties-dialog">{properties}</div></GameDialog>}
    {adding && <ArcadeQuestionPalette disabled={busy || draft.questions.length >= 50} onClose={() => setAdding(false)} onAdd={add} />}
  </div>
}
