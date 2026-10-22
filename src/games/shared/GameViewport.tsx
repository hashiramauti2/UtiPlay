import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './game-viewport.css'

const locks = new WeakMap<HTMLElement, { count: number; inert: boolean }>()
const scrollLocks = new WeakMap<HTMLElement, { count: number; x: number; y: number; styles: { position: string; top: string; left: string; width: string } }>()

/** A presentation layer: mounting it never owns or restarts a game clock. */
export function GameViewport({ children, className = '', label = 'Arena permainan' }: { children: ReactNode; className?: string; label?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const origin = useRef({ x: window.scrollX, y: window.scrollY })
  useLayoutEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = document.body
    const scroll = scrollLocks.get(body) ?? { count: 0, ...origin.current, styles: { position: body.style.position, top: body.style.top, left: body.style.left, width: body.style.width } }
    if (scroll.count++ === 0) {
      body.style.position = 'fixed'; body.style.top = `${-scroll.y}px`; body.style.left = `${-scroll.x}px`; body.style.width = '100%'
      scrollLocks.set(body, scroll)
    }
    const siblings = Array.from(document.body.children).filter((node): node is HTMLElement => node instanceof HTMLElement && node !== root.current && !['SCRIPT', 'STYLE', 'DIALOG'].includes(node.tagName))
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
      if (--scroll.count === 0) {
        Object.assign(body.style, scroll.styles)
        scrollLocks.delete(body)
        const behavior = document.documentElement.style.scrollBehavior
        document.documentElement.style.scrollBehavior = 'auto'
        window.scrollTo(scroll.x, scroll.y)
        document.documentElement.style.scrollBehavior = behavior
      }
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])
  return <><span className="game-viewport-anchor" hidden />{createPortal(<div ref={root} tabIndex={-1} role="region" aria-label={label} className={`game-viewport arcade-mode arcade-scrollbar ${className}`}>{children}</div>, document.body)}</>
}
