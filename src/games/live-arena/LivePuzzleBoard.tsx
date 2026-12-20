import { useCallback, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react'
import { Icon } from '../../ui/Icon'
import { GameReadingContext } from '../shared/game-reading-context'
import { useElementSize } from '../shared/use-element-size'
import type { LivePuzzleChoice, LiveQuestion, LiveSnapshot, LiveWordSearchCell } from '../../services/live-api'
import { fillParts } from '../arcade/content'
import { cellKey, normalizeWord, selectionPath } from '../word-search/engine'
import { liveImageUrl } from '../../services/live-api'

type Props = {
  snapshot: LiveSnapshot
  question: LiveQuestion
  disabled: boolean
  remaining: number
  onAnswer: (choice: LivePuzzleChoice) => void
}

const dragType = 'application/x-utiplay-live'
function drag(event: DragEvent, question: string, value: number | string) {
  event.dataTransfer.setData(dragType, JSON.stringify({ question, value }))
  event.dataTransfer.effectAllowed = 'move'
}
function dropped(event: DragEvent, question: string): unknown {
  event.preventDefault()
  event.stopPropagation()
  try {
    const data = JSON.parse(event.dataTransfer.getData(dragType)) as { question?: string; value?: unknown }
    return data.question === question ? data.value : null
  } catch { return null }
}

/** Papan satu jawaban utuh untuk soal puzzle live (Menjodohkan, Susun Kata, Isian, Kelompok, Urutan, Hotspot, Memory, Cari Kata). */
export function LivePuzzleBoard({ snapshot, question, disabled, remaining, onAnswer }: Props) {
  switch (question.type) {
    case 'matching': return <LiveMatching snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'scramble': return <LiveScramble snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'fill': return <LiveFill snapshot={snapshot} question={question} disabled={disabled} remaining={remaining} onAnswer={onAnswer} />
    case 'grouping': return <LiveGrouping snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'ordering': return <LiveOrdering snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'hotspot': return <LiveHotspot snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'memory': return <LiveMemory snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    case 'word-search': return <LiveWordSearch snapshot={snapshot} question={question} disabled={disabled} onAnswer={onAnswer} />
    default: return null
  }
}

function locked(snapshot: LiveSnapshot, remaining: number): boolean {
  return snapshot.status !== 'active' || snapshot.round_phase !== 'answering' || snapshot.me?.answered === true || remaining <= 0
}

type BoardProps = { snapshot: LiveSnapshot; question: LiveQuestion; disabled: boolean; onAnswer: (choice: LivePuzzleChoice) => void }
const lockedFor = (props: BoardProps): boolean => props.disabled || locked(props.snapshot, Infinity)
const lockedAt = (snapshot: LiveSnapshot, remaining: number): boolean => locked(snapshot, remaining)

function LiveMatching({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const { inline } = useContext(GameReadingContext)
  const [ref, size] = useElementSize<HTMLDivElement>()
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const [pairs, setPairs] = useState<Record<string, string>>({})
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null)
  const selectedLeftRef = useRef<string | null>(null)
  selectedLeftRef.current = selectedLeft
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const myAnswer = question.answer
  const answerPairs = revealed && myAnswer && typeof myAnswer === 'object' && 'pairs' in myAnswer && Array.isArray(myAnswer.pairs)
    ? Object.fromEntries(myAnswer.pairs.map(pair => [pair.left, pair.right]))
    : null
  const rights = snapshot.presentation?.matchingRight ?? []
  const leftItems = question.pairs ?? []
  const pairCount = leftItems.length
  const shortBoard = size.height > 0 && size.height < 480
  const matchGap = inline ? (shortBoard ? 4 : pairCount <= 4 ? 22 : pairCount <= 5 ? 18 : 12) : 0
  const matchRowHeight = inline ? Math.round(Math.max(shortBoard ? 12 : 30, Math.min(shortBoard ? 140 : 88, (size.height - 28 - matchGap * (pairCount - 1)) / Math.max(1, pairCount)))) : 0
  const usedRights = Object.values(pairs)
  const [lines, setLines] = useState<{ id: string; x1: number; y1: number; x2: number; y2: number }[]>([])
  const measure = useCallback(() => {
    const wrap = ref.current, leftCol = leftRef.current, rightCol = rightRef.current
    if (!wrap || !leftCol || !rightCol) return
    const box = wrap.getBoundingClientRect()
    const leftMap = new Map(Array.from(leftCol.querySelectorAll<HTMLElement>('[data-match-left]')).map(el => [el.dataset.matchLeft ?? '', el]))
    const rightMap = new Map(Array.from(rightCol.querySelectorAll<HTMLElement>('[data-match-right]')).map(el => [el.dataset.matchRight ?? '', el]))
    const next = Object.entries(pairs).flatMap(([leftId, rightId]) => {
      const a = leftMap.get(leftId), b = rightMap.get(rightId)
      if (!a || !b) return []
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
      return [{ id: leftId, x1: ra.right - box.left, y1: ra.top + ra.height / 2 - box.top, x2: rb.left - box.left, y2: rb.top + rb.height / 2 - box.top }]
    })
    setLines(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next)
  }, [ref, pairs])
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(measure)
    const observer = new ResizeObserver(measure)
    if (ref.current) observer.observe(ref.current)
    if (leftRef.current) observer.observe(leftRef.current)
    if (rightRef.current) observer.observe(rightRef.current)
    window.addEventListener('resize', measure)
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [measure, ref])
  // Titik kiri lalu titik kanan: pasangan terbentuk; ketuk titik kiri lagi untuk melepas.
  const pickLeft = (id: string) => {
    if (blocked || revealed) return
    if (pairs[id] !== undefined) { const next = { ...pairs }; delete next[id]; setPairs(next); return }
    if (selectedLeftRef.current === id) { setSelectedLeft(null); return }
    setSelectedLeft(id)
  }
  const pickRight = (id: string) => {
    if (blocked || revealed || usedRights.includes(id)) return
    const leftId = selectedLeftRef.current
    if (leftId === null || pairs[leftId] !== undefined) return
    setPairs(current => ({ ...current, [leftId]: id }))
    setSelectedLeft(null)
  }
  return <div ref={ref} className={`am-matching${inline ? ' is-inline' : ''}`} style={{ '--pair-count': pairCount, ...(inline ? { '--match-row-height': `${matchRowHeight}px`, '--match-gap': `${matchGap}px` } : {}) } as CSSProperties}>
    <div ref={leftRef} role="group" aria-label="Sisi kiri">
      <div className="ap-selection-heading"><h3 className="ap-tile-text">{answerPairs ? 'Pasangan jawaban' : selectedLeft ? leftItems.find(pair => pair.id === selectedLeft)?.left : 'Pilih kata kiri'}</h3></div>
      <div className="ap-inline-grid" style={{ '--pair-count': pairCount } as CSSProperties}>
        {leftItems.map(pair => {
          const connected = pairs[pair.id] !== undefined
          return <div key={pair.id} className="ap-page-item ap-tile"><button type="button" data-match-left={pair.id} className={`am-token${selectedLeft === pair.id ? ' is-selected' : ''}${connected || (revealed && answerPairs) ? ' is-matched' : ''}`} disabled={blocked || revealed} aria-pressed={selectedLeft === pair.id} onClick={() => pickLeft(pair.id)}><span>{pair.left}</span>{revealed && answerPairs ? <small>{answerPairs[pair.left]}</small> : connected && <Icon name="check" />}</button></div>
        })}
      </div>
    </div>
    <div ref={rightRef} role="group" aria-label="Sisi kanan">
      <div className="ap-selection-heading"><h3>Pasangan</h3></div>
      <div className="ap-inline-grid" style={{ '--pair-count': pairCount } as CSSProperties}>
        {rights.map(right => {
          const connected = usedRights.includes(right.id)
          return <div key={right.id} className="ap-page-item ap-tile"><button type="button" data-match-right={right.id} className={`am-token${connected ? ' is-matched' : ''}`} disabled={blocked || revealed || usedRights.includes(right.id) || selectedLeft === null} aria-label={`${right.text}${selectedLeft && !connected ? ` untuk ${leftItems.find(pair => pair.id === selectedLeft)?.left}` : ''}`} onClick={() => pickRight(right.id)}><span>{right.text}</span>{connected && <Icon name="check" />}</button></div>
        })}
      </div>
    </div>
    {lines.length > 0 && <svg className="am-match-lines" aria-hidden="true">{lines.map((line, index) => {
      const middle = (line.x1 + line.x2) / 2
      const color = ['#38bdf8', '#fbbf24', '#fb7185', '#c5ff75', '#a78bfa'][index % 5]
      return <g key={line.id}><path className="am-match-line" d={`M ${line.x1} ${line.y1} C ${middle} ${line.y1}, ${middle} ${line.y2}, ${line.x2} ${line.y2}`} style={{ stroke: color }} /><circle className="am-match-dot" cx={line.x1} cy={line.y1} r="6" style={{ stroke: color }} /><circle className="am-match-dot" cx={line.x2} cy={line.y2} r="6" style={{ stroke: color }} /></g>
    })}</svg>}
    <p className="live-puzzle-hint">{answerPairs ? 'Pasangan benar ditampilkan di kartu kiri.' : 'Ketuk kata kiri lalu pasangannya di kanan. Semua pasangan dikirim sekaligus.'}</p>
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={Object.keys(pairs).length !== pairCount} onClick={() => onAnswer({ pairs: leftItems.map(pair => pairs[pair.id]) })}>Kirim pasangan</button>}
  </div>
}

