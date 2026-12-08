import { useCallback, useEffect, useRef, useState } from 'react'

export function useGameFullscreen(required = false) {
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
  const enter = async () => {
    if (document.fullscreenElement) return true
    if (pending) return false
    setError('')
    if (!supported) {
      setError(required ? 'Browser ini belum mendukung layar penuh. Gunakan browser atau perangkat lain sebelum mengerjakan.' : 'Layar penuh belum didukung browser ini. Arena tetap dapat dimainkan.')
      return false
    }
    setPending(true)
    try {
      await document.documentElement.requestFullscreen()
      owned.current = Boolean(document.fullscreenElement)
      setActive(owned.current)
      if (!owned.current) setError('Layar penuh belum aktif. Ketuk tombol lagi.')
      return owned.current
    } catch {
      setError(required ? 'Layar penuh belum diizinkan. Ketuk tombol lagi dan izinkan layar penuh.' : 'Layar penuh belum diizinkan. Kamu tetap bisa bermain di arena ini.')
      return false
    }
    finally { setPending(false) }
  }
  const exit = useCallback(async () => {
    if (!document.fullscreenElement) return
    try { await document.exitFullscreen() }
    catch { setError('Browser belum bisa keluar dari layar penuh. Coba lagi.') }
  }, [])
  const toggle = async () => {
    if (document.fullscreenElement) await exit()
    else await enter()
  }
  return { active, pending, error, supported, enter, exit, toggle }
}
