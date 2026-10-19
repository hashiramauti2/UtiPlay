import { useEffect, useRef } from 'react'
import { useUi } from '../../ui/UiContext'

export function usePracticeNavigation(active: boolean, playing: boolean, pause: () => void, resume: () => void) {
  const { confirm, leavePage } = useUi()
  const approved = useRef(false)
  useEffect(() => {
    if (!active) return
    const unload = (event: BeforeUnloadEvent) => { if (!approved.current) { event.preventDefault(); event.returnValue = '' } }
    const follow = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target === '_blank' || link.hasAttribute('download') || link.href === window.location.href) return
      event.preventDefault(); event.stopPropagation()
      if (playing) pause()
      void confirm({ title: 'Keluar dari latihan?', message: 'Progres putaran ini akan hilang. Paketmu tetap tersedia.', confirmLabel: 'Keluar latihan', cancelLabel: 'Lanjut bermain' }).then((yes) => {
        if (yes) { approved.current = true; leavePage(link.href) } else if (playing) resume()
      })
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', follow, true)
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', follow, true) }
  }, [active, playing, pause, resume, confirm, leavePage])
  return () => { approved.current = true }
}
