import { useState, type CSSProperties, type DragEvent } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeBoard } from './ArcadeBoard'
import { ArcadeMultipleChoice } from './ArcadeMultipleChoice'
import { PagedGrid, ReadMore, TextButton } from './ArenaContent'
import { useElementSize } from '../shared/use-element-size'
import type { ArcadePresentation } from '../../services/arcade-api'
import { fillParts, groupItems, type ArcadeRun, type ChallengeCommand, type ChoiceQuestion, type FillQuestion, type GroupQuestion, type PairQuestion, type ScrambleQuestion } from './engine'

type Props = { run: ArcadeRun; onAction: (command: ChallengeCommand) => void; presentation?: ArcadePresentation; now?: number }
const dragType = 'application/x-utiplay-arcade'
function drag(event: DragEvent, question: string, value: number | string) { event.dataTransfer.setData(dragType, JSON.stringify({ question, value })); event.dataTransfer.effectAllowed = 'move' }
function dropped(event: DragEvent, question: string): unknown {
  event.preventDefault(); event.stopPropagation()
  try { const data = JSON.parse(event.dataTransfer.getData(dragType)) as { question?: string; value?: unknown }; return data.question === question ? data.value : null } catch { return null }
}

export function ArcadeChallenge({ run, onAction, presentation, now = Date.now() }: Props) {
  const question = run.pack.questions[run.index]
  const peeking = run.peekUntil !== null && run.peekUntil > now
  switch (question.type) {
    case 'word-search': return <ArcadeBoard puzzle={run.puzzles[run.index]!} found={run.found} hint={run.wordHint} onSelect={(start, end) => onAction({ kind: 'word', start, end })} />
    case 'memory': return <MemoryChallenge run={run} onAction={onAction} peeking={peeking} />
    case 'multiple-choice': return <ArcadeMultipleChoice question={question} run={run} onAction={onAction} />
    case 'image-quiz': return <ChoiceChallenge question={question} run={run} onAction={onAction} />
    case 'matching': return <MatchingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'scramble': return <ScrambleChallenge question={question} run={run} onAction={onAction} />
    case 'fill': return <FillChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'grouping': return <GroupingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
  }
}

function MemoryChallenge({ run, onAction, peeking }: Props & { peeking: boolean }) {
  const [ref, size] = useElementSize<HTMLDivElement>()
  const deck = run.decks[run.index]
  let columns = 2
  let best = 0
  for (let candidate = 2; candidate <= Math.min(8, deck.length); candidate++) {
    const rows = Math.ceil(deck.length / candidate)
    const score = Math.min(size.width / candidate, size.height / rows * 1.3)
    if (score > best) { columns = candidate; best = score }
  }
  const square = Math.sqrt(deck.length)
  if (Number.isInteger(square) && size.width <= size.height * 1.1) columns = square
  const exposed = deck.map((card, index) => ({ card, index })).filter(({ card, index }) => (run.found.includes(card.pairId) || run.opened.includes(index) || peeking) && card.text)
  return <div className="ap-memory"><div ref={ref} className="am-memory-grid" style={{ '--memory-columns': columns, '--memory-rows': Math.ceil(deck.length / columns) } as CSSProperties} role="group" aria-label="Kartu Memory">{deck.map((card, index) => {
    const matched = run.found.includes(card.pairId)
    const open = matched || run.opened.includes(index) || peeking
    return <button type="button" key={index} className={`am-memory-card${open ? ' is-open' : ''}${matched ? ' is-matched' : ''}${peeking && !matched ? ' is-peeking' : ''}`} disabled={matched || peeking || run.opened.length >= 2} aria-pressed={open} aria-label={open ? `Kartu ${index + 1}: ${card.text}` : `Kartu ${index + 1}, tertutup`} onClick={() => onAction({ kind: 'flip', index })}><span className="am-memory-inner" aria-hidden="true"><span className="am-memory-back"><Icon name="game" /><small>UTIPLAY</small></span><span className="am-memory-front"><span className="ap-tile-text">{open ? card.text : null}</span>{matched && <Icon name="check" />}</span></span></button>
  })}</div><div className="ap-memory-details">{exposed.length ? <ReadMore title="Kartu terbuka" label="Baca kartu terbuka">{exposed.map(({ card, index }) => 'Kartu ' + (index + 1) + ': ' + card.text).join('\n')}</ReadMore> : <span>Balik dua kartu untuk mencari pasangan.</span>}</div></div>
}

