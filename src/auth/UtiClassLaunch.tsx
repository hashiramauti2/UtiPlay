import { useEffect, useRef } from 'react'
import { safeLoginReturnTo, utiClassLoginUrl } from '../services/play-api'
import { ArcadeLoading } from '../ui/ArcadeLoading'

export function UtiClassLaunch() {
  const redirectStarted = useRef(false)

  useEffect(() => {
    if (redirectStarted.current) return
    redirectStarted.current = true

    const url = new URL(window.location.href)
    url.searchParams.delete('handoff')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)

    const returnTo = safeLoginReturnTo(`${url.pathname}${url.search}`)
    window.location.replace(utiClassLoginUrl(returnTo))
  }, [])

  return <ArcadeLoading message="Menghubungkan akun UtiClass ke UtiPlay…" />
}