function LiveScramble({ snapshot, question, disabled, onAnswer }: BoardProps & { snapshot: LiveSnapshot }) {
  const tokens = question.tokens ?? []
  const [order, setOrder] = useState<number[]>([])
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const result = question.answer
  const correctItems = revealed && result && typeof result === 'object' && 'items' in result ? result.items : null
  const insert = (index: number) => { if (!blocked && !revealed && !order.includes(index)) setOrder(current => [...current, index]) }
  const remove = (index: number) => { if (!blocked && !revealed) setOrder(current => current.filter(item => item !== index)) }
  const move = (position: number, delta: number) => {
    if (blocked || revealed) return
    const target = position + delta
    if (target < 0 || target >= order.length) return
    setOrder(current => { const next = [...current]; [next[position], next[target]] = [next[target], next[position]]; return next })
  }
  const bank = tokens.map((_, index) => index).filter(index => !order.includes(index))
  return <div className="am-arrange is-live">
    <div className="ap-arrange-title"><h3>Susunanmu</h3></div>
    <div className="am-answer-zone" role="group" aria-label="Susunan jawaban">
      {!order.length && <p>Ketuk kata di bank sesuai urutan yang benar.</p>}
      {order.length > 0 && <div className="am-live-arrange-row">{order.map((index, position) => <div key={index} className="am-live-arrange-item">
        <button type="button" className="am-token am-token-compact" onClick={() => remove(index)} aria-label={`Kembalikan ${tokens[index]} ke bank`}><span>{tokens[index]}</span></button>
        <span className="am-live-moves"><button type="button" aria-label={`Geser ${tokens[index]} ke kiri`} disabled={position === 0 || blocked || revealed} onClick={() => move(position, -1)}><Icon name="chevronLeft" /></button><button type="button" aria-label={`Geser ${tokens[index]} ke kanan`} disabled={position === order.length - 1 || blocked || revealed} onClick={() => move(position, 1)}><Icon name="chevronRight" /></button></span>
      </div>)}</div>}
    </div>
    <h3>Bank kata</h3>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank kata">
      {bank.length ? <div className="am-bank-flow">{bank.map(index => <button type="button" key={index} className="am-token am-token-compact" disabled={blocked || revealed} draggable={!blocked && !revealed} onDragStart={event => drag(event, question.title, index)} onClick={() => insert(index)}><span>{tokens[index]}</span></button>)}</div> : !revealed && <p>Semua kata sudah disusun. Ketuk kata untuk mengembalikannya.</p>}
    </div>
    {revealed && correctItems && <p className="live-puzzle-answer" role="status">Jawaban benar: <strong>{correctItems.join(' ')}</strong></p>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={order.length !== tokens.length} onClick={() => onAnswer({ order })}>Kirim susunan</button>}
  </div>
}