function ChoiceChallenge({ question, run, onAction }: Props & { question: ChoiceQuestion }) {
  const [imageError, setImageError] = useState(false)
  return <div className={`am-choice-challenge${question.type === 'image-quiz' ? ' has-image' : ''}`}>
    {question.type === 'image-quiz' && <div className="ap-picture"><div className="am-quiz-image">{imageError ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <><img src={question.imageUrl} alt={question.imageAlt} style={{ filter: `blur(${run.hintUsed ? 5 : 18}px)` }} onError={() => setImageError(true)} /><div className="ap-image-inspect"><ReadMore title="Amati gambar" label="Lihat gambar"><img src={question.imageUrl} alt={question.imageAlt} style={{ filter: `blur(${run.hintUsed ? 5 : 18}px)` }} /></ReadMore></div></>}</div><button type="button" className="ui-button am-image-clue" disabled={run.hintUsed || imageError} onClick={() => onAction({ kind: 'hint' })}><Icon name="bolt" />{run.hintUsed ? 'Clue dipakai · −50 poin' : 'Buka clue · −50 poin'}</button></div>}
    <div className="ap-prompt"><p className="am-question-prompt">{question.prompt}</p>{question.prompt.length > 64 && <ReadMore title="Pertanyaan" label="Baca soal">{question.prompt}</ReadMore>}</div>
    <div role="group" aria-label="Pilihan jawaban" className="ap-choice-options"><PagedGrid label="pilihan jawaban" minWidth={180} rowHeight={64} maxColumns={2} items={run.orders[run.index].map((index, position) => {
      const eliminated = run.eliminatedChoices.includes(index)
      return { key: index, content: <TextButton text={question.options[index]} className={`am-choice am-choice-opt-${position % 4}${eliminated ? ' is-eliminated' : ''}`} disabled={eliminated} aria-label={`${String.fromCharCode(65 + position)}: ${question.options[index]}${eliminated ? ', dieliminasi oleh 50:50' : ''}`} onClick={() => onAction({ kind: 'choice', index })}><span className="ap-choice-letter" aria-hidden="true">{String.fromCharCode(65 + position)}</span></TextButton> }
    })} /></div>
  </div>
}

function MatchingChallenge({ question, run, onAction, presentation }: Props & { question: PairQuestion }) {
  const [left, setLeft] = useState<string | null>(null)
  const activeLeft = left && !run.found.includes(left) ? left : null
  return <div className="am-matching"><div role="group" aria-label="Sisi kiri"><div className="ap-selection-heading"><h3 className="ap-tile-text">{activeLeft ? question.pairs.find((pair) => pair.id === activeLeft)?.left : 'Pilih kata'}</h3>{activeLeft && <ReadMore title="Kata terpilih" label="Baca kata terpilih">{question.pairs.find((pair) => pair.id === activeLeft)?.left}</ReadMore>}</div><PagedGrid label="sisi kiri" maxColumns={1} rowHeight={60} items={question.pairs.map((pair) => ({ key: pair.id, content: <TextButton text={pair.left} className={`am-token${activeLeft === pair.id ? ' is-selected' : ''}`} disabled={run.found.includes(pair.id)} aria-pressed={activeLeft === pair.id} onClick={() => setLeft(pair.id)}>{run.found.includes(pair.id) && <Icon name="check" />}</TextButton> }))} /></div><div role="group" aria-label="Sisi kanan"><div className="ap-selection-heading"><h3>Pasangan</h3></div><PagedGrid label="sisi kanan" maxColumns={1} rowHeight={60} items={run.orders[run.index].map((index) => { const pair = presentation?.matchingRight?.[index] ?? { id: question.pairs[index].id, text: question.pairs[index].right, matched: run.found.includes(question.pairs[index].id) }; return { key: pair.id, content: <TextButton text={pair.text} className="am-token" disabled={pair.matched || activeLeft === null} onClick={() => { if (activeLeft) onAction({ kind: 'match', left: activeLeft, right: pair.id }); setLeft(null) }}>{pair.matched && <Icon name="check" />}</TextButton> } })} /></div></div>
}

