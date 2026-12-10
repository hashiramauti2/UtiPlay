import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react'
import { QUESTION_LABELS, type QuestionType } from '../games/arcade/engine'
import { ASSESSMENT_QUESTION_TYPES } from '../games/arcade/content'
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
  move: (index: number, delta: number) => void; archiveQuestion: (id: string) => void
  busy: boolean; onAudioBusy: (busy: boolean) => void; onPreview: (id: string) => void; onPhonePreview?: (id: string) => void
}

const phoneQuery = '(max-width: 700px)'
const wideQuery = '(min-width: 1101px)'

function subscribeViewport(listener: () => void) {
  const queries = [window.matchMedia(phoneQuery), window.matchMedia(wideQuery)]
  for (const query of queries) query.addEventListener('change', listener)
  return () => { for (const query of queries) query.removeEventListener('change', listener) }
}

function viewportMode() {
  if (window.matchMedia(phoneQuery).matches) return 'phone'
  return window.matchMedia(wideQuery).matches ? 'wide' : 'medium'
}

function questionProblem(question: ArcadeQuestionDraft) {
  try { packOf({ id: 'editor-check', revision: 1, title: 'Periksa soal', description: '', questions: [question] }); return '' }
  catch (error) { return error instanceof Error ? error.message.replace(/^Periksa soal 1:\s*/, '') : 'Periksa isian soal.' }
}
export function ArcadeQuestionWorkspace({ draft, onChange, selectedId, onSelect, update, move, archiveQuestion, busy, onAudioBusy, onPreview, onPhonePreview }: Props) {
  const [adding, setAdding] = useState(false)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const viewport = useSyncExternalStore(subscribeViewport, viewportMode)
  const drawer = useRef<HTMLDialogElement>(null)
  const dockTrigger = useRef<HTMLButtonElement>(null)
  const pullStart = useRef<{ x: number; y: number } | null>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const canvasScroll = useRef<HTMLDivElement>(null)
  const selectedIndex = Math.max(0, draft.questions.findIndex(q => q.id === selectedId))
  const q = draft.questions[selectedIndex]
  const allowedTypes = draft.flow?.mode === 'assessment' ? ASSESSMENT_QUESTION_TYPES : undefined
  const issues = useMemo(() => draft.questions.map(questionProblem), [draft.questions])
  useLayoutEffect(() => {
    if (canvasScroll.current) canvasScroll.current.scrollTop = 0
    selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [q?.id])
  const add = (type: QuestionType) => {
    if (busy || draft.questions.length >= 50) return
    const next = { ...newArcadeQuestion(type), title: `Tantangan ${draft.questions.length + 1}` }
    onChange({ ...draft, questions: [...draft.questions, next] })
    setAdding(false); onSelect(next.id)
  }
  if (!q) return <section className="arcade-question-empty" aria-label="Kanvas soal Arcade">
    <Icon name="spark" />
    <h3>Belum ada soal</h3>
    <p>Pilih jenis permainan, lalu tulis soalmu sendiri.</p>
    <button id="arcade-first-question" type="button" className="studio-button studio-button-primary" aria-label="Tambah soal" aria-haspopup="dialog" disabled={busy} onClick={() => setAdding(true)}><Icon name="plus" />Tambah soal</button>
    {adding && <ArcadeQuestionPalette disabled={busy} types={allowedTypes} onClose={() => setAdding(false)} onAdd={add} />}
  </section>
  const change = (values: Partial<ArcadeQuestionDraft>) => update(q.id, values)
  const openNumbers = () => {
    if (busy || !drawer.current || drawer.current.open) return
    dockTrigger.current?.focus({ preventScroll: true })
    drawer.current.showModal()
    selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  const closeNumbers = () => drawer.current?.close()
  const startPull = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return
    pullStart.current = { x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const finishPull = (event: PointerEvent<HTMLButtonElement>, opening: boolean) => {
    if (event.pointerType !== 'touch' || !event.isPrimary || pullStart.current === null) return
    const dx = Math.abs(event.clientX - pullStart.current.x)
    const dy = event.clientY - pullStart.current.y
    pullStart.current = null
    const tap = dx < 12 && Math.abs(dy) < 12
    const pull = Math.abs(dy) > dx && (opening ? dy <= -32 : dy >= 32)
    if (tap || pull) {
      if (opening) openNumbers()
      else closeNumbers()
    }
  }
  const duplicate = () => {
    if (busy || draft.questions.length >= 50) return
    const id = crypto.randomUUID()
    onChange({ ...draft, questions: [...draft.questions.slice(0, selectedIndex + 1), { ...q, id }, ...draft.questions.slice(selectedIndex + 1)] })
    onSelect(id)
  }
  const properties = <fieldset className="arcade-properties-fields" disabled={busy}>
    <legend className="arcade-editor-sr-only">Pengaturan soal {selectedIndex + 1}</legend>
    <ArcadeQuestionProperties q={q} index={selectedIndex} flow={draft.flow} update={change} />
    <div className="arcade-question-tools"><button type="button" className="studio-button" disabled={draft.questions.length >= 50} aria-label={`Gandakan soal ${selectedIndex + 1}`} onClick={duplicate}><Icon name="layers" />Gandakan soal</button><div><button type="button" className="studio-button" disabled={selectedIndex === 0} aria-label={`Naikkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, -1)}><Icon name="arrowLeft" />Naik</button><button type="button" className="studio-button" disabled={selectedIndex === draft.questions.length - 1} aria-label={`Turunkan soal ${selectedIndex + 1}`} onClick={() => move(selectedIndex, 1)}><Icon name="arrowRight" />Turun</button></div><button type="button" className="studio-button arcade-delete-question" aria-label={`Arsipkan soal ${selectedIndex + 1}`} onClick={() => { setPropertiesOpen(false); archiveQuestion(q.id) }}><Icon name="close" />Arsipkan soal</button></div>
  </fieldset>
  const numbers = <nav className="arcade-question-numbers" aria-label="Daftar soal Arcade">
        <ol>{draft.questions.map((item, index) => {
          const current = item.id === q.id
          const complete = !issues[index]
          const label = `Buka soal ${index + 1} · ${complete ? 'Lengkap' : 'Perlu diperiksa'}`
          return <li key={item.id}><button
            type="button"
            ref={current ? selectedButton : undefined}
            aria-label={label}
            aria-current={current ? 'step' : undefined}
            title={item.title ? `${label} · ${item.title}` : label}
            data-complete={complete}
            disabled={busy}
            onClick={() => { closeNumbers(); onSelect(item.id) }}
          >{index + 1}</button></li>
        })}</ol>
  </nav>
  const legend = <div className="arcade-question-legend">
    <span><i data-complete="true" aria-hidden="true" />Lengkap</span>
    <span><i data-complete="false" aria-hidden="true" />Perlu diperiksa</span>
  </div>
  const addButton = <button type="button" className="studio-button studio-button-primary arcade-add-question" aria-label="Tambah soal" aria-haspopup="dialog" disabled={busy || draft.questions.length >= 50} onClick={() => setAdding(true)}><Icon name="plus" /><span>Tambah soal</span></button>
  return <div className="arcade-question-workspace">
    {viewport === 'phone' ? <>
      <div className="arcade-question-dock">
        <button
          type="button"
          ref={dockTrigger}
          className="arcade-question-dock-trigger"
          aria-label={`Buka daftar nomor soal, soal ${selectedIndex + 1} dari ${draft.questions.length}`}
          aria-haspopup="dialog"
          aria-controls="arcade-question-sheet"
          disabled={busy}
          onClick={openNumbers}
          onPointerDown={startPull}
          onPointerCancel={() => { pullStart.current = null }}
          onPointerUp={event => finishPull(event, true)}
        >
          <Icon name="grid" />
          <span>Nomor soal</span>
          <span className="arcade-question-dock-count" data-complete={!issues[selectedIndex]}>{selectedIndex + 1} / {draft.questions.length}</span>
          <Icon name="chevronDown" className="arcade-question-dock-arrow" />
        </button>
        {addButton}
      </div>
      <dialog ref={drawer} className="arcade-question-sheet" id="arcade-question-sheet" aria-labelledby="arcade-question-sheet-title" onClick={event => { if (event.target === event.currentTarget) closeNumbers() }}>
        <div className="arcade-question-sheet-inner">
          <button
            type="button"
            className="arcade-question-sheet-handle"
            aria-label="Tutup daftar nomor soal"
            onClick={closeNumbers}
            onPointerDown={startPull}
            onPointerCancel={() => { pullStart.current = null }}
            onPointerUp={event => finishPull(event, false)}
          ><Icon name="chevronDown" /></button>
          <h3 id="arcade-question-sheet-title">Nomor soal</h3>
          {numbers}
          {legend}
        </div>
      </dialog>
    </> : <aside className="arcade-question-sidebar" aria-label="Koleksi soal Arcade">
      <div className="arcade-question-list-heading"><h3>Soal <span>{draft.questions.length}/50</span></h3></div>
      {numbers}
      <div className="arcade-question-sidebar-footer">{legend}{addButton}</div>
    </aside>}
    <section className="arcade-question-main" aria-label="Kanvas soal Arcade">
      <div className="arcade-question-toolbar">
        <div className="arcade-question-heading">
          <h3>Soal {selectedIndex + 1}</h3>
          <span className="arcade-question-type"><Icon name={ARCADE_EDITOR_TYPES[q.type].icon} /><span>{QUESTION_LABELS[q.type]}</span></span>
        </div>
        <div className="arcade-canvas-actions">
          <button type="button" className="studio-button" aria-label="Soal sebelumnya" title="Soal sebelumnya" disabled={busy || selectedIndex === 0} onClick={() => onSelect(draft.questions[selectedIndex - 1].id)}><Icon name="arrowLeft" /></button>
          <button type="button" className="studio-button" aria-label="Soal berikutnya" title="Soal berikutnya" disabled={busy || selectedIndex === draft.questions.length - 1} onClick={() => onSelect(draft.questions[selectedIndex + 1].id)}><Icon name="arrowRight" /></button>
          <span className="arcade-canvas-divider" aria-hidden="true" />
          {onPhonePreview && <button id="arcade-question-phone-preview" type="button" className="studio-button" aria-label="Pratinjau soal ini di HP" title="Pratinjau soal ini di HP" onClick={() => onPhonePreview(q.id)} disabled={busy}><Icon name="smartphone" /></button>}
          <button id="arcade-question-preview" type="button" className="studio-button" aria-label="Pratinjau soal ini" title="Pratinjau soal ini di layar penuh" onClick={() => onPreview(q.id)} disabled={busy}><Icon name="monitor" /></button>
          <button type="button" className="studio-button arcade-properties-toggle" aria-label="Properti soal" aria-haspopup="dialog" disabled={busy} onClick={() => setPropertiesOpen(true)}><Icon name="settings" /><span>Properti soal</span></button>
        </div>
      </div>
      <div className="arcade-canvas-scroll" ref={canvasScroll}>
        <fieldset className="am-editor-question arcade-question-canvas" id="arcade-question-editor" tabIndex={-1} disabled={busy}>
          <legend className="arcade-editor-sr-only">Isi soal {selectedIndex + 1}</legend>
          {ARCADE_EDITOR_TYPES[q.type].family === 'puzzle' && <p className="arcade-canvas-hint">{ARCADE_EDITOR_TYPES[q.type].hint}</p>}
          {issues[selectedIndex] && <p className="arcade-question-issue"><Icon name="alert" />{issues[selectedIndex]}</p>}
          <ArcadeQuestionFields key={q.id} q={q} index={selectedIndex} timed={!draft.flow || draft.flow.mode === 'learn'} update={change} onAudioBusy={onAudioBusy} />
        </fieldset>
      </div>
    </section>
    {viewport === 'wide' && <aside className="arcade-question-properties" aria-label="Properti soal aktif"><div className="arcade-properties-heading"><Icon name="settings" /><h3>Properti soal</h3></div>{properties}</aside>}
    {viewport !== 'wide' && propertiesOpen && <GameDialog title="Properti soal" onClose={() => setPropertiesOpen(false)}><div className="arcade-editor arcade-properties-dialog">{properties}</div></GameDialog>}
    {adding && <ArcadeQuestionPalette disabled={busy || draft.questions.length >= 50} types={allowedTypes} onClose={() => setAdding(false)} onAdd={add} />}
  </div>
}