function LiveFill({ snapshot, question, disabled, remaining, onAnswer }: BoardProps & { remaining: number }) {
  const bank = snapshot.presentation?.fillBank ?? []
  const { parts, answers } = fillParts(question.sentence ?? '')
  const slots = answers.length
  const [fill, setFill] = useState<(number | null)[]>(() => Array.from({ length: slots }, () => null))
  const [active, setActive] = useState(0)
  const [checked, setChecked] = useState<'idle' | 'wrong'>('idle')
  const blocked = disabled || lockedAt(snapshot, remaining)
  const response = question.answer
  const shown = response && typeof response === 'object' && 'words' in response ? response.words : null
  const put = (slot: number, value: number | null) => {
    if (blocked) return
    const values = fill.map((item, at) => at === slot ? (value !== null && fill.includes(value) ? null : value) : item)
    setFill(values)
    setChecked('idle')
    if (value !== null) {
      const next = values.findIndex(item => item === null)
      setActive(next === -1 ? slot : next)
    }
  }
  const complete = fill.every(value => value !== null)
  const submit = () => { if (complete) { setChecked('wrong'); onAnswer({ values: fill }) } }
  const visibleSentence = parts.map((part, index) => index % 2 === 0 ? part : fill[(index - 1) / 2] === null ? ` [Isian ${(index + 1) / 2}] ` : bank[fill[(index - 1) / 2]!]).join('')
  return <div className="am-fill is-live">
    <div className="ap-sentence-area">
      <div className="am-fill-sentence" aria-label="Kalimat rumpang">{parts.map((part, index) => {
        if (index % 2 === 0) return <span className="ap-sentence-context" key={index}>{part}</span>
        const slot = (index - 1) / 2
        const value = fill[slot]
        return <span key={index} className="am-fill-slot"><button type="button" className={`am-token${active === slot ? ' is-selected' : ''}`} disabled={blocked} aria-label={`Isian ${slot + 1}${value === null ? ', kosong' : `: ${bank[value]}`}`} aria-pressed={active === slot} onClick={() => setActive(slot)}><span>{value === null ? `(${slot + 1}) …` : bank[value]}</span></button>{value !== null && !blocked && <button type="button" className="ws-icon-button" aria-label={`Kosongkan isian ${slot + 1}`} onClick={() => put(slot, null)}><Icon name="close" /></button>}</span>
      })}</div>
      {!blocked && <p className="live-puzzle-preview" aria-live="polite"><span className="ws-sr-only">Kalimat sementara: </span>{visibleSentence}</p>}
    </div>
    <h3>Bank kata</h3>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank kata isian">
      <div className="am-bank-flow">{bank.map((word, index) => <button type="button" key={index} className="am-token am-token-compact" disabled={blocked || fill.includes(index)} onClick={() => put(active, index)}><span>{word}</span></button>)}</div>
    </div>
    {shown && <p className="live-puzzle-answer" role="status">Jawaban benar: <strong>{shown.join(', ')}</strong></p>}
    {!blocked && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={!complete} onClick={submit}>{checked === 'wrong' ? 'Coba kirim lagi' : 'Kirim isian'}</button>}
  </div>
}

