import { useCallback, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Icon } from '../../ui/Icon'
import { GameReadingContext } from '../shared/game-reading-context'
import { ArcadeBoard } from './ArcadeBoard'
import { ArcadeMultipleChoice } from './ArcadeMultipleChoice'
import { ArcadeImageQuiz } from './ArcadeImageQuiz'
import { ArcadeTrueFalse } from './ArcadeTrueFalse'
import { ArcadeAudioQuiz } from './ArcadeAudioQuiz'
import { PagedGrid, ReadMore, TextButton } from './ArenaContent'
import { useElementSize } from '../shared/use-element-size'
import type { ArcadePresentation } from '../../services/arcade-api'
import { arcadeImageAttributes } from './image-source'
import { fillParts, groupItems, MEMORY_MISTAKE_MS, MEMORY_MISTAKE_POINTS, type ArcadeRun, type ChallengeCommand, type FillQuestion, type GroupQuestion, type HotspotQuestion, type OrderingQuestion, type PairQuestion, type ScrambleQuestion } from './engine'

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
    case 'memory': return <MemoryChallenge run={run} onAction={onAction} peeking={peeking} now={now} />
    case 'multiple-choice': return <ArcadeMultipleChoice question={question} run={run} onAction={onAction} />
    case 'image-quiz': return <ArcadeImageQuiz question={question} run={run} onAction={onAction} />
    case 'true-false': return <ArcadeTrueFalse question={question} onAction={onAction} />
    case 'audio-quiz': return <ArcadeAudioQuiz question={question} run={run} onAction={onAction} />
    case 'matching': return <MatchingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'scramble': return <ScrambleChallenge question={question} run={run} onAction={onAction} />
    case 'fill': return <FillChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'grouping': return <GroupingChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
    case 'ordering': return <OrderingChallenge question={question} run={run} onAction={onAction} />
    case 'hotspot': return <HotspotChallenge question={question} run={run} onAction={onAction} presentation={presentation} />
  }
}

/** Pilih kolom Memory di HP: kartu lanskap 4:3 yang muat di layar tanpa memanjang. */
function phoneMemoryColumns(count: number, width: number, height: number) {
  if (width < 40 || height < 40) return count <= 4 ? 2 : 4
  const gap = 6
  const budget = Math.max(80, height - 36)
  const maxColumns = width >= height ? 8 : 4
  const divisors = Array.from({ length: Math.max(0, Math.min(maxColumns, count) - 1) }, (_, index) => index + 2).filter(columns => count % columns === 0)
  const totalHeight = (columns: number) => { const rows = Math.ceil(count / columns); const cardWidth = (width - gap * (columns - 1)) / columns; return rows * (cardWidth * 0.75) + (rows - 1) * gap }
  const candidates = divisors.includes(maxColumns) ? divisors : [...divisors, maxColumns]
  return candidates.find(columns => totalHeight(columns) <= budget) ?? candidates.reduce((best, columns) => totalHeight(columns) < totalHeight(best) ? columns : best)
}

