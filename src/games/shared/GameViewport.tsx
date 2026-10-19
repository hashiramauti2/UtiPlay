import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './game-viewport.css'

const locks = new WeakMap<HTMLElement, { count: number; inert: boolean }>()

/** A presentation layer: mounting it never owns or restarts a game clock. */
export function GameViewport({ children, className = '', label = 'Arena permainan' }: { children: ReactNode; className?: string; label?: string }) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const siblings = Array.from(document.body.children).filter((node): node is HTMLElement => node instanceof HTMLElement && node !== root.current && !['SCRIPT', 'STYLE'].includes(node.tagName))
    for (const node of siblings) {
      const lock = locks.get(node) ?? { count: 0, inert: node.inert }
      lock.count++; locks.set(node, lock); node.inert = true
    }
    root.current?.focus({ preventScroll: true })
    return () => {
      for (const node of siblings) {
        const lock = locks.get(node)
        if (lock && --lock.count === 0) { node.inert = lock.inert; locks.delete(node) }
      }
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])
  return <><span className="game-viewport-anchor" hidden />{createPortal(<div ref={root} tabIndex={-1} role="region" aria-label={label} className={`game-viewport arcade-mode arcade-scrollbar ${className}`}>{children}</div>, document.body)}</>
}
