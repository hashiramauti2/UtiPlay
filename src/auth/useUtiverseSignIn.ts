import { useContext, useEffect, useRef } from 'react'
import { parseUtiverseSubjectHint, playApi, utiverseLoginUrl } from '../services/play-api'
import { SessionChecksContext } from './SessionChecksContext'

export async function utiverseLaunchUrl(): Promise<string | null> {
  const page = new URL(window.location.href)
  if (page.pathname !== '/' || window.top !== window.self || page.searchParams.get('school') === '1'
    || page.searchParams.get('lab') === '1' || page.searchParams.get('view') === 'assessments') return null

  const launch = page.searchParams.get('sso') === '1'
  const expectedSubject = launch ? parseUtiverseSubjectHint(page.searchParams.get('sso_subject')) : undefined
  if (launch) {
    page.searchParams.delete('sso')
    page.searchParams.delete('sso_subject')
    window.history.replaceState(window.history.state, '', page)
  }
  const destination = page.pathname + page.search
  const session = await playApi.session()
  if (session) {
    if (expectedSubject && !session.identities.some(identity => identity.provider === 'utiverse' && identity.issuer === 'https://id.utiverse.app' && identity.subject === expectedSubject)) {
      const recovery = new URLSearchParams({ view: 'login', auth_error: 'utiverse_session_changed', sso_subject: expectedSubject })
      if (destination !== '/') recovery.set('return_to', destination)
      return `/?${recovery}`
    }
    return null
  }

  const providers = await playApi.authProviders()
  if (launch) return providers.utiverse ? utiverseLoginUrl(destination, undefined, expectedSubject) : null
  if (!providers.utiverse_probe) return null

  const response = await fetch(providers.utiverse_probe, {
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  })
  return response.ok && (await response.json()).ready === true
    ? utiverseLoginUrl(destination, 'silent')
    : null
}

export function useUtiverseSignIn() {
  const sessionChecksEnabled = useContext(SessionChecksContext)
  const attempt = useRef<Promise<string | null> | null>(null)

  useEffect(() => {
    if (!sessionChecksEnabled) return
    let active = true
    attempt.current ??= utiverseLaunchUrl()
    void attempt.current.then((url) => {
      if (active && url) window.location.replace(url)
    }).catch(() => {
      // Leave the homepage available for guests when a service is offline.
    })
    return () => { active = false }
  }, [sessionChecksEnabled])
}