function LiveGrouping({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const items = snapshot.presentation?.groupItems ?? []
  const groups = question.groups ?? []
  const [assign, setAssign] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const result = question.answer
  const correctGroups = revealed && result && typeof result === 'object' && 'groups' in result ? result.groups : null
  const remainingItems = items.filter(item => !assign[item.id])
  const assignTo = (groupId: string) => { if (selected && !blocked && !revealed) { setAssign(current => ({ ...current, [selected]: groupId })); setSelected(null) } }
  const allPlaced = items.length > 0 && items.every(item => assign[item.id])
  return <div className="am-sort is-live">
    <div className="ap-selection-heading"><h3 className="ap-tile-text">{selected ? items.find(item => item.id === selected)?.text : 'Pilih item lalu ketuk kelompoknya'}</h3></div>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank item">
      {remainingItems.length ? <div className="am-bank-flow">{remainingItems.map(item => <button type="button" key={item.id} className={`am-token am-token-compact${selected === item.id ? ' is-selected' : ''}`} aria-pressed={selected === item.id} disabled={blocked || revealed} onClick={() => setSelected(selected === item.id ? null : item.id)}><span>{item.text}</span></button>)}</div> : <p>{revealed ? 'Semua item sudah dikelompokkan.' : 'Semua item sudah ditempatkan. Ketuk item di kolom untuk mengembalikannya.'}</p>}
    </div>
    <div className="am-sort-table" style={{ '--group-count': groups.length } as CSSProperties} role="group" aria-label="Tabel pengelompokan">
      {groups.map(group => {
        const placed = items.filter(item => assign[item.id] === group.id)
        return <section className="am-sort-column" key={group.id} aria-label={`Kategori ${group.title}`} onDragOver={event => event.preventDefault()} onDrop={event => { const droppedValue = dropped(event, question.title); if (typeof droppedValue === 'string' && !blocked && !revealed) { setAssign(current => ({ ...current, [droppedValue]: group.id })); setSelected(null) } }}>
          <h3><span className="ap-tile-text">{group.title}</span></h3>
          <div className="am-live-placed">{placed.length ? placed.map(item => <button type="button" key={item.id} className="am-token am-token-compact" disabled={blocked || revealed} onClick={() => { if (!blocked && !revealed) { const next = { ...assign }; delete next[item.id]; setAssign(next) } }} aria-label={`Kembalikan ${item.text} dari ${group.title}`}><span>{item.text}</span></button>) : <span className="am-live-empty">Belum ada item</span>}</div>
          <button type="button" className="am-sort-target" disabled={blocked || revealed || selected === null} onClick={() => assignTo(group.id)}><span>Taruh di {group.title}</span><Icon name="arrowRight" /></button>
        </section>
      })}
    </div>
    {correctGroups && <div className="live-puzzle-answer" role="status">{correctGroups.map(group => <p key={group.title}><strong>{group.title}:</strong> {group.items.join(', ')}</p>)}</div>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={!allPlaced} onClick={() => onAnswer({ groups: items.map(item => assign[item.id]) })}>Kirim kelompok</button>}
  </div>
}

function LiveOrdering({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const items = question.items ?? []
  const [order, setOrder] = useState<number[]>([])
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const result = question.answer
  const correctItems = revealed && result && typeof result === 'object' && 'items' in result ? result.items : null
  const insert = (index: number) => { if (!blocked && !revealed && !order.includes(index)) setOrder(current => [...current, index]) }
  const remove = (index: number) => { if (!blocked && !revealed) setOrder(current => current.filter(item => item !== index)) }
  const move = (position: number, delta: number) => {
    if (blocked || revealed) return
    const target = position + delta
    if (target < 0 || target >= order.length) return
    setOrder(current => { const next = [...current]; [next[position], next[target]] = [next[target], next[position]]; return next })
  }
  const bank = items.map((_, index) => index).filter(index => !order.includes(index))
  return <div className="am-ordering is-live">
    <div className="ap-arrange-title"><h3>Urutanmu</h3>{order.length > 0 && !blocked && !revealed && <button type="button" className="am-order-clear" onClick={() => setOrder([])}><Icon name="close" /><span>Kosongkan</span></button>}</div>
    <ol className="am-order-zone" aria-label="Urutan jawaban">
      {!order.length && <li className="am-order-empty">Ketuk atau seret item di bawah ke sini sesuai urutan yang benar.</li>}
      {order.map((index, position) => <li key={index} className="am-order-row">
        <div className="am-token am-order-token">
          <button type="button" className="am-order-remove" disabled={blocked || revealed} onClick={() => remove(index)} aria-label={`Urutan ${position + 1}: ${items[index]}. Ketuk untuk mengembalikan ke bank`}><span className="am-order-num" aria-hidden="true">{position + 1}</span><span className="ap-tile-text">{items[index]}</span></button>
          <span className="am-order-moves"><button type="button" aria-label={`Geser ${items[index]} ke kiri`} disabled={position === 0 || blocked || revealed} onClick={() => move(position, -1)}><Icon name="chevronLeft" /></button><button type="button" aria-label={`Geser ${items[index]} ke kanan`} disabled={position === order.length - 1 || blocked || revealed} onClick={() => move(position, 1)}><Icon name="chevronRight" /></button></span>
        </div>
      </li>)}
    </ol>
    <h3>Bank item</h3>
    <div className="am-token-bank is-flow" role="group" aria-label="Bank item urutan" onDragOver={event => event.preventDefault()} onDrop={event => { const value = dropped(event, question.title); if (typeof value === 'number') remove(value) }}>
      {bank.length ? <div className="am-bank-flow">{bank.map(index => <button type="button" key={index} className="am-token am-token-compact" disabled={blocked || revealed} draggable={!blocked && !revealed} onDragStart={event => drag(event, question.title, index)} onClick={() => insert(index)} aria-label={`Tambahkan ${items[index]}`}><span>{items[index]}</span></button>)}</div> : !revealed && <p className="am-order-done">Semua item sudah ada di urutanmu.</p>}
    </div>
    {correctItems && <p className="live-puzzle-answer" role="status">Urutan benar: <strong>{correctItems.join(' → ')}</strong></p>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={order.length !== items.length} onClick={() => onAnswer({ order })}>Kirim urutan</button>}
  </div>
}

function LiveHotspot({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const { inline } = useContext(GameReadingContext)
  const spots = question.spots ?? []
  const labels = snapshot.presentation?.hotspotLabels ?? []
  const [assigned, setAssigned] = useState<Record<number, number>>({})
  const [selected, setSelected] = useState<number | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const result = question.answer
  const correctLabels = revealed && result && typeof result === 'object' && 'labels' in result ? result.labels : null
  const used = Object.values(assigned)
  const active = selected !== null && !used.includes(selected) ? selected : null
  const bank = labels.map((_, index) => index).filter(index => !used.includes(index))
  const put = (slot: number, value: number | null) => {
    if (blocked || revealed) return
    setAssigned(current => {
      const next = { ...current }
      if (value === null) {
        delete next[slot]
      } else {
        for (const [at, label] of Object.entries(next)) {
          if (label === value) delete next[Number(at)]
        }
        next[slot] = value
      }
      return next
    })
    setSelected(null)
  }
  const complete = spots.every((_, index) => assigned[index] !== undefined)
  const fit = ratio && Number.isFinite(ratio) && ratio > 0 ? ratio : 1.5
  const canvasStyle = inline ? undefined : ({ width: `min(100cqw, calc(100cqh * ${fit}))`, aspectRatio: `${fit}` } as CSSProperties)
  return <div className={`am-hotspot is-live${inline ? ' is-inline' : ''}`}>
    <div className="am-hotspot-frame">
      <div className="am-hotspot-canvas" style={canvasStyle}>
        <img src={liveImageUrl(question.imageUrl ?? '')} alt={question.imageAlt ?? 'Gambar diagram'} draggable={false} onLoad={event => { const img = event.currentTarget; if (img.naturalWidth > 0 && img.naturalHeight > 0) setRatio(img.naturalWidth / img.naturalHeight) }} />
        {spots.map((spot, slot) => {
          const value = assigned[slot]
          const filled = value !== undefined
          const correct = correctLabels ? correctLabels[slot]?.label === spot.label : false
          const x = spot.x < 24 ? '-16%' : spot.x > 76 ? '-84%' : '-50%'
          const y = spot.y < 14 ? '-16%' : spot.y > 86 ? '-84%' : '-50%'
          return <button type="button" key={spot.id} className={`am-hotspot-spot${filled ? ' is-filled' : ''}${revealed && correct ? ' is-matched' : ''}${revealed && filled && !correct ? ' is-wrong' : ''}${active !== null && !filled ? ' is-ready' : ''}`} style={{ left: `${spot.x}%`, top: `${spot.y}%`, '--hotspot-shift': `translate(${x}, ${y})` } as CSSProperties} disabled={blocked || revealed} onDragOver={event => event.preventDefault()} onDrop={event => { const droppedValue = dropped(event, question.title); if (typeof droppedValue === 'number' && droppedValue >= 0 && droppedValue < labels.length && !used.includes(droppedValue)) put(slot, droppedValue) }} onClick={() => { if (active !== null) put(slot, active); else if (filled) put(slot, null) }} aria-label={`Titik ${slot + 1}${filled ? `: ${labels[value]}${revealed ? correct ? ', sudah benar' : ', belum tepat' : ''}` : ', kosong'}${active !== null ? `. Pasang label ${labels[active]}` : ''}`}>
            <span className="am-hotspot-pin" aria-hidden="true">{revealed && correct ? <Icon name="check" /> : filled ? <span>{slot + 1}</span> : <span>{slot + 1}</span>}</span>
            {filled && <span className="am-hotspot-tag">{labels[value]}</span>}
          </button>
        })}
      </div>
    </div>
    <div className="am-hotspot-side">
      <div className="am-hotspot-head"><h3>Label</h3><span>{active !== null ? `Ketuk titik untuk memasang “${labels[active]}”.` : 'Ketuk label, lalu ketuk titik pada gambar.'}</span></div>
      <div className="am-token-bank is-flow" role="group" aria-label="Bank label diagram">
        {bank.length ? <div className="am-bank-flow">{bank.map(index => <button type="button" key={index} className={`am-token am-token-compact${active === index ? ' is-selected' : ''}`} disabled={blocked || revealed} draggable={!blocked && !revealed} onDragStart={event => drag(event, question.title, index)} onClick={() => setSelected(active === index ? null : index)} aria-pressed={active === index}><span>{labels[index]}</span></button>)}</div> : !revealed && <p className="am-hotspot-done">Semua label sudah dipasang. Ketuk titik untuk melepas label.</p>}
      </div>
    </div>
    {correctLabels && <div className="live-puzzle-answer" role="status">{correctLabels.map(spot => <p key={spot.point}><strong>Titik {spot.point}:</strong> {spot.label}</p>)}</div>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={!complete} onClick={() => onAnswer({ labels: spots.map((_, index) => assigned[index]) })}>Kirim label</button>}
  </div>
}

function LiveMemory({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const deck = snapshot.presentation?.memoryDeck ?? []
  const [matches, setMatches] = useState<[number, number][]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const result = question.answer
  const answerPairs = revealed && result && typeof result === 'object' && 'pairs' in result && Array.isArray(result.pairs) ? result.pairs : null
  const pairKey = (a: string, b: string) => (a <= b ? `${a}|${b}` : `${b}|${a}`)
  const correctKeys = new Set((answerPairs ?? []).map(pair => pairKey(normalizeWord(pair.left), normalizeWord(pair.right))))
  const textOf = (index: number) => deck.find(card => card.index === index)?.text ?? ''
  const pairIsCorrect = (match: [number, number]) => correctKeys.has(pairKey(normalizeWord(textOf(match[0])), normalizeWord(textOf(match[1]))))
  const paired = (index: number) => matches.some(match => match.includes(index))
  const pairOf = (index: number) => matches.find(match => match.includes(index))
  const pick = (index: number) => {
    if (blocked || revealed) return
    const existing = matches.findIndex(match => match.includes(index))
    if (existing !== -1) {
      setMatches(current => current.filter((_, at) => at !== existing))
      if (selected === index) setSelected(null)
      return
    }
    if (selected === null) { setSelected(index); return }
    if (selected === index) { setSelected(null); return }
    setMatches(current => [...current, [selected, index]])
    setSelected(null)
  }
  const total = Math.floor(deck.length / 2)
  const complete = total > 0 && deck.every(card => paired(card.index))
  return <div className="am-memory is-live" style={{ '--memory-cols': deck.length <= 6 ? 3 : deck.length <= 8 ? 4 : deck.length <= 12 ? 4 : 5 } as CSSProperties}>
    <div className="ap-selection-heading"><h3>{revealed ? 'Pasangan kartu' : `Ketuk dua kartu berpasangan · ${matches.length}/${total}`}</h3></div>
    <div className="am-memory-grid" role="group" aria-label="Kartu memory">
      {deck.map(card => {
        const match = pairOf(card.index)
        const status = revealed && match ? (pairIsCorrect(match) ? ' is-matched' : ' is-wrong') : match ? ' is-matched' : ''
        return <button type="button" key={card.index} data-memory-card={card.index} className={`am-token am-memory-card${selected === card.index ? ' is-selected' : ''}${status}`} disabled={blocked || revealed} aria-pressed={selected === card.index} aria-label={`${card.text}${selected === card.index ? ', dipilih' : match ? ', sudah dipasang' : ''}`} onClick={() => pick(card.index)}>
          <span>{card.text}</span>{match && <Icon name={revealed && !pairIsCorrect(match) ? 'close' : 'check'} />}
        </button>
      })}
    </div>
    <p className="live-puzzle-hint">{revealed ? 'Pasangan yang benar ditandai hijau di papan.' : 'Semua kartu terbuka. Ketuk pasangan yang cocok; ketuk kartu terpasang untuk melepasnya.'}</p>
    {revealed && answerPairs && <p className="live-puzzle-answer" role="status">Jawaban benar: <strong>{answerPairs.map(pair => `${pair.left} → ${pair.right}`).join('; ')}</strong></p>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={!complete} onClick={() => onAnswer({ matches })}>Kirim pasangan</button>}
  </div>
}

function LiveWordSearch({ snapshot, question, disabled, onAnswer }: BoardProps) {
  const data = snapshot.presentation?.wordSearch
  const size = data?.size ?? 0
  const grid = data?.grid ?? []
  const words = data?.words ?? []
  const [found, setFound] = useState<{ start: LiveWordSearchCell; end: LiveWordSearchCell; word: string }[]>([])
  const [origin, setOrigin] = useState<LiveWordSearchCell | null>(null)
  const [note, setNote] = useState('')
  const blocked = lockedFor({ snapshot, question, disabled, onAnswer })
  const revealed = snapshot.round_phase === 'revealed'
  const placements = revealed ? data?.placements ?? [] : []
  const foundWords = new Set(found.map(item => item.word))
  const foundKeys = new Set(found.flatMap(item => selectionPath(item.start, item.end, size).map(cellKey)))
  const answerKeys = new Set(placements.flatMap(placement => placement.cells.map(cellKey)))
  const pick = (cell: LiveWordSearchCell) => {
    if (blocked || revealed) return
    setNote('')
    if (!origin) { setOrigin(cell); return }
    if (origin.row === cell.row && origin.col === cell.col) { setOrigin(null); return }
    const path = selectionPath(origin, cell, size)
    if (path.length < 2) { setNote('Pilih huruf akhir pada satu garis lurus.'); setOrigin(cell); return }
    const text = normalizeWord(path.map(item => grid[item.row]?.[item.col] ?? '').join(''))
    const reverse = [...text].reverse().join('')
    const target = words.find(word => { const normalized = normalizeWord(word); return !foundWords.has(word) && (normalized === text || normalized === reverse) })
    if (!target) { setNote('Belum cocok dengan kata yang tersisa. Coba lagi.'); setOrigin(null); return }
    setFound(current => [...current, { start: origin, end: cell, word: target }])
    setOrigin(null)
  }
  const complete = words.length > 0 && found.length === words.length
  return <div className="ws-live is-live">
    <div className="ws-live-main">
      <div className="ws-live-grid" role="group" aria-label="Papan cari kata" style={{ '--ws-size': Math.max(1, size) } as CSSProperties}>
        {grid.map((row, r) => row.map((letter, c) => {
          const key = `${r}:${c}`
          const selected = origin?.row === r && origin?.col === c
          const matched = answerKeys.has(key) || foundKeys.has(key)
          return <button type="button" key={key} data-ws-cell={key} className={`ws-live-cell${selected ? ' is-selected' : ''}${matched ? ' is-matched' : ''}`} disabled={blocked || revealed} aria-pressed={selected} aria-label={`${letter}, baris ${r + 1}, kolom ${c + 1}`} onClick={() => pick({ row: r, col: c })}>{letter}</button>
        }))}
      </div>
      <p className="live-puzzle-hint">{revealed ? 'Kata yang benar ditandai hijau di papan.' : origin ? 'Pilih huruf akhir kata pada satu garis lurus.' : 'Ketuk huruf awal lalu huruf akhir setiap kata.'}</p>
      {note && <p className="live-puzzle-note" role="status">{note}</p>}
    </div>
    <aside className="ws-live-side">
      <h3>Kata yang dicari</h3>
      <ul className="ws-live-words" aria-label="Daftar kata">
        {words.map(word => { const done = foundWords.has(word) || revealed; return <li key={word} className={done ? 'is-found' : ''}>{done && <Icon name="check" />}<span>{word}</span></li> })}
      </ul>
    </aside>
    {revealed && words.length > 0 && <p className="live-puzzle-answer" role="status">Jawaban benar: <strong>{words.join(', ')}</strong></p>}
    {!blocked && !revealed && <button type="button" className="ui-button ui-button-primary live-puzzle-submit" disabled={!complete} onClick={() => onAnswer({ answers: found.map(({ start, end }) => ({ start, end })) })}>Kirim jawaban</button>}
  </div>
}
