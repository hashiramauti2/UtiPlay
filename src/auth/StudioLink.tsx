import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { playApi } from '../services/play-api'
import { useUi } from '../ui/UiContext'
import { StudioAccessDialog } from './StudioAccessDialog'
import { canAccessStudio } from './studio-access'

export function StudioLink({ href = '/?view=studio', children, ...props }: ComponentProps<'a'>) {
  const [checking, setChecking] = useState(false)
  const [visible, setVisible] = useState(false)
  const [prompt, setPrompt] = useState<'guest' | 'unavailable' | null>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const { requestNavigation, leavePage } = useUi()

  useEffect(() => {
    let active = true
    void playApi.session().then((session) => {
      if (active) setVisible(!session || canAccessStudio(session))
    }).catch(() => { if (active) setVisible(true) })
    return () => { active = false }
  }, [])

  const open = async () => {
    if (checking) return
    setChecking(true)
    try {
      const session = await playApi.session()
      if (session) await requestNavigation(() => leavePage(canAccessStudio(session) ? href : '/'))
      else setPrompt('guest')
    } catch { setPrompt('unavailable') }
    finally { setChecking(false) }
  }

  if (!visible) return null

  return <>
    <a {...props} ref={link} href={href} aria-busy={checking || undefined} onClick={(event) => {
      props.onClick?.(event)
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target === '_blank') return
      event.preventDefault()
      void open()
    }}>{children}</a>
    {prompt && <StudioAccessDialog destination={href} unavailable={prompt === 'unavailable'} onClose={() => { setPrompt(null); link.current?.focus() }} />}
  </>
}
