import { useState, type DragEvent } from 'react'
import { Icon } from '../../ui/Icon'
import { ArcadeBoard } from './ArcadeBoard'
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
    case 'memory': return <div className="am-memory-grid" role="group" aria-label="Kartu Memory">{run.decks[run.index].map((card, index) => {
      const matched = run.found.includes(card.pairId)
      const open = matched || run.opened.includes(index) || peeking
      return <button type="button" key={index} className={`am-memory-card${open ? ' is-open' : ''}${matched ? ' is-matched' : ''}${peeking && !matched ? ' is-peeking' : ''}`} disabled={matched || peeking || run.opened.length >= 2} aria-pressed={open} aria-label={open ? `Kartu ${index + 1}: ${card.text}` : `Kartu ${index + 1}, tertutup`} onClick={() => onAction({ kind: 'flip', index })}><span className="am-memory-inner" aria-hidden="true"><span className="am-memory-back"><Icon name="game" /><small>UTIPLAY</small></span><span className="am-memory-front">{open ? card.text : null}{matched && <Icon name="check" />}</span></span></button>
    })}</div>
    case 'multiple-choice': case 'image-quiz': return <ChoiceChallenge question={question} run={run} onAction={onAction} />
    case 'matching': return <MatchingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'scramble': return <ScrambleChallenge question={question} run={run} onAction={onAction} />
    case 'fill': return <FillChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'grouping': return <GroupingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
  }
}

function ChoiceChallenge({ question, run, onAction }: Props & { question: ChoiceQuestion }) {
  const [imageError, setImageError] = useState(false)
  return <div className="am-choice-challenge">
    {question.type === 'image-quiz' && <><div className="am-quiz-image">{imageError ? <p role="alert">Gambar belum dapat dimuat. Periksa sumber gambar pada paket.</p> : <img src={question.imageUrl} alt={question.imageAlt} style={{ filter: `blur(${run.hintUsed ? 5 : 18}px)` }} onError={() => setImageError(true)} />}</div><button type="button" className="ui-button am-image-clue" disabled={run.hintUsed || imageError} onClick={() => onAction({ kind: 'hint' })}><Icon name="bolt" />{run.hintUsed ? 'Clue dipakai · −50 poin' : 'Buka clue · −50 poin'}</button></>}
    <p className="am-question-prompt">{question.prompt}</p>
    <div className="am-choice-list" role="group" aria-label="Pilihan jawaban">{run.orders[run.index].map((index, position) => { const eliminated = run.eliminatedChoices.includes(index); return <button type="button" key={index} className={`am-choice${eliminated ? ' is-eliminated' : ''}`} disabled={eliminated} aria-label={eliminated ? `${String.fromCharCode(65 + position)}: ${question.options[index]}, dieliminasi oleh 50:50` : undefined} onClick={() => onAction({ kind: 'choice', index })}><span>{String.fromCharCode(65 + position)}</span><span className="am-choice-text">{question.options[index]}{eliminated && <small>Dieliminasi</small>}</span></button> })}</div>
  </div>
}

function MatchingChallenge({ question, run, onAction, presentation }: Props & { question: PairQuestion }) {
  const [left, setLeft] = useState<string | null>(null)
  const activeLeft = left && !run.found.includes(left) ? left : null
  return <div className="am-matching"><div role="group" aria-label="Sisi kiri"><h3>Kata</h3>{question.pairs.map((pair) => <button key={pair.id} type="button" className={`am-token${activeLeft === pair.id ? ' is-selected' : ''}`} disabled={run.found.includes(pair.id)} aria-pressed={activeLeft === pair.id} onClick={() => setLeft(pair.id)}>{pair.left}{run.found.includes(pair.id) && <Icon name="check" />}</button>)}</div><div role="group" aria-label="Sisi kanan"><h3>Pasangan</h3>{run.orders[run.index].map((index) => { const pair = presentation?.matchingRight?.[index] ?? { id: question.pairs[index].id, text: question.pairs[index].right, matched: run.found.includes(question.pairs[index].id) }; return <button key={pair.id} type="button" className="am-token" disabled={pair.matched || activeLeft === null} onClick={() => { if (activeLeft) onAction({ kind: 'match', left: activeLeft, right: pair.id }); setLeft(null) }}>{pair.text}{pair.matched && <Icon name="check" />}</button> })}</div></div>
}

