import { useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { matchingTextLimit } from '../games/arcade/content'
import { arcadeImageAttributes } from '../games/arcade/image-source'
import { arcadeChoiceRows, fillEditorSegments, removeArcadeChoice, toggleFillAnswer, type ArcadeQuestionDraft } from './arcade-draft'
import { Icon } from '../ui/Icon'

type Props = { q: ArcadeQuestionDraft; index: number; update: (value: Partial<ArcadeQuestionDraft>) => void }

export function ArcadeChoiceFields({ q, index, update }: Props) {
  const options = arcadeChoiceRows(q.options)
  const optionLimit = q.type === 'image-quiz' || q.type === 'audio-quiz' ? 120 : 200
  const n = index + 1
  return <fieldset className="studio-row-builder arcade-choice-builder"><legend>Pilihan jawaban soal {n}</legend>
    <p className="studio-help">Isi 2–4 pilihan berbeda. Tandai centang pada jawaban yang benar. Urutan pilihan diacak saat bermain.</p>
    <div className="arcade-choice-grid">{options.map((option, i) => <div className={`arcade-answer-card arcade-answer-${i}${q.answer === i ? ' is-correct' : ''}`} key={i}>
      <div className="arcade-answer-heading"><label htmlFor={`choice-${q.id}-${i}`}><span className="arcade-answer-letter">{String.fromCharCode(65 + i)}</span><span>Pilihan {String.fromCharCode(65 + i)} soal {n}</span></label><label className="arcade-answer-key" title="Tandai sebagai jawaban benar"><input type="radio" name={'arcade-key-' + q.id} aria-label={`Jadikan pilihan ${String.fromCharCode(65 + i)} soal ${n} sebagai jawaban benar`} checked={q.answer === i} onChange={() => update({ answer: i })} /><span className="arcade-answer-tick"><Icon name="check" /></span></label></div>
      <textarea id={`choice-${q.id}-${i}`} aria-label={`Pilihan ${String.fromCharCode(65 + i)} soal ${n}`} rows={2} required maxLength={optionLimit} placeholder={'Tulis pilihan ' + String.fromCharCode(65 + i) + '…'} value={option} onChange={event => update({ options: options.map((value, j) => j === i ? event.target.value.replace(/\r?\n/g, ' ') : value).join('\n') })} />
      <div className="arcade-answer-footer"><small>{q.answer === i ? 'Jawaban benar' : 'Pilihan jawaban'} · {option.length}/{optionLimit} karakter</small><button type="button" disabled={options.length <= 2} aria-label={`Hapus pilihan ${String.fromCharCode(65 + i)} soal ${n}`} onClick={() => update(removeArcadeChoice(q, i))}><Icon name="close" /><span>Hapus</span></button></div>
    </div>)}</div>
    <button type="button" className="studio-button" disabled={options.length >= 4} onClick={() => update({ options: [...options, ''].join('\n') })}>Tambah pilihan</button>
    {q.answer < 0 && <p className="studio-help">Belum ada kunci jawaban. Centang salah satu pilihan di atas.</p>}
  </fieldset>
}

export function ArcadePairFields({ q, index, update }: Props) {
  const pairs = q.pairs.split(/\r?\n/).map(line => { const [left, ...right] = line.split('|'); return { left, right: right.join('|') } })
  const limit = matchingTextLimit(pairs.length)
  const change = (rows: typeof pairs) => update({ pairs: rows.map(pair => `${pair.left}|${pair.right}`).join('\n') })
  return <fieldset className="studio-row-builder"><legend>Pasangan soal {index + 1}</legend>
    <p className="studio-help">Isi 2–8 pasangan. Setiap kolom harus berisi jawaban yang berbeda. Gunakan kata atau frasa pendek: maksimal {limit} karakter per sisi agar papan tetap rapi.</p>
    {pairs.map((pair, i) => <div className="studio-builder-row" key={i}>
      {(['left', 'right'] as const).map(side => <div className="studio-field" key={side}><label htmlFor={`${side}-${q.id}-${i}`}>{side === 'left' ? 'Kiri' : 'Kanan'} pasangan {i + 1}</label><input id={`${side}-${q.id}-${i}`} required maxLength={limit} pattern="[^|]*" title="Isi satu sisi pasangan tanpa tanda pemisah." value={pair[side]} onChange={event => change(pairs.map((value, j) => j === i ? { ...value, [side]: event.target.value } : value))} /><small>{pair[side].length}/{limit} karakter</small>{pair[side].length > limit && <p role="alert">Ringkas sisi ini menjadi maksimal {limit} karakter.</p>}</div>)}
      <button type="button" className="studio-button" disabled={pairs.length <= 2} aria-label={`Hapus pasangan ${i + 1}`} onClick={() => change(pairs.filter((_, j) => j !== i))}>Hapus</button>
    </div>)}
    <button type="button" className="studio-button" disabled={pairs.length >= 8} onClick={() => change([...pairs, { left: '', right: '' }])}>Tambah pasangan</button>
  </fieldset>
}

export function ArcadeOrderingFields({ q, index, update }: Props) {
  const items = q.items
  const change = (next: string[]) => update({ items: next })
  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return
    const next = [...items]
    ;[next[from], next[to]] = [next[to], next[from]]
    change(next)
  }
  return <fieldset className="studio-row-builder arcade-ordering-builder"><legend>Urutan benar soal {index + 1}</legend>
    <p className="studio-help">Tulis 2–12 item sesuai urutan yang benar dari atas ke bawah. Maksimal 80 karakter per item dan setiap item harus berbeda. Saat bermain, item diacak lalu pemain menyusunnya kembali.</p>
    {items.map((item, i) => <div className="studio-builder-row" key={i}>
      <div className="studio-field">
        <label htmlFor={`order-item-${q.id}-${i}`}>Item {i + 1} · posisi benar {i + 1}</label>
        <input id={`order-item-${q.id}-${i}`} required maxLength={80} placeholder={`Tulis item urutan ke-${i + 1}…`} value={item} onChange={(event) => change(items.map((value, j) => j === i ? event.target.value : value))} />
        <small>{item.length}/80 karakter</small>
      </div>
      <div className="arcade-order-actions">
        <button type="button" className="studio-button" disabled={i === 0} aria-label={`Naikkan item ${i + 1}`} onClick={() => moveItem(i, i - 1)}>Naik</button>
        <button type="button" className="studio-button" disabled={i === items.length - 1} aria-label={`Turunkan item ${i + 1}`} onClick={() => moveItem(i, i + 1)}>Turun</button>
        <button type="button" className="studio-button" disabled={items.length <= 2} aria-label={`Hapus item ${i + 1}`} onClick={() => change(items.filter((_, j) => j !== i))}>Hapus</button>
      </div>
    </div>)}
    <button type="button" className="studio-button" disabled={items.length >= 12} onClick={() => change([...items, ''])}>Tambah item</button>
  </fieldset>
}