function MemoryChallenge({ run, onAction, peeking, now }: Props & { peeking: boolean; now: number }) {
  const { inline } = useContext(GameReadingContext)
  const [ref, size] = useElementSize<HTMLDivElement>()
  const [frameRef, frame] = useElementSize<HTMLDivElement>()
  const deck = run.decks[run.index]
  let columns = 2
  if (inline) {
    columns = phoneMemoryColumns(deck.length, frame.width, frame.height)
  } else {
    let best = 0
    for (let candidate = 2; candidate <= Math.min(8, deck.length); candidate++) {
      const rows = Math.ceil(deck.length / candidate)
      const score = Math.min(size.width / candidate, size.height / rows * 1.3)
      if (score > best) { columns = candidate; best = score }
    }
    const square = Math.sqrt(deck.length)
    if (Number.isInteger(square) && size.width <= size.height * 1.1) columns = square
  }
  const cardWidth = inline && columns > 0 ? Math.max(0, (frame.width - 6 * (columns - 1)) / columns) : 0
  const mascot = inline ? Math.round(Math.min(72, Math.max(24, cardWidth * 0.42))) : 0
  const exposed = deck.map((card, index) => ({ card, index })).filter(({ card, index }) => (run.found.includes(card.pairId) || run.opened.includes(index) || peeking) && card.text)
  const mismatching = !peeking && run.opened.length === 2 && run.revealUntil !== null && run.revealUntil > now
  return <div ref={frameRef} className={`ap-memory${deck.some(card => (card.text?.length ?? 0) > 40) ? ' ap-memory-long' : ''}`}><div ref={ref} className="am-memory-grid" style={{ '--memory-columns': columns, '--memory-rows': Math.ceil(deck.length / columns), ...(mascot ? { '--memory-mascot': `${mascot}px` } : {}) } as CSSProperties} role="group" aria-label="Kartu Memory">{deck.map((card, index) => {
    const matched = run.found.includes(card.pairId)
    const openedHere = run.opened.includes(index)
    const open = matched || openedHere || peeking
    const mismatch = mismatching && openedHere && !matched
    return <button type="button" key={index} className={`am-memory-card am-memory-tone-${index % 5}${open ? ' is-open' : ''}${matched ? ' is-matched' : ''}${peeking && !matched ? ' is-peeking' : ''}${mismatch ? ' is-mismatch' : ''}`} disabled={matched || peeking || run.opened.length >= 2} aria-pressed={open} aria-label={open ? `Kartu ${index + 1}: ${card.text}` : `Kartu ${index + 1}, tertutup`} onClick={() => onAction({ kind: 'flip', index })}><span className="am-memory-inner" aria-hidden="true"><span className="am-memory-back"><img className="am-memory-mascot" src="/assets/mascots/arcade-reader-v1.webp" alt="" width="512" height="512" draggable={false} /><small>UTIPLAY</small></span><span className="am-memory-front"><span className="ap-tile-text">{open ? card.text : null}</span>{matched && <Icon name="check" />}{mismatch && <span className="am-memory-oops">×</span>}</span></span></button>
  })}</div><div className="ap-memory-details">{!inline && exposed.length ? <ReadMore title="Kartu terbuka" label="Baca kartu terbuka">{exposed.map(({ card, index }) => 'Kartu ' + (index + 1) + ': ' + card.text).join('\n')}</ReadMore> : <span>{run.memoryPenalty === false ? 'Balik dua kartu untuk mencari pasangan.' : <>Balik dua kartu untuk mencari pasangan. Salah pasangan: −{MEMORY_MISTAKE_POINTS} poin &amp; −{MEMORY_MISTAKE_MS / 1000} detik.</>}</span>}</div></div>
}

type MatchLine = { id: string; x1: number; y1: number; x2: number; y2: number; color: string }
const MATCH_LINE_COLORS = ['#38bdf8', '#fbbf24', '#fb7185', '#c5ff75', '#a78bfa']

