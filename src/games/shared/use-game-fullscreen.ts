import { useEffect, useRef, useState } from 'react'

export function useGameFullscreen() {
  const [active, setActive] = useState(Boolean(document.fullscreenElement))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const owned = useRef(false)
  const supported = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen)
  useEffect(() => {
    const change = () => { setActive(Boolean(document.fullscreenElement)); if (!document.fullscreenElement) owned.current = false }
    document.addEventListener('fullscreenchange', change)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      if (owned.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [])
  const toggle = async () => {
    if (pending) return
    setError('')
    if (!supported) { setError('Layar penuh belum didukung browser ini. Arena tetap dapat dimainkan.'); return }
    setPending(true)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else { await document.documentElement.requestFullscreen(); owned.current = true }
    } catch { setError('Layar penuh belum diizinkan. Kamu tetap bisa bermain di arena ini.') }
    finally { setPending(false) }
  }
  return { active, pending, error, supported, toggle }
}