export function ArcadeHotspotFields({ q, index, update }: Props) {
  const canvas = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; pointerId: number } | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const src = q.imageUrl.trim()
  const pointAt = (clientX: number, clientY: number) => {
    const rect = canvas.current?.getBoundingClientRect()
    if (!rect || rect.width <= 0 || rect.height <= 0) return null
    const clamp = (value: number) => Math.min(100, Math.max(0, Math.round(value * 10) / 10))
    return { x: clamp(((clientX - rect.left) / rect.width) * 100), y: clamp(((clientY - rect.top) / rect.height) * 100) }
  }
  const addSpot = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (q.spots.length >= 8) return
    const point = pointAt(event.clientX, event.clientY)
    if (!point) return
    let number = q.spots.length + 1
    while (q.spots.some((spot) => spot.id === `spot-${number}`)) number++
    update({ spots: [...q.spots, { id: `spot-${number}`, label: '', ...point }] })
  }
  const moveSpot = (id: string, point: { x: number; y: number }) => {
    update({ spots: q.spots.map((spot) => spot.id === id ? { ...spot, ...point } : spot) })
  }
  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    event.stopPropagation()
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id, pointerId: event.pointerId }
    setDragging(id)
  }
  const dragMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const active = drag.current
    if (!active || active.pointerId !== event.pointerId) return
    const point = pointAt(event.clientX, event.clientY)
    if (point) moveSpot(active.id, point)
  }
  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    drag.current = null
    setDragging(null)
  }
  return <fieldset className="studio-row-builder studio-hotspot-builder"><legend>Titik dan label diagram soal {index + 1}</legend>
    <p className="studio-help">Ketuk gambar untuk menambah titik (2–8), lalu isi labelnya. Maksimal 40 karakter per label dan setiap label harus berbeda. Seret penanda bernomor untuk memindahkan posisi titik. Saat bermain, label diacak dan siswa memasangkannya ke titik pada gambar.</p>
    {src ? <>
      <div className="studio-hotspot-canvas" ref={canvas} onClick={addSpot}>
        <img {...arcadeImageAttributes(src)} alt={q.imageAlt || 'Pratinjau diagram'} draggable={false} />
        {q.spots.map((spot, i) => <button type="button" key={spot.id} className={`studio-hotspot-spot${dragging === spot.id ? ' is-dragging' : ''}`} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} aria-label={`Titik ${i + 1}${spot.label ? ': ' + spot.label : ''} (${spot.x}%, ${spot.y}%). Seret untuk memindahkan posisi.`} onPointerDown={(event) => startDrag(event, spot.id)} onPointerMove={dragMove} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={(event) => event.stopPropagation()}><span>{i + 1}</span></button>)}
      </div>
      {q.spots.length < 2 && <p className="studio-pack-meta" role="status">Tambahkan minimal {2 - q.spots.length} titik lagi dengan mengetuk gambar.</p>}
      {q.spots.length >= 8 && <p className="studio-pack-meta">Maksimal 8 titik sudah tercapai. Hapus salah satu titik untuk menambah yang baru.</p>}
      <div className="studio-hotspot-rows">
        {q.spots.map((spot, i) => <div className="studio-builder-row" key={spot.id}>
          <div className="studio-field">
            <label htmlFor={`hotspot-label-${q.id}-${spot.id}`}>Label titik {i + 1}</label>
            <div className="arcade-hotspot-label-row">
              <span className="arcade-hotspot-badge" aria-hidden="true">{i + 1}</span>
              <input id={`hotspot-label-${q.id}-${spot.id}`} required maxLength={40} placeholder="Contoh: Kepala" value={spot.label} onChange={(event) => update({ spots: q.spots.map((value) => value.id === spot.id ? { ...value, label: event.target.value } : value) })} />
              <span className="arcade-hotspot-coords">{spot.x}% · {spot.y}%</span>
            </div>
            <small>{spot.label.length}/40 karakter</small>
          </div>
          <button type="button" className="studio-button" disabled={q.spots.length <= 2} aria-label={`Hapus titik ${i + 1}`} onClick={() => update({ spots: q.spots.filter((value) => value.id !== spot.id) })}>Hapus</button>
        </div>)}
      </div>
    </> : <p className="studio-hotspot-empty"><Icon name="image" />Unggah atau tempel URL gambar diagram terlebih dahulu. Setelah gambar tampil, ketuk gambarnya untuk menandai titik label.</p>}
  </fieldset>
}

