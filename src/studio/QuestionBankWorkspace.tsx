import { useEffect, useRef, useState, type ReactNode } from 'react'
import { competitionMedia, type BankQuestion } from '../services/tournament-api'
import { Icon } from '../ui/Icon'
import { BANK_LIMIT, normalizeBankQuestion, validateBankQuestion } from './question-bank-import'
import { BankQuestionPreview } from './BankQuestionPreview'

type Props = {
  questions: BankQuestion[]
  selected: string
  busy: boolean
  focusRequest?: { questionId: string; field: string; request: number } | null
  children?: ReactNode
  onSelect: (id: string) => void
  onUpdate: (value: Partial<BankQuestion>) => void
  onAdd: () => void
  onDuplicate: () => void
  onMove: (direction: -1 | 1) => void
  onDelete: () => void
  onUpload: (file?: File) => Promise<void>
}

export function QuestionBankWorkspace({ questions, selected, busy, focusRequest, children, onSelect, onUpdate, onAdd, onDuplicate, onMove, onDelete, onUpload }: Props) {
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(50)
  const [properties, setProperties] = useState(false)
  const [preview, setPreview] = useState(false)
  const focusedRequest = useRef<number | null>(null)
  const selectedButton = useRef<HTMLButtonElement>(null)
  const picture = useRef<HTMLInputElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const q = questions.find(item => item.id === selected) ?? questions[0]
  const index = q ? questions.indexOf(q) : -1
  const filtered = questions.map((question, i) => ({ question, i })).filter(({ question }) => !search || `${question.prompt} ${question.topic}`.toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id')))
  const visible = filtered.slice(0, limit)
  if (q && !visible.some(item => item.question.id === q.id)) visible.push({ question: q, i: index })
  const options = q ? q.type === 'true-false' ? q.options : Array.from({ length: 4 }, (_, i) => q.options[i] ?? '') : []

  useEffect(() => { selectedButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [q?.id])

  useEffect(() => {
    if (!focusRequest || focusRequest.questionId !== q?.id || focusedRequest.current === focusRequest.request) return
    setPreview(false)
    if (!['qb-prompt', 'qb-option-0', 'qb-option-1', 'qb-option-2', 'qb-option-3'].includes(focusRequest.field)) setProperties(true)
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(focusRequest.field)
      if (field && field.getClientRects().length) { field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'center', inline: 'nearest' }); focusedRequest.current = focusRequest.request }
    })
    return () => cancelAnimationFrame(frame)
  }, [focusRequest, q?.id, properties, preview])

  useEffect(() => {
    let frame = 0
    const keepFieldVisible = () => {
      const field = document.activeElement
      if (window.innerWidth > 700 || !workspace.current?.contains(field) || !(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) || field instanceof HTMLInputElement && ['radio', 'file'].includes(field.type)) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => { if (field.isConnected) field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }) })
    }
    const element = workspace.current
    element?.addEventListener('focusin', keepFieldVisible)
    window.addEventListener('resize', keepFieldVisible)
    window.visualViewport?.addEventListener('resize', keepFieldVisible)
    return () => {
      cancelAnimationFrame(frame)
      element?.removeEventListener('focusin', keepFieldVisible)
      window.removeEventListener('resize', keepFieldVisible)
      window.visualViewport?.removeEventListener('resize', keepFieldVisible)
    }
  }, [])

  return <div className="qb-workspace" ref={workspace}>
    <aside className="qb-question-rail" aria-label="Daftar soal bank">
      <div className="qb-rail-heading"><span className="qb-eyebrow">KOLEKSI SOAL</span><h2>Soal ({questions.length}/500)</h2></div>
      <div className="qb-rail-search"><Icon name="search" /><label className="qb-sr-only" htmlFor="qb-search">Cari soal atau topik</label><input id="qb-search" placeholder="Cari soal…" value={search} onChange={e => { setSearch(e.target.value); setLimit(50) }} /></div>
      <ol className="qb-question-list">{visible.map(({ question, i }) => <li key={question.id}><button type="button" ref={q?.id === question.id ? selectedButton : undefined} className={'qb-mini-question' + (q?.id === question.id ? ' is-selected' : '')} aria-label={`Edit soal ${i + 1}: ${question.prompt || 'Soal belum diisi'}`} aria-current={q?.id === question.id ? 'true' : undefined} disabled={busy} onClick={() => onSelect(question.id)}>
        <span className="qb-mini-top"><strong>{i + 1}</strong><span>{question.type === 'true-false' ? 'Benar / Salah' : 'Pilihan ganda'}</span>{validateBankQuestion(normalizeBankQuestion(question)).length > 0 && <Icon name="alert" className="qb-mini-warning" />}</span>
        <span className="qb-mini-prompt">{question.prompt || 'Tulis pertanyaanmu…'}</span>
        <span className="qb-mini-foot"><span><Icon name="clock" />{question.seconds} dtk</span>{question.image_id ? <Icon name="monitor" /> : <span className="qb-mini-options" aria-hidden="true"><i /><i /><i /><i /></span>}</span>
      </button></li>)}</ol>
      {!filtered.length && questions.length > 0 && <p className="qb-rail-empty">Tidak ada soal yang cocok.</p>}
      {filtered.length > limit && <button className="studio-button qb-load-more" disabled={busy} onClick={() => setLimit(value => value + 50)}>Tampilkan 50 berikutnya</button>}
      <button className="studio-button studio-button-primary qb-add-question" aria-label="Tambah soal manual" disabled={busy || questions.length >= BANK_LIMIT} onClick={() => { setSearch(''); onAdd() }}><Icon name="plus" /><span>Tambah soal manual</span></button>
    </aside>

    <section className={'qb-stage' + (preview ? ' is-preview' : '')} aria-label="Kanvas soal">
      <div className="qb-stage-toolbar"><div><span className="qb-eyebrow">{preview ? 'TAMPILAN PESERTA' : 'RUANG KREASIMU'}</span><h2>{q ? `${preview ? 'Pratinjau' : 'Soal'} ${index + 1}` : 'Mulai dari satu pertanyaan'}</h2></div><div className="qb-stage-buttons">{q && <select className="qb-question-jump" aria-label="Lompat ke soal" value={q.id} disabled={busy} onChange={e => onSelect(e.target.value)}>{questions.map((question, i) => <option value={question.id} key={question.id}>Soal {i + 1}</option>)}</select>}<button className="studio-button" disabled={!q || busy} aria-label={preview ? 'Kembali edit' : 'Pratinjau soal'} aria-pressed={preview} onClick={() => setPreview(value => !value)}><Icon name="monitor" /><span>{preview ? 'Kembali edit' : 'Pratinjau soal'}</span></button><button className="studio-button qb-properties-toggle" aria-label="Properti soal" disabled={!q} aria-expanded={properties} aria-controls="qb-properties-body" onClick={() => setProperties(value => !value)}><Icon name="settings" /><span>Properti soal</span></button></div></div>
      <div className="qb-stage-scroll">
      {q && preview ? <BankQuestionPreview key={q.id} question={q} index={index} count={questions.length} /> : q ? <fieldset className="qb-canvas" disabled={busy}>
        <legend className="qb-sr-only">Isi soal {index + 1}</legend>
        <div className="qb-canvas-meta"><span><Icon name="spark" />{q.type === 'true-false' ? 'BENAR ATAU SALAH' : 'PILIHAN GANDA'}</span><span><Icon name="clock" />{q.seconds} detik</span></div>
        <div className="qb-prompt-field"><label className="qb-sr-only" htmlFor="qb-prompt">Pertanyaan</label><textarea id="qb-prompt" rows={3} maxLength={500} placeholder="Tulis pertanyaan yang bikin penasaran…" value={q.prompt} onChange={e => onUpdate({ prompt: e.target.value })} /><span className="qb-character-count">{q.prompt.length}/500</span></div>
        <div className={'qb-media' + (q.image_id ? ' has-picture' : '')}>
          {q.image_id ? <><img className="qb-picture" src={competitionMedia('/api/v1/utiplay/question-banks/assets/' + q.image_id)} alt={q.image_alt || 'Pratinjau ilustrasi'} /><div className="qb-media-actions"><button className="studio-button" onClick={() => picture.current?.click()}>Ganti gambar</button><button className="studio-button" onClick={() => onUpdate({ image_id: null, image_alt: '' })}>Lepas gambar</button></div></> : <button className="qb-media-empty" type="button" onClick={() => picture.current?.click()}><span className="qb-media-symbol"><Icon name="plus" /></span><strong>Tambahkan ilustrasi</strong><small>Opsional · maks. 750 KB</small></button>}
          <label className="qb-sr-only" htmlFor="qb-picture">Gambar ilustrasi (opsional)</label><input className="qb-sr-only" ref={picture} id="qb-picture" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || preview} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; void onUpload(file) }} />
        </div>
        <div className="qb-answer-grid">{options.map((value, i) => <div className={`qb-answer-card qb-answer-${i}${q.answer === i ? ' is-correct' : ''}`} key={i}>
          <div className="qb-answer-heading"><label htmlFor={'qb-option-' + i}><span className="qb-answer-letter">{'ABCD'[i]}</span><span>{q.type === 'true-false' ? value : `Pilihan ${'ABCD'[i]}`}</span></label><label className="qb-answer-key" title="Tandai sebagai jawaban benar"><input type="radio" name="qb-answer" aria-label={`Jadikan pilihan ${'ABCD'[i]} sebagai jawaban benar`} checked={q.answer === i} onChange={() => onUpdate({ answer: i })} /><span><Icon name="check" /></span></label></div>
          <textarea id={'qb-option-' + i} aria-label={`Pilihan ${'ABCD'[i]}`} rows={2} maxLength={200} value={value} readOnly={q.type === 'true-false'} placeholder={`Tulis jawaban ${'ABCD'[i]}${i > 1 ? ' (opsional)' : ''}`} onChange={e => onUpdate({ options: options.map((item, j) => j === i ? e.target.value : item) })} />
          {q.answer === i && <span className="qb-answer-correct"><Icon name="check" />Jawaban benar</span>}
        </div>)}</div>
        <p className="qb-canvas-tip">Tandai lingkaran centang pada pilihan yang benar. Pengaturan lainnya ada di Properti soal.</p>
      </fieldset> : <div className="qb-canvas qb-canvas-empty"><span className="qb-empty-icon"><Icon name="spark" /></span><h3>Pertanyaan seru dimulai di sini.</h3><p>Tambahkan soal pertamamu, atau impor banyak soal sekaligus dari Excel.</p><button className="studio-button studio-button-primary" disabled={busy} onClick={onAdd}><Icon name="plus" />Tambah soal manual</button></div>}
      {children}
      </div>
    </section>

    {q && <aside className="qb-properties" data-open={properties} aria-label="Properti soal aktif"><div className="qb-properties-heading"><div><Icon name="settings" /><h2>Properti soal</h2></div><button className="studio-button qb-properties-close" aria-label="Tutup properti soal" onClick={() => setProperties(false)}><Icon name="close" /></button></div><fieldset id="qb-properties-body" disabled={busy || preview}>
      <legend className="qb-sr-only">Pengaturan soal {index + 1}</legend>
      <div className="studio-field"><label htmlFor="qb-type">Jenis soal</label><select id="qb-type" value={q.type} onChange={e => onUpdate(e.target.value === 'true-false' ? { type: 'true-false', options: ['Benar', 'Salah'], answer: 0 } : { type: 'multiple-choice', options: ['', '', '', ''], answer: 0 })}><option value="multiple-choice">Pilihan ganda</option><option value="true-false">Benar atau Salah</option></select></div>
      <div className="studio-field"><label htmlFor="qb-seconds">Waktu (detik)</label><input id="qb-seconds" list="qb-time-presets" type="number" min={10} max={300} value={q.seconds} onChange={e => onUpdate({ seconds: Number(e.target.value) })} /><datalist id="qb-time-presets">{[10,15,20,30,45,60,90,120,180,240,300].map(seconds => <option key={seconds} value={seconds}>{seconds >= 60 ? `${seconds / 60} menit` : `${seconds} dtk`}</option>)}</datalist><small>{q.seconds >= 60 ? `${Math.floor(q.seconds / 60)} menit${q.seconds % 60 ? ` ${q.seconds % 60} detik` : ''}` : `${q.seconds} detik`} · Atur 10–300 detik (maksimal 5 menit) per soal.</small></div>
      <div className="studio-field"><label htmlFor="qb-key">Kunci jawaban</label><select id="qb-key" value={q.answer} onChange={e => onUpdate({ answer: Number(e.target.value) })}>{options.map((value, i) => <option key={i} value={i}>{'ABCD'[i]}. {value || 'Belum diisi'}</option>)}</select></div>
      <div className="studio-field"><label htmlFor="qb-topic">Topik</label><input id="qb-topic" maxLength={64} value={q.topic} onChange={e => onUpdate({ topic: e.target.value })} /></div>
      <div className="studio-field"><label htmlFor="qb-difficulty">Kesulitan pilihan guru</label><select id="qb-difficulty" value={q.difficulty} onChange={e => onUpdate({ difficulty: e.target.value as BankQuestion['difficulty'] })}><option value="easy">Mudah</option><option value="medium">Sedang</option><option value="hard">Sulit</option></select></div>
      {q.image_id && <div className="studio-field"><label htmlFor="qb-alt">Deskripsi gambar</label><input id="qb-alt" maxLength={160} value={q.image_alt ?? ''} onChange={e => onUpdate({ image_alt: e.target.value })} /></div>}
      <div className="studio-field"><label htmlFor="qb-explanation">Pembahasan (opsional)</label><textarea id="qb-explanation" rows={4} maxLength={1000} placeholder="Jelaskan mengapa jawaban ini tepat…" value={q.explanation ?? ''} onChange={e => onUpdate({ explanation: e.target.value })} /></div>
      <div className="qb-question-actions"><button className="studio-button" disabled={questions.length >= BANK_LIMIT} onClick={onDuplicate}><Icon name="layers" />Gandakan soal</button><div><button className="studio-button" disabled={index === 0} onClick={() => onMove(-1)}><Icon name="arrowLeft" className="qb-arrow-up" />Naik</button><button className="studio-button" disabled={index === questions.length - 1} onClick={() => onMove(1)}><Icon name="arrowRight" className="qb-arrow-down" />Turun</button></div><button className="studio-button qb-delete-question" onClick={onDelete}><Icon name="close" />Hapus soal</button></div>
    </fieldset></aside>}
  </div>
}