function MatchingChallenge({ question, run, onAction, presentation }: Props & { question: PairQuestion }) {
  const { inline } = useContext(GameReadingContext)
  const [ref, size] = useElementSize<HTMLDivElement>()
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState<string | null>(null)
  const [lines, setLines] = useState<MatchLine[]>([])
  const activeLeft = left && !run.found.includes(left) ? left : null
  const rightOptions = run.orders[run.index].map(index => presentation?.matchingRight?.[index] ?? {
    id: question.pairs[index].id, text: question.pairs[index].right, matched: run.found.includes(question.pairs[index].id),
  })
  const longText = question.pairs.some(pair => pair.left.length > 40) || rightOptions.some(pair => pair.text.length > 40)
  // Let ordinary pairs share the available height; reserve taller rows for long text on narrow screens.
  const rowHeight = longText && size.width < 700 ? 104 : 44
  const rows = question.pairs.length
  const shortBoard = size.height > 0 && size.height < 480
  const matchGap = inline ? (shortBoard ? 4 : rows <= 4 ? 22 : rows <= 5 ? 18 : 12) : 0
  const matchRowHeight = inline ? Math.round(Math.max(shortBoard ? 12 : 30, Math.min(shortBoard ? 140 : 88, (size.height - 28 - matchGap * (rows - 1)) / Math.max(1, rows)))) : 0
  const foundRef = useRef(run.found)
  foundRef.current = run.found
  const frameRef = useRef(0)
  const measureLines = useCallback(() => {
    frameRef.current = 0
    const wrap = ref.current, leftCol = leftRef.current, rightCol = rightRef.current
    if (!wrap || !leftCol || !rightCol) return
    const box = wrap.getBoundingClientRect()
    const collect = (root: HTMLElement) => new Map(Array.from(root.querySelectorAll<HTMLElement>('[data-match-id]')).map(el => [el.dataset.matchId ?? '', el]))
    const leftMap = collect(leftCol), rightMap = collect(rightCol)
    const next: MatchLine[] = []
    foundRef.current.forEach((id, index) => {
      const a = leftMap.get(id), b = rightMap.get(id)
      if (!a || !b) return
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
      next.push({ id, x1: ra.right - box.left, y1: ra.top + ra.height / 2 - box.top, x2: rb.left - box.left, y2: rb.top + rb.height / 2 - box.top, color: MATCH_LINE_COLORS[index % MATCH_LINE_COLORS.length] })
    })
    setLines(previous => previous.length === next.length && previous.every((line, i) => line.id === next[i].id && line.color === next[i].color && Math.abs(line.x1 - next[i].x1) < .5 && Math.abs(line.y1 - next[i].y1) < .5 && Math.abs(line.x2 - next[i].x2) < .5 && Math.abs(line.y2 - next[i].y2) < .5) ? previous : next)
  }, [ref])
  const scheduleLines = useCallback(() => { if (!frameRef.current) frameRef.current = requestAnimationFrame(measureLines) }, [measureLines])
  useLayoutEffect(() => {
    const wrap = ref.current, leftCol = leftRef.current, rightCol = rightRef.current
    if (!wrap || !leftCol || !rightCol) return
    scheduleLines()
    const observer = new ResizeObserver(scheduleLines)
    observer.observe(wrap); observer.observe(leftCol); observer.observe(rightCol)
    const mutations = new MutationObserver(scheduleLines)
    mutations.observe(leftCol, { childList: true, subtree: true })
    mutations.observe(rightCol, { childList: true, subtree: true })
    window.addEventListener('resize', scheduleLines)
    void document.fonts.ready.then(scheduleLines)
    return () => { cancelAnimationFrame(frameRef.current); frameRef.current = 0; observer.disconnect(); mutations.disconnect(); window.removeEventListener('resize', scheduleLines) }
  }, [ref, scheduleLines, question.id])
  useLayoutEffect(() => { scheduleLines() }, [run.found, run.index, inline, rowHeight, scheduleLines])
  return <div ref={ref} className={`am-matching${inline ? ' is-inline' : ''}`} style={{ '--pair-count': question.pairs.length, ...(inline ? { '--match-row-height': `${matchRowHeight}px`, '--match-gap': `${matchGap}px` } : {}) } as CSSProperties}>
    <div ref={leftRef} role="group" aria-label="Sisi kiri">
      <div className="ap-selection-heading"><h3 className="ap-tile-text">{activeLeft && !inline ? question.pairs.find((pair) => pair.id === activeLeft)?.left : 'Pilih kata'}</h3>{activeLeft && !inline && <ReadMore title="Kata terpilih" label="Baca kata terpilih">{question.pairs.find((pair) => pair.id === activeLeft)?.left}</ReadMore>}</div>
      <PagedGrid label="sisi kiri" maxColumns={1} maxRows={5} rowHeight={rowHeight} items={question.pairs.map(pair => ({ key: pair.id, content: <TextButton minimum={inline ? 6 : 10} text={pair.left} data-match-id={pair.id} data-match-side="left" className={`am-token${activeLeft === pair.id ? ' is-selected' : ''}${run.found.includes(pair.id) ? ' is-matched' : ''}`} disabled={run.found.includes(pair.id)} aria-pressed={activeLeft === pair.id} onClick={() => setLeft(pair.id)}>{run.found.includes(pair.id) && <Icon name="check" />}</TextButton> }))} />
    </div>
    <div ref={rightRef} role="group" aria-label="Sisi kanan">
      <div className="ap-selection-heading"><h3>Pasangan</h3></div>
      <PagedGrid label="sisi kanan" maxColumns={1} maxRows={5} rowHeight={rowHeight} items={rightOptions.map(pair => ({ key: pair.id, content: <TextButton minimum={inline ? 6 : 10} text={pair.text} data-match-id={pair.id} data-match-side="right" className={`am-token${pair.matched ? ' is-matched' : ''}`} disabled={pair.matched || activeLeft === null} onClick={() => { if (activeLeft) onAction({ kind: 'match', left: activeLeft, right: pair.id }); setLeft(null) }}>{pair.matched && <Icon name="check" />}</TextButton> }))} />
    </div>
    {lines.length > 0 && <svg className="am-match-lines" aria-hidden="true">{lines.map(line => {
      const middle = (line.x1 + line.x2) / 2
      return <g key={line.id}><path className="am-match-line" d={`M ${line.x1} ${line.y1} C ${middle} ${line.y1}, ${middle} ${line.y2}, ${line.x2} ${line.y2}`} style={{ stroke: line.color }} /><circle className="am-match-dot" cx={line.x1} cy={line.y1} r="6" style={{ stroke: line.color }} /><circle className="am-match-dot" cx={line.x2} cy={line.y2} r="6" style={{ stroke: line.color }} /></g>
    })}</svg>}
  </div>
}