export function ArcadeGroupFields({ q, index, update }: Props) {
  const groups = q.groups.split(/\r?\n/).map(line => { const [title, ...items] = line.split('|'); return { title, items: items.join('|') } })
  const change = (rows: typeof groups) => update({ groups: rows.map(group => `${group.title}|${group.items}`).join('\n') })
  return <fieldset className="studio-row-builder"><legend>Kategori dan item soal {index + 1}</legend>
    <p className="studio-help">Isi 2–4 kategori. Maksimal 12 item per kategori dan 24 item berbeda dalam satu soal.</p>
    {groups.map((group, i) => <div className="studio-builder-row" key={i}>
      <div className="studio-field"><label htmlFor={`group-title-${q.id}-${i}`}>Nama kategori {i + 1}</label><input id={`group-title-${q.id}-${i}`} required maxLength={80} pattern="[^|]*" value={group.title} onChange={event => change(groups.map((value, j) => j === i ? { ...value, title: event.target.value } : value))} /></div>
      <div className="studio-field"><label htmlFor={`group-items-${q.id}-${i}`}>Item kategori {i + 1}</label><textarea id={`group-items-${q.id}-${i}`} rows={3} required maxLength={1000} placeholder="Contoh: Kucing, Anjing" value={group.items} onChange={event => change(groups.map((value, j) => j === i ? { ...value, items: event.target.value.replace(/\r?\n/g, ', ') } : value))} /><small>Pisahkan item dengan koma.</small></div>
      <button type="button" className="studio-button" disabled={groups.length <= 2} aria-label={`Hapus kategori ${i + 1}`} onClick={() => change(groups.filter((_, j) => j !== i))}>Hapus</button>
    </div>)}
    <button type="button" className="studio-button" disabled={groups.length >= 4} onClick={() => change([...groups, { title: '', items: '' }])}>Tambah kategori</button>
  </fieldset>
}

export function ArcadeFillFields({ q, index, update }: Props) {
  const parts = fillEditorSegments(q.sentence)
  const count = parts.filter(part => part.answer).length
  return <>
    <div className="studio-field"><label htmlFor={`fill-sentence-${q.id}`}>Kalimat lengkap soal {index + 1}</label><textarea id={`fill-sentence-${q.id}`} rows={3} required maxLength={800} value={parts.map(part => part.text).join('')} onChange={event => update({ sentence: event.target.value.replace(/\*/g, '') })} /><p className="studio-help">Tulis kalimat lengkap, lalu ketuk 1–8 kata di bawah sebagai jawaban. Setelah kalimat diubah, pilih jawabannya kembali.</p></div>
    <div className="studio-fill-tokens" role="group" aria-label={`Pilih jawaban rumpang soal ${index + 1}`}>{parts.map((part, i) => part.space ? null : <button key={i} type="button" className="studio-button" aria-pressed={part.answer} disabled={!part.answer && count >= 8} onClick={() => update({ sentence: toggleFillAnswer(q.sentence, i) })}>{part.text}</button>)}</div>
    <p className="studio-help">{count} dari maksimal 8 jawaban dipilih. Kata terpilih menjadi bagian kosong saat bermain.</p>
    <details className="studio-board-preview"><summary>Jawaban berupa frasa</summary><div className="studio-field"><label htmlFor={`fill-phrase-${q.id}`}>Kalimat rumpang soal {index + 1} (format teks)</label><textarea id={`fill-phrase-${q.id}`} rows={3} required maxLength={800} value={q.sentence} onChange={event => update({ sentence: event.target.value })} /><p className="studio-help">Untuk jawaban dengan beberapa kata, apit frasanya dengan bintang. Contoh: I visit *New York*. Pilihan kata di atas mengikuti perubahan ini.</p></div></details>
  </>
}
