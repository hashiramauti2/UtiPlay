import { useContext, useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../ui/Icon'
import { GameReadingContext } from './game-reading-context'

export function GameDialog({ title, children, onClose, footer, autoFocusClose = true }: { title: string; children: ReactNode; onClose: () => void; footer?: ReactNode; autoFocusClose?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { clock } = useContext(GameReadingContext)
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = ref.current
    dialog?.showModal()
    if (!autoFocusClose) dialog?.querySelector<HTMLElement>('[data-dialog-autofocus]')?.focus()
    return () => { dialog?.close(); if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [autoFocusClose])
  return createPortal(<dialog ref={ref} className="game-dialog arcade-scrollbar" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <header><div><h2 id={titleId}>{title}</h2>{clock && <p className="game-dialog-clock">{clock}</p>}</div><button type="button" className="ws-icon-button" aria-label="Tutup detail" onClick={onClose} autoFocus={autoFocusClose}><Icon name="close" /></button></header>
    <div className="game-dialog-body arcade-scrollbar">{children}</div>{footer && <footer>{footer}</footer>}
  </dialog>, document.body)
}