const COMPACT_BANK_LIMIT = 12
const COMPACT_BANK_TEXT = 28

function ScrambleChallenge({ question, run, onAction }: Props & { question: ScrambleQuestion }) {
  const [position, setPosition] = useState<number | null>(null)
  const rowHeight = question.tokens.some(token => token.length > 40) ? 104 : 60
  const compact = question.tokens.length <= 10 && question.tokens.every(token => token.length <= COMPACT_BANK_TEXT)
  const arrange = (order: number[]) => onAction({ kind: 'arrange', order })
  const insert = (index: number, before?: number) => {
    const order = run.arrangement.filter((item) => item !== index)
    const target = before === undefined ? position === null ? order.length : Math.min(position, order.length) : order.indexOf(before)
    order.splice(Math.max(0, target), 0, index)
    arrange(order)
  }
  const bank = run.orders[run.index].filter((index) => !run.arrangement.includes(index))
  return <div className={`am-arrange${compact ? ' is-compact' : ''}`}>
    <div className="ap-arrange-title"><h3>Susunanmu</h3>{question.tokens.length > 10 && <label>Posisi sisipkan <select aria-label="Posisi kata berikutnya" value={position ?? ''} onChange={(event) => setPosition(event.target.value === '' ? null : Number(event.target.value))}><option value="">Terakhir</option>{Array.from({ length: run.arrangement.length + 1 }, (_, index) => <option key={index} value={index}>{index + 1}</option>)}</select></label>}</div><div className={`am-answer-zone${compact ? ' is-flow' : ''}`} role="group" aria-label="Susunan kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') insert(value) }}>
      {!run.arrangement.length && <p>Ketuk kata di bawah atau seret ke sini.</p>}
      {compact
        ? run.arrangement.length > 0 && <div className="am-bank-flow">{run.arrangement.map((index) => <button type="button" key={index} className="am-token am-token-compact" draggable onDragStart={(event) => drag(event, question.id, index)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number' && value !== index) insert(value, index) }} onClick={() => arrange(run.arrangement.filter((item) => item !== index))} aria-label={`Kembalikan kata ${question.tokens[index]}`}><span>{question.tokens[index]}</span></button>)}</div>
        : <PagedGrid sideControls="wide" label="susunan kalimat" minWidth={110} rowHeight={question.tokens.length > 10 ? rowHeight + 34 : rowHeight} items={run.arrangement.map((index) => ({ key: index, content: <div className="ap-arranged-item"><TextButton text={question.tokens[index]} className="am-token" draggable onDragStart={(event) => drag(event, question.id, index)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number' && value !== index) insert(value, index) }} onClick={() => arrange(run.arrangement.filter((item) => item !== index))} aria-label={`Kembalikan kata ${question.tokens[index]}`}><Icon name="close" /></TextButton>{question.tokens.length > 10 && <select className="ap-move-token" aria-label={`Pindahkan kata ${question.tokens[index]} dari posisi ${run.arrangement.indexOf(index) + 1}`} value={run.arrangement.indexOf(index)} onChange={(event) => { const order = run.arrangement.filter((item) => item !== index); order.splice(Number(event.target.value), 0, index); arrange(order) }}>{run.arrangement.map((_, at) => <option key={at} value={at}>Posisi {at + 1}</option>)}</select>}</div> }))} />}
    </div><h3>Bank kata</h3><div className={`am-token-bank${compact ? ' is-flow' : ''}`} role="group" aria-label="Bank kata susun kalimat" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') arrange(run.arrangement.filter((item) => item !== value)) }}>
      {compact
        ? <div className="am-bank-flow">{bank.map((index) => <button type="button" key={index} className="am-token am-token-compact" draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => insert(index)}><span>{question.tokens[index]}</span></button>)}</div>
        : <PagedGrid label="bank kata susun kalimat" minWidth={110} rowHeight={rowHeight} items={bank.map((index) => ({ key: index, content: <TextButton text={question.tokens[index]} className="am-token" draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => insert(index)} /> }))} />}
    </div>
  </div>
}

function FillChallenge({ question, run, onAction, presentation }: Props & { question: FillQuestion }) {
  const [active, setActive] = useState(0)
  const { parts, answers } = fillParts(question.sentence)
  const bank = presentation?.fillBank ?? [...answers, ...question.distractors]
  const { inline } = useContext(GameReadingContext)
  const dense = !inline && (question.sentence.length > 180 || answers.length > 3)
  const compact = bank.length <= COMPACT_BANK_LIMIT && bank.every(text => text.length <= COMPACT_BANK_TEXT)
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
  })}</div>{!inline && <div className="ap-slot-nav">{dense && <><button type="button" className="ws-icon-button" aria-label="Isian sebelumnya" disabled={active === 0} onClick={() => setActive(active - 1)}><Icon name="arrowLeft" /></button><span>Isian {active + 1}/{answers.length}</span><button type="button" className="ws-icon-button" aria-label="Isian berikutnya" disabled={active + 1 === answers.length} onClick={() => setActive(active + 1)}><Icon name="arrowRight" /></button></>}<ReadMore title="Kalimat lengkap" label="Baca kalimat">{visibleSentence}</ReadMore></div>}</div><h3>Bank kata</h3><div className={`am-token-bank${compact ? ' is-flow' : ''}`} role="group" aria-label="Bank kata isian">{compact ? <div className="am-bank-flow">{run.orders[run.index].map((index) => <button type="button" key={index} className="am-token am-token-compact" disabled={run.fill.includes(index)} draggable={!run.fill.includes(index)} onDragStart={(event) => drag(event, question.id, index)} onClick={() => put(active, index)}><span>{bank[index]}</span></button>)}</div> : <PagedGrid label="bank kata isian" minWidth={110} rowHeight={bank.some(text => text.length > 40) ? 104 : 60} items={run.orders[run.index].map((index) => ({ key: index, content: <TextButton text={bank[index]} className="am-token" disabled={run.fill.includes(index)} draggable={!run.fill.includes(index)} onDragStart={(event) => drag(event, question.id, index)} onClick={() => put(active, index)} /> }))} />}</div></div>
}

function OrderingChallenge({ question, run, onAction }: Props & { question: OrderingQuestion }) {
  const arrange = (order: number[]) => onAction({ kind: 'arrange', order })
  const insert = (index: number, before?: number) => {
    const order = run.arrangement.filter((item) => item !== index)
    const target = before === undefined ? order.length : Math.max(0, order.indexOf(before))
    order.splice(target, 0, index)
    arrange(order)
  }
  const move = (position: number, delta: number) => {
    const target = position + delta
    if (target < 0 || target >= run.arrangement.length) return
    const order = [...run.arrangement]
    ;[order[position], order[target]] = [order[target], order[position]]
    arrange(order)
  }
  const bank = run.orders[run.index].filter((index) => !run.arrangement.includes(index))
  const full = run.arrangement.length === question.items.length
  return <div className="am-ordering">
    <p className="am-ordering-prompt">{question.prompt}</p>
    <div className="ap-arrange-title"><h3>Urutanmu</h3>{run.arrangement.length > 0 && <button type="button" className="am-order-clear" onClick={() => arrange([])}><Icon name="close" /><span>Kosongkan</span></button>}</div>
    <ol className="am-order-zone" aria-label="Urutan jawaban" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') insert(value) }}>
      {!run.arrangement.length && <li className="am-order-empty">Ketuk atau seret item di bawah ke sini sesuai urutan yang benar.</li>}
      {run.arrangement.map((index, position) => {
        const text = question.items[index]
        const correct = run.found.includes(`pos-${position}`)
        return <li key={index} className="am-order-row">
          <div className={`am-token am-order-token${correct ? ' is-matched' : ''}${full && !correct ? ' is-wrong' : ''}`} draggable onDragStart={(event) => drag(event, question.id, index)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number' && value !== index) insert(value, index) }}>
            <button type="button" className="am-order-remove" onClick={() => arrange(run.arrangement.filter((item) => item !== index))} aria-label={`Urutan ${position + 1}: ${text}${correct ? ', sudah benar' : ''}. Ketuk untuk mengembalikan ke bank`}><span className="am-order-num" aria-hidden="true">{position + 1}</span><span className="ap-tile-text">{text}</span>{correct && <Icon name="check" />}</button>
            <span className="am-order-moves">
              <button type="button" aria-label={`Geser ${text} ke kiri`} disabled={position === 0} onClick={() => move(position, -1)}><Icon name="chevronLeft" /></button>
              <button type="button" aria-label={`Geser ${text} ke kanan`} disabled={position === run.arrangement.length - 1} onClick={() => move(position, 1)}><Icon name="chevronRight" /></button>
            </span>
          </div>
        </li>
      })}
    </ol>
    <h3>Bank item</h3>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank item urutan" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'number') arrange(run.arrangement.filter((item) => item !== value)) }}>
      {bank.length ? <div className="am-bank-flow">{bank.map((index) => <button type="button" key={index} className="am-token am-token-compact" draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => insert(index)} aria-label={`Tambahkan ${question.items[index]}`}><span>{question.items[index]}</span></button>)}</div> : <p className="am-order-done">Semua item sudah ada di urutanmu. Ketuk item di atas atau geser untuk mengganti posisinya.</p>}
    </div>
  </div>
}

function HotspotChallenge({ question, run, onAction, presentation }: Props & { question: HotspotQuestion }) {
  const { inline } = useContext(GameReadingContext)
  const [selected, setSelected] = useState<number | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const labels = presentation?.hotspotLabels ?? question.spots.map((spot) => spot.label)
  const active = selected !== null && !run.fill.includes(selected) ? selected : null
  const bank = run.orders[run.index].filter((index) => !run.fill.includes(index))
  const put = (slot: number, index: number | null) => {
    const values = run.fill.map((value, at) => at === slot ? index : value)
    if (index !== null) {
      for (let at = 0; at < values.length; at++) if (at !== slot && values[at] === index) values[at] = null
    }
    onAction({ kind: 'label', values })
    setSelected(null)
  }
  const fit = ratio && Number.isFinite(ratio) && ratio > 0 ? ratio : 1.5
  const canvasStyle = inline ? undefined : ({ width: `min(100cqw, calc(100cqh * ${fit}))`, aspectRatio: `${fit}` } as CSSProperties)
  return <div className={`am-hotspot${inline ? ' is-inline' : ''}`}>
    <p className="am-hotspot-prompt">{question.prompt}</p>
    <div className="am-hotspot-frame">
      <div className="am-hotspot-canvas" style={canvasStyle}>
        <img {...arcadeImageAttributes(question.imageUrl)} alt={question.imageAlt} draggable={false} onLoad={(event) => { const img = event.currentTarget; if (img.naturalWidth > 0 && img.naturalHeight > 0) setRatio(img.naturalWidth / img.naturalHeight) }} />
        {question.spots.map((spot, slot) => {
          const value = run.fill[slot]
          const filled = value !== null && value !== undefined
          const correct = run.found.includes(spot.id)
          const x = spot.x < 24 ? '-16%' : spot.x > 76 ? '-84%' : '-50%'
          const y = spot.y < 14 ? '-16%' : spot.y > 86 ? '-84%' : '-50%'
          return <button type="button" key={spot.id} className={`am-hotspot-spot${filled ? ' is-filled' : ''}${correct ? ' is-matched' : ''}${filled && !correct ? ' is-wrong' : ''}${active !== null && !correct ? ' is-ready' : ''}`} style={{ left: `${spot.x}%`, top: `${spot.y}%`, '--hotspot-shift': `translate(${x}, ${y})` } as CSSProperties} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const droppedValue = dropped(event, question.id); if (typeof droppedValue === 'number' && droppedValue >= 0 && droppedValue < labels.length && !run.fill.includes(droppedValue)) put(slot, droppedValue) }} onClick={() => { if (active !== null) put(slot, active); else if (filled) put(slot, null) }} aria-label={`Titik ${slot + 1}${filled ? `: ${labels[value]}${correct ? ', sudah benar' : ', belum tepat'}` : ', kosong'}${active !== null ? `. Pasang label ${labels[active]}` : ''}`}>
            <span className="am-hotspot-pin" aria-hidden="true">{correct ? <Icon name="check" /> : filled ? <Icon name="close" /> : <span>{slot + 1}</span>}</span>
            {filled && <span className="am-hotspot-tag">{labels[value]}</span>}
          </button>
        })}
      </div>
    </div>
    <div className="am-hotspot-head"><h3>Label</h3><span>{active !== null ? `Ketuk titik untuk memasang “${labels[active]}”.` : 'Ketuk label, lalu ketuk titik pada gambar.'}</span></div>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank label diagram">
      {bank.length ? <div className="am-bank-flow">{bank.map((index) => <button type="button" key={index} className={`am-token am-token-compact${active === index ? ' is-selected' : ''}`} draggable onDragStart={(event) => drag(event, question.id, index)} onClick={() => setSelected(active === index ? null : index)} aria-pressed={active === index}><span>{labels[index]}</span></button>)}</div> : <p className="am-hotspot-done">Semua label sudah dipasang. Ketuk titik untuk melepas label yang belum tepat.</p>}
    </div>
  </div>
}

function GroupingChallenge({ question, run, onAction, presentation }: Props & { question: GroupQuestion }) {
  const [selected, setSelected] = useState<string | null>(null)
  const { inline } = useContext(GameReadingContext)
  const items = presentation?.groupItems ?? groupItems(question)
  const remaining = run.orders[run.index].map((index) => items[index]).filter((item) => !run.found.includes(item.id))
  const compact = items.length <= COMPACT_BANK_LIMIT && items.every((item) => item.text.length <= COMPACT_BANK_TEXT)
  const place = (item: string, group: string) => { onAction({ kind: 'group', item, group }); setSelected(null) }
  return <div className="am-sort"><div className="ap-selection-heading"><h3 className="ap-tile-text">{selected ? items.find((item) => item.id === selected)?.text : 'Item yang akan dikelompokkan'}</h3>{selected && !inline && <ReadMore title="Item terpilih" label="Baca item terpilih">{items.find((item) => item.id === selected)?.text}</ReadMore>}</div><div className={`am-token-bank${compact ? ' is-flow' : ''}`} role="group" aria-label="Bank item">{compact
    ? <div className="am-bank-flow">{remaining.map((item) => <button type="button" key={item.id} className={`am-token am-token-compact${selected === item.id ? ' is-selected' : ''}`} aria-pressed={selected === item.id} draggable onDragStart={(event) => { drag(event, question.id, item.id); setSelected(item.id) }} onClick={() => setSelected(item.id)}><span>{item.text}</span></button>)}</div>
    : <PagedGrid sideControls="wide" label="bank item" minWidth={110} rowHeight={items.some(item => item.text.length > 40) ? 104 : 60} items={remaining.map((item) => ({ key: item.id, content: <TextButton text={item.text} className={`am-token${selected === item.id ? ' is-selected' : ''}`} aria-pressed={selected === item.id} draggable onDragStart={(event) => { drag(event, question.id, item.id); setSelected(item.id) }} onClick={() => setSelected(item.id)} /> }))} />}</div>
    <div className="am-sort-table" style={{ '--group-count': question.groups.length } as CSSProperties} role="group" aria-label="Tabel pengelompokan">{question.groups.map((group) => {
      const found = items.filter((item) => item.groupId === group.id && run.found.includes(item.id))
      return <section className="am-sort-column" key={group.id} aria-label={`Kategori ${group.title}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const value = dropped(event, question.id); if (typeof value === 'string') place(value, group.id) }}><h3><span className="ap-tile-text">{group.title}</span><span className="ap-group-count"><ReadMore title={group.title} label={`Lihat isi kategori ${group.title}`} trigger={found.length}>{found.length ? found.map((item) => item.text).join('\n') : 'Belum ada item.'}</ReadMore></span></h3><TextButton text={group.title} className="am-sort-target" aria-label={`Taruh di ${group.title}`} disabled={selected === null} onClick={() => { if (selected !== null) place(selected, group.id) }}><Icon name="arrowRight" /></TextButton><span className="ws-sr-only">{found.map((item) => item.text).join(", ")}</span></section>
    })}</div>
  </div>
}
