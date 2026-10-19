import { useContext, useEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import './arena-content.css'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { useElementSize } from '../shared/use-element-size'
import { GameReadingContext } from '../shared/game-reading-context'

export function ReadMore({ title, children, label = 'Baca lengkap' }: { title: string; children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const { allowed } = useContext(GameReadingContext)
  useEffect(() => { if (!allowed) setOpen(false) }, [allowed])
  return <><button type="button" className="ap-read-button" onClick={() => setOpen(true)} aria-label={label}><Icon name="search" /><span>{label}</span></button>{open && allowed && <GameDialog title={title} onClose={() => setOpen(false)}>{children}</GameDialog>}</>
}

export function TextButton({ text, children, fitText = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { text: string; fitText?: boolean }) {
  const [open, setOpen] = useState(false)
  const { allowed } = useContext(GameReadingContext)
  useEffect(() => { if (!allowed) setOpen(false) }, [allowed])
  return <div className="ap-tile"><button type="button" {...props}><span className="ap-tile-text">{fitText ? <span data-fit-text>{text}</span> : text}</span>{children}</button>{text.length > (fitText ? 100 : 24) && <button type="button" className="ap-inspect" aria-label={`Baca lengkap: ${text}`} onClick={() => setOpen(true)}><Icon name="search" /></button>}
    {open && allowed && <GameDialog title="Baca pilihan" onClose={() => setOpen(false)} footer={!props.disabled && props.onClick ? <button type="button" className="ui-button ui-button-primary" onClick={(event) => { setOpen(false); props.onClick?.(event) }}>Pilih ini<Icon name="check" /></button> : undefined}>{text}</GameDialog>}
  </div>
}

/** Pagination changes presentation only. Keys and action indexes remain the original ones. */
export function PagedGrid({ items, label, minWidth = 120, rowHeight = 60, maxColumns = 4, sideControls = false }: { items: { key: string | number; content: ReactNode }[]; label: string; minWidth?: number; rowHeight?: number; maxColumns?: number; sideControls?: boolean | 'wide' }) {
  const [ref, size] = useElementSize<HTMLDivElement>()
  const [requested, setRequested] = useState(0)
  const side = sideControls === true || sideControls === 'wide' && size.width >= Math.max(250, minWidth + 128)
  let columns = Math.max(1, Math.min(maxColumns, Math.floor(size.width / minWidth)))
  const plainRows = Math.max(1, Math.floor((size.height + 6) / (rowHeight + 6)))
  const rows = side || items.length <= plainRows * columns ? plainRows : Math.max(1, Math.floor(Math.max(0, size.height - 48 + 6) / (rowHeight + 6)))
  if (side && items.length > columns * rows) columns = Math.max(1, Math.min(maxColumns, Math.floor((size.width - (sideControls === 'wide' ? 128 : 88)) / minWidth)))
  const capacity = rows * columns
  const pages = Math.max(1, Math.ceil(items.length / capacity))
  const page = Math.min(requested, pages - 1)
  return <div ref={ref} className={`ap-paged${pages > 1 ? ' has-pages' : ''}${side ? ' has-side-controls' : ''}`}>
    <div className="ap-page-grid" data-stretch={rowHeight > 40} style={{ '--page-columns': columns, '--page-rows': Math.max(1, Math.ceil(Math.min(capacity, items.length - page * capacity) / columns)), '--page-row-height': `${rowHeight}px` } as CSSProperties}>{items.slice(page * capacity, (page + 1) * capacity).map((item) => <div key={item.key} className="ap-page-item">{item.content}</div>)}</div>
    {pages > 1 && <nav className="ap-pagination" aria-label={`Halaman ${label}`}><button type="button" className="ws-icon-button" disabled={page === 0} aria-label={`${label}: halaman sebelumnya`} onClick={() => setRequested(page - 1)}><Icon name="arrowLeft" /></button><span>{page + 1}/{pages}</span><button type="button" className="ws-icon-button" disabled={page + 1 === pages} aria-label={`${label}: halaman berikutnya`} onClick={() => setRequested(page + 1)}><Icon name="arrowRight" /></button></nav>}
  </div>
}