function ScrambleChallenge({ question, run, onAction }: Props & { question: ScrambleQuestion }) {
  const [position, setPosition] = useState<number | null>(null)
  const arrange = (order: number[]) => onAction({ kind: 'arrange', order })
  const insert = (index: number, before?: number) => {
    const order = run.arrangement.filter((item) => item !== index)
    const target = before === undefined ? position === null ? order.length : Math.min(position, order.length) : order.indexOf(before)
    order.splice(Math.max(0, target), 0, index)
    arrange(order)
  }
  return <div className="am-arrange">
    <div className="ap-arrange-title"><h3>Susunanmu</h3>{question.tokens.length > 10 && <label>Posisi sisipkan <select aria-label="Posisi kata berikutnya" value={position ?? ''} onChange={(event) => setPosition(event.target.value === '' ? null : Number(event.target.value))}><option value="">Terakhir</option>{Array.from({ length: run.arrangement.length + 1 }, (_, index) => <option key={index} value={index}>{index + 1}</option>)}</select></label>}</div><div className="am-answer-zone" role="group" aria-label="Susunan kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') insert(value) }}>
      {!run.arrangement.length && <p>Ketuk kata di bawah atau seret ke sini.</p>}
      <PagedGrid sideControls="wide" label="susunan kalimat" minWidth={110} rowHeight={question.tokens.length > 10 ? 94 : 60} items={run.arrangement.map((index) => ({ key: index, content: <div className="ap-arranged-item"><TextButton text={question.tokens[index]} className="am-token" draggable onDragStart={(event) => drag(event, question.id, index)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number' && value !== index) insert(value, index) }} onClick={() => arrange(run.arrangement.filter((item) => item !== index))} aria-label={`Kembalikan kata ${question.tokens[index]}`}><Icon name="close" /></TextButton>{question.tokens.length > 10 && <select className="ap-move-token" aria-label={`Pindahkan kata ${question.tokens[index]} dari posisi ${run.arrangement.indexOf(index) + 1}`} value={run.arrangement.indexOf(index)} onChange={(event) => { const order = run.arrangement.filter((item) => item !== index); order.splice(Number(event.target.value), 0, index); arrange(order) }}>{run.arrangement.map((_, at) => <option key={at} value={at}>Posisi {at + 1}</option>)}</select>}</div> }))} />
    </div><h3>Bank kata</h3><div className="am-token-bank" role="group" aria-label="Bank kata susun kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') arrange(run.arrangement.filter((item) => item !== value)) }}>
      <PagedGrid label="bank kata susun kalimat" minWidth={110} items={run.orders[run.index].filter((index) => !run.arrangement.includes(index)).map((index) => ({ key: index, content: <TextButton text={question.tokens[index]} className="am-token" draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => insert(index)} /> }))} />
    </div>
  </div>
}

function FillChallenge({ question, run, onAction, presentation }: Props & { question: FillQuestion }) {
  const [active, setActive] = useState(0)
  const { parts, answers } = fillParts(question.sentence)
  const bank = presentation?.fillBank ?? [...answers, ...question.distractors]
  const dense = question.sentence.length > 180 || answers.length > 3
  const visibleSentence = parts.map((part, index) => index % 2 === 0 ? part : run.fill[(index - 1) / 2] === null ? ` [Isian ${(index + 1) / 2}] ` : bank[run.fill[(index - 1) / 2]!]).join('')
  const put = (slot: number, index: number | null) => {
    const values = run.fill.map((value, i) => i === slot ? index : value)
    onAction({ kind: 'fill', values })
    const next = values.findIndex((value) => value === null)
    setActive(next === -1 ? slot : next)
  }
  return <div className="am-fill"><div className="ap-sentence-area"><div className="am-fill-sentence" aria-label="Kalimat rumpang">{parts.map((part, index) => {
    if (index % 2 === 0) return !dense || Math.floor(index / 2) === active || index === parts.length - 1 && active === answers.length - 1 ? <span className="ap-sentence-context" key={index}>{part}</span> : null
    const slot = (index - 1) / 2
    if (dense && slot !== active) return null
    const value = run.fill[slot]
    return <span key={index} className="am-fill-slot"><button type="button" className={`am-token${active === slot ? ' is-selected' : ''}`} aria-label={`Isian ${slot + 1}${value === null ? ', kosong' : `: ${bank[value]}`}`} aria-pressed={active === slot} onClick={() => setActive(slot)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') put(slot, value) }}><span>{value === null ? `(${slot + 1}) …` : bank[value]}</span></button>{value !== null && <button type="button" className="ws-icon-button" aria-label={`Kosongkan isian ${slot + 1}`} onClick={() => { put(slot, null); setActive(slot) }}><Icon name="close" /></button>}</span>
  })}</div><div className="ap-slot-nav">{dense && <><button type="button" className="ws-icon-button" aria-label="Isian sebelumnya" disabled={active === 0} onClick={() => setActive(active - 1)}><Icon name="arrowLeft" /></button><span>Isian {active + 1}/{answers.length}</span><button type="button" className="ws-icon-button" aria-label="Isian berikutnya" disabled={active + 1 === answers.length} onClick={() => setActive(active + 1)}><Icon name="arrowRight" /></button></>}<ReadMore title="Kalimat lengkap" label="Baca kalimat">{visibleSentence}</ReadMore></div></div><h3>Bank kata</h3><div className="am-token-bank" role="group" aria-label="Bank kata isian"><PagedGrid label="bank kata isian" minWidth={110} items={run.orders[run.index].map((index) => ({ key: index, content: <TextButton text={bank[index]} className="am-token" disabled={run.fill.includes(index)} draggable={!run.fill.includes(index)} onDragStart={(event) => drag(event, question.id, index)} onClick={() => put(active, index)} /> }))} /></div></div>
}

function GroupingChallenge({ question, run, onAction, presentation }: Props & { question: GroupQuestion }) {
  const [selected, setSelected] = useState<string | null>(null)
  const items = presentation?.groupItems ?? groupItems(question)
  const place = (item: string, group: string) => { onAction({ kind: 'group', item, group }); setSelected(null) }
  return <div className="am-sort"><div className="ap-selection-heading"><h3 className="ap-tile-text">{selected ? items.find((item) => item.id === selected)?.text : 'Item yang akan dikelompokkan'}</h3>{selected && <ReadMore title="Item terpilih" label="Baca item terpilih">{items.find((item) => item.id === selected)?.text}</ReadMore>}</div><div className="am-token-bank" role="group" aria-label="Bank item"><PagedGrid sideControls="wide" label="bank item" minWidth={110} items={run.orders[run.index].map((index) => items[index]).filter((item) => !run.found.includes(item.id)).map((item) => ({ key: item.id, content: <TextButton text={item.text} className={`am-token${selected === item.id ? ' is-selected' : ''}`} aria-pressed={selected === item.id} draggable onDragStart={(event) => { drag(event, question.id, item.id); setSelected(item.id) }} onClick={() => setSelected(item.id)} /> }))} /></div>
    <div className="am-sort-table" style={{ '--group-count': question.groups.length } as CSSProperties} role="group" aria-label="Tabel pengelompokan">{question.groups.map((group) => {
      const found = items.filter((item) => item.groupId === group.id && run.found.includes(item.id))
      return <section className="am-sort-column" key={group.id} aria-label={`Kategori ${group.title}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'string') place(value, group.id) }}><h3><span className="ap-tile-text">{group.title}</span><span className="ap-group-count">{found.length}<ReadMore title={group.title} label={`Lihat isi kategori ${group.title}`}>{found.length ? found.map((item) => item.text).join('\n') : 'Belum ada item.'}</ReadMore></span></h3><button type="button" className="am-sort-target" aria-label={`Taruh di ${group.title}`} disabled={selected === null} onClick={() => { if (selected !== null) place(selected, group.id) }}><span>{group.title}</span><Icon name="arrowRight" /></button><span className="ws-sr-only">{found.map((item) => item.text).join(", ")}</span></section>
    })}</div>
  </div>
}
