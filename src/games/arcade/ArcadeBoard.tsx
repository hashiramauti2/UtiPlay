import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { cellKey, selectionPath, type Cell, type Puzzle } from '../word-search/engine'

export function ArcadeBoard({ puzzle, found, hint, onSelect }: { puzzle: Puzzle; found: string[]; hint?: { word: string; cell: Cell } | null; onSelect: (start: Cell, end: Cell) => void }) {
  const [anchor, setAnchor] = useState<Cell | null>(null)
  const [selection, setSelection] = useState<{ start: Cell; end: Cell } | null>(null)
  const [focusIndex, setFocusIndex] = useState(0)
  const board = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ start: Cell; end: Cell; moved: boolean; id: number } | null>(null)
  const highlighted = new Set(selection ? selectionPath(selection.start, selection.end, puzzle.size).map(cellKey) : [])
  const marked = new Map(puzzle.placements.filter((placement) => found.includes(placement.word)).flatMap((placement, index) => placement.cells.map((cell) => [cellKey(cell), index % 4] as const)))
  const clear = () => { gesture.current = null; setAnchor(null); setSelection(null) }
  useEffect(() => {
    const observer = new ResizeObserver(() => { gesture.current = null; setAnchor(null); setSelection(null) })
    if (board.current) observer.observe(board.current)
    return () => observer.disconnect()
  }, [])
  const pick = (cell: Cell) => {
    if (anchor) { if (cellKey(anchor) !== cellKey(cell)) onSelect(anchor, cell); clear() }
    else { setAnchor(cell); setSelection({ start: cell, end: cell }) }
  }
  const cellAt = (x: number, y: number): Cell | null => {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-ws-cell]')
    if (!element || !board.current?.contains(element)) return null
    const [row, col] = element.dataset.wsCell!.split(':').map(Number)
    return { row, col }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const cell = cellAt(e.clientX, e.clientY)
    if (!cell) return
    gesture.current = { start: cell, end: cell, moved: false, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    setFocusIndex(cell.row * puzzle.size + cell.col)
    setSelection({ start: anchor ?? cell, end: cell })
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    const cell = cellAt(e.clientX, e.clientY)
    if (!current || current.id !== e.pointerId || !cell) return
    current.end = cell
    if (cellKey(current.start) !== cellKey(cell)) current.moved = true
    if (current.moved) setSelection({ start: current.start, end: cell })
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    if (!current || current.id !== e.pointerId) return
    const end = cellAt(e.clientX, e.clientY)
    gesture.current = null
    if (!end) { clear(); return }
    if (current.moved) { onSelect(current.start, end); clear() } else pick(end)
  }
  const key = (e: KeyboardEvent<HTMLButtonElement>, cell: Cell) => {
    if (e.key === 'Escape') { clear(); return }
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const delta = moves[e.key]
    if (!delta) return
    e.preventDefault()
    const next = { row: Math.max(0, Math.min(puzzle.size - 1, cell.row + delta[0])), col: Math.max(0, Math.min(puzzle.size - 1, cell.col + delta[1])) }
    board.current?.querySelector<HTMLButtonElement>(`[data-ws-cell="${cellKey(next)}"]`)?.focus({ preventScroll: true })
    setFocusIndex(next.row * puzzle.size + next.col)
    if (anchor) setSelection({ start: anchor, end: next })
  }
  return <div ref={board} className="ws-board" role="group" aria-label={`Papan huruf ${puzzle.size} kali ${puzzle.size}`} aria-describedby="arcade-board-help" style={{ '--ws-size': puzzle.size } as CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={clear} onLostPointerCapture={() => { if (gesture.current) clear() }}>
    {puzzle.grid.flatMap((row, r) => row.map((letter, col) => { const cell = { row: r, col }; const id = cellKey(cell); const color = marked.get(id); const hinted = hint && !found.includes(hint.word) && cellKey(hint.cell) === id; return <button key={id} type="button" className={`ws-cell${color !== undefined ? ` ws-found ws-found-${color}` : ''}${highlighted.has(id) ? ' ws-selected' : ''}${hinted ? ' am-hinted-cell' : ''}`} data-ws-cell={id} tabIndex={focusIndex === r * puzzle.size + col ? 0 : -1} aria-pressed={highlighted.has(id)} aria-label={`Baris ${r + 1}, kolom ${col + 1}: ${letter}${hinted ? `, huruf awal ${hint.word}` : ''}`} onFocus={() => setFocusIndex(r * puzzle.size + col)} onKeyDown={(e) => key(e, cell)} onClick={(e) => { if (e.detail === 0) pick(cell) }}><span className="ap-letter">{letter}</span></button> }))}
  </div>
}
