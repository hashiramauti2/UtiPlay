import { matchingTextLimit } from '../games/arcade/content'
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