function ScrambleChallenge({ question, run, onAction }: Props & { question: ScrambleQuestion }) {
  const arrange = (order: number[]) => onAction({ kind: 'arrange', order })
  const insert = (index: number, before?: number) => {
    const order = run.arrangement.filter((item) => item !== index)
    const position = before === undefined ? order.length : order.indexOf(before)
    order.splice(Math.max(0, position), 0, index)
    arrange(order)
  }
  return <div className="am-arrange">
    <h3>Susunanmu</h3><div className="am-answer-zone" role="group" aria-label="Susunan kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') insert(value) }}>
      {!run.arrangement.length && <p>Ketuk kata di bawah atau seret ke sini.</p>}
      {run.arrangement.map((index) => <button type="button" className="am-token" key={index} draggable onDragStart={(event) => drag(event, question.id, index)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number' && value !== index) insert(value, index) }} onClick={() => arrange(run.arrangement.filter((item) => item !== index))} aria-label={`Kembalikan kata ${question.tokens[index]}`}>{question.tokens[index]}<Icon name="close" /></button>)}
    </div><h3>Bank kata</h3><div className="am-token-bank" role="group" aria-label="Bank kata susun kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') arrange(run.arrangement.filter((item) => item !== value)) }}>
      {run.orders[run.index].filter((index) => !run.arrangement.includes(index)).map((index) => <button type="button" className="am-token" key={index} draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => insert(index)}>{question.tokens[index]}</button>)}
    </div><p className="am-rule-note">Ketuk kata dalam susunan untuk mengembalikannya. Kamu juga bisa menyeret kata ke posisi lain.</p>
  </div>
}

function FillChallenge({ question, run, onAction, presentation }: Props & { question: FillQuestion }) {
  const [active, setActive] = useState(0)
  const { parts, answers } = fillParts(question.sentence)
  const bank = presentation?.fillBank ?? [...answers, ...question.distractors]
  const put = (slot: number, index: number | null) => {
    const values = run.fill.map((value, i) => i === slot ? index : value)
    onAction({ kind: 'fill', values })
    const next = values.findIndex((value) => value === null)
    setActive(next === -1 ? slot : next)
  }
  return <div className="am-fill"><div className="am-fill-sentence" aria-label="Kalimat rumpang">{parts.map((part, index) => {
    if (index % 2 === 0) return <span key={index}>{part}</span>
    const slot = (index - 1) / 2
    const value = run.fill[slot]
    return <span key={index} className="am-fill-slot"><button type="button" className={`am-token${active === slot ? ' is-selected' : ''}`} aria-label={`Isian ${slot + 1}${value === null ? ', kosong' : `: ${bank[value]}`}`} aria-pressed={active === slot} onClick={() => setActive(slot)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') put(slot, value) }}>{value === null ? `(${slot + 1}) …` : bank[value]}</button>{value !== null && <button type="button" className="ws-icon-button" aria-label={`Kosongkan isian ${slot + 1}`} onClick={() => { put(slot, null); setActive(slot) }}><Icon name="close" /></button>}</span>
  })}</div><h3>Bank kata</h3><div className="am-token-bank" role="group" aria-label="Bank kata isian">{run.orders[run.index].map((index) => <button key={index} type="button" className="am-token" disabled={run.fill.includes(index)} draggable={!run.fill.includes(index)} onDragStart={(event) => drag(event, question.id, index)} onClick={() => put(active, index)}>{bank[index]}</button>)}</div><p className="am-rule-note">Bagian bercahaya adalah tujuan kata berikutnya. Jika salah, kosongkan bagian itu dan pilih kata lain.</p></div>
}

function GroupingChallenge({ question, run, onAction, presentation }: Props & { question: GroupQuestion }) {
  const [selected, setSelected] = useState<string | null>(null)
  const items = presentation?.groupItems ?? groupItems(question)
  const place = (item: string, group: string) => { onAction({ kind: 'group', item, group }); setSelected(null) }
  return <div className="am-sort"><h3>Item yang akan dikelompokkan</h3><div className="am-token-bank" role="group" aria-label="Bank item">{run.orders[run.index].map((index) => items[index]).filter((item) => !run.found.includes(item.id)).map((item) => <button type="button" className={`am-token${selected === item.id ? ' is-selected' : ''}`} key={item.id} aria-pressed={selected === item.id} draggable onDragStart={(event) => { drag(event, question.id, item.id); setSelected(item.id) }} onClick={() => setSelected(item.id)}>{item.text}</button>)}</div>
    <div className="am-sort-table" role="group" aria-label="Tabel pengelompokan">{question.groups.map((group) => <section className="am-sort-column" key={group.id} aria-label={`Kategori ${group.title}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'string') place(value, group.id) }}><h3>{group.title}</h3><button type="button" className="am-sort-target" disabled={selected === null} onClick={() => { if (selected !== null) place(selected, group.id) }}>Taruh di {group.title}<Icon name="arrowRight" /></button><ul>{items.filter((item) => item.groupId === group.id && run.found.includes(item.id)).map((item) => <li key={item.id}>{item.text}<Icon name="check" /></li>)}</ul></section>)}</div>
  </div>
}
