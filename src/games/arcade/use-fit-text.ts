import { useLayoutEffect, useRef } from 'react'

/** Fit the actual wrapped text, including loaded fonts, instead of guessing by character count. */
export function useFitText(content: string, { minimum = 6, onOverflow, enabled = true }: { minimum?: number; onOverflow?: (overflow: boolean) => void; enabled?: boolean } = {}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const area = ref.current
    const text = area?.querySelector<HTMLElement>('[data-fit-text]')
    if (!enabled || !area || !text) return
    const slot = text.parentElement?.classList.contains('ap-tile-text') ? text.parentElement : area
    let active = true
    const fit = () => {
      if (!active || !slot.clientWidth || !slot.clientHeight) return
      const cssMin = parseFloat(getComputedStyle(slot).getPropertyValue('--fit-min'))
      const floor = Number.isFinite(cssMin) && cssMin > 0 ? cssMin : minimum
      const max = Math.max(floor, parseFloat(getComputedStyle(area).getPropertyValue('--fit-max')) || 32)
      text.style.fontSize = `${floor}px`
      if (text.scrollHeight > slot.clientHeight || text.scrollWidth > slot.clientWidth) {
        onOverflow?.(true)
        return
      }
      let low = floor
      let high = max
      // The slot has a fixed, layout-owned size; only its child changes size.
      for (let step = 0; step < 9; step++) {
        const size = (low + high) / 2
        text.style.fontSize = `${size}px`
        if (text.scrollHeight <= slot.clientHeight && text.scrollWidth <= slot.clientWidth) low = size
        else high = size
      }
      text.style.fontSize = `${Math.ceil(low * 10) / 10}px`
      if (text.scrollHeight > slot.clientHeight || text.scrollWidth > slot.clientWidth) text.style.fontSize = `${Math.floor(low * 10) / 10}px`
      onOverflow?.(false)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    if (slot !== area) observer.observe(slot)
    fit()
    void document.fonts.ready.then(fit)
    return () => { active = false; observer.disconnect(); text.style.removeProperty('font-size') }
  }, [content, minimum, onOverflow, enabled])
  return ref
}
