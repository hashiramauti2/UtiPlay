import { useLayoutEffect, useRef } from 'react'

/** Mobile keyboards may resize the visual viewport without resizing dvh. */
export function useVisualViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => {
      if (viewport.scale !== 1) return // Keep browser pinch zoom/reflow available.
      ref.current?.style.setProperty('--visual-height', `${viewport.height}px`)
      ref.current?.style.setProperty('--visual-top', `${viewport.offsetTop}px`)
      ref.current?.toggleAttribute('data-compact-viewport', viewport.height < 600)
      ref.current?.toggleAttribute('data-short-viewport', viewport.height < 420)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update) }
  }, [])
  return ref
}
