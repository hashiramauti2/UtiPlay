import { useLayoutEffect, useRef } from 'react'

/** Fit the actual wrapped text, including loaded fonts, instead of guessing by character count. */
export function useFitText(content: string) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const area = ref.current
    const text = area?.querySelector<HTMLElement>('[data-fit-text]')
    if (!area || !text) return
    const slot = text.parentElement?.classList.contains('ap-tile-text') ? text.parentElement : area
    let active = true
    const fit = () => {
      if (!active || !slot.clientWidth || !slot.clientHeight) return
      const max = parseFloat(getComputedStyle(area).getPropertyValue('--fit-max')) || 32
      let low = 6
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
    }
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    if (slot !== area) observer.observe(slot)
    fit()
    void document.fonts.ready.then(fit)
    return () => { active = false; observer.disconnect() }
  }, [content])
  return ref
}
