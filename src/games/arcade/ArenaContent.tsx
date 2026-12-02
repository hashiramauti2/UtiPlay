import { useContext, useEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import './arena-content.css'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { useElementSize } from '../shared/use-element-size'
import { usePhoneLayout } from '../shared/use-phone-layout'
import { GameReadingContext } from '../shared/game-reading-context'
import { useFitText } from './use-fit-text'

export function ReadMore({ title, children, label = 'Baca lengkap', trigger }: { title: string; children: ReactNode; label?: string; trigger?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { allowed } = useContext(GameReadingContext)
  useEffect(() => { if (!allowed) setOpen(false) }, [allowed])
  return <><button type="button" className="ap-read-button" onClick={() => setOpen(true)} aria-label={label}>{trigger ?? <><Icon name="search" /><span>{label}</span></>}</button>{open && allowed && <GameDialog title={title} onClose={() => setOpen(false)}>{children}</GameDialog>}</>
}

export function TextButton({ text, children, fitText = false, minimum = 10, choiceLetter, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { text: string; fitText?: boolean; minimum?: number; choiceLetter?: string }) {
  const [measuredOverflow, setOverflow] = useState(false)
  const [open, setOpen] = useState(false)
  const { allowed, inline } = useContext(GameReadingContext)
  const overflow = !inline && measuredOverflow
  const ref = useFitText(text, { minimum, onOverflow: inline ? undefined : setOverflow })
  useEffect(() => { if (!allowed) setOpen(false) }, [allowed])
  const title = choiceLetter ? `Pilihan ${choiceLetter}` : 'Teks lengkap'
  return <div ref={ref} data-dense={inline && text.length > 80 || undefined} className={`ap-tile${fitText ? '' : ' ap-token-tile'}${overflow ? ' ap-text-overflow' : ''}`}>
    <button type="button" {...props} aria-hidden={overflow || props['aria-hidden']} tabIndex={overflow ? -1 : props.tabIndex}><span className="ap-tile-text" data-floor-copy={inline ? text : undefined} data-dense={inline && text.length > 80 || undefined}><span data-fit-text>{text}</span></span>{children}</button>
    {overflow && <button type="button" className="ap-overflow-read" disabled={!allowed} aria-label={`Baca lengkap: ${props['aria-label'] ?? text}`} onClick={() => setOpen(true)}><Icon name="search" /><span>{choiceLetter ? `Baca ${choiceLetter}` : 'Baca lengkap'}</span></button>}
    {open && allowed && !inline && <GameDialog title={title} onClose={() => setOpen(false)} footer={props.onClick && !props.disabled ? <button type="button" className="ui-button" onClick={(event) => { setOpen(false); props.onClick?.(event) }}>{choiceLetter ? `Pilih jawaban ${choiceLetter}` : 'Gunakan pilihan ini'}</button> : undefined}>{text}</GameDialog>}
  </div>
}

/** Pagination changes presentation only. Keys and action indexes remain the original ones. */
type GridProps = { items: { key: string | number; content: ReactNode }[]; label: string; minWidth?: number; rowHeight?: number; maxColumns?: number; maxRows?: number; sideControls?: boolean | 'wide' }

export function PagedGrid(props: GridProps) {
  const inline = usePhoneLayout()
  if (inline) return <div className="ap-inline-grid">{props.items.map(item => <div key={item.key} className="ap-page-item">{item.content}</div>)}</div>
  return <MeasuredGrid {...props} />
}

function MeasuredGrid({ items, label, minWidth = 120, rowHeight = 60, maxColumns = 4, maxRows = Infinity, sideControls = false }: GridProps) {
  const [ref, size] = useElementSize<HTMLDivElement>()
  const [requested, setRequested] = useState(0)
  const side = sideControls === true || sideControls === 'wide' && size.width >= Math.max(250, minWidth + 128)
  let columns = Math.max(1, Math.min(maxColumns, Math.floor(size.width / minWidth)))
  const plainRows = Math.max(1, Math.min(maxRows, Math.floor((size.height + 6) / (rowHeight + 6))))
  const rows = side || items.length <= plainRows * columns ? plainRows : Math.max(1, Math.min(maxRows, Math.floor(Math.max(0, size.height - 48 + 6) / (rowHeight + 6))))
  if (side && items.length > columns * rows) columns = Math.max(1, Math.min(maxColumns, Math.floor((size.width - (sideControls === 'wide' ? 128 : 88)) / minWidth)))
  const capacity = rows * columns
  const pages = Math.max(1, Math.ceil(items.length / capacity))
  const page = Math.min(requested, pages - 1)
  return <div ref={ref} className={`ap-paged${pages > 1 ? ' has-pages' : ''}${side ? ' has-side-controls' : ''}`}>
    <div className="ap-page-grid" data-stretch={rowHeight > 40} style={{ '--page-columns': columns, '--page-rows': Math.max(1, Math.ceil(Math.min(capacity, items.length - page * capacity) / columns)), '--page-row-height': `${rowHeight}px` } as CSSProperties}>{items.slice(page * capacity, (page + 1) * capacity).map((item) => <div key={item.key} className="ap-page-item">{item.content}</div>)}</div>
    {pages > 1 && <nav className="ap-pagination" aria-label={`Halaman ${label}`}><button type="button" className="ws-icon-button" disabled={page === 0} aria-label={`${label}: halaman sebelumnya`} onClick={() => setRequested(page - 1)}><Icon name="arrowLeft" /></button><span>{page + 1}/{pages}</span><button type="button" className="ws-icon-button" disabled={page + 1 === pages} aria-label={`${label}: halaman berikutnya`} onClick={() => setRequested(page + 1)}><Icon name="arrowRight" /></button></nav>}
  </div>
}
