import { useEffect, useRef } from 'react'
import { safeLoginReturnTo, utiClassLoginUrl } from '../services/play-api'
import { PageLoading } from '../landing/PageLoading'
import { LoginPage } from './LoginPage'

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

  return <PageLoading message="Menghubungkan akun UtiClass ke UtiPlay…"><LoginPage preview /></PageLoading>
}
