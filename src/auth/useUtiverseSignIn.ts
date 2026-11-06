import { useEffect, useRef } from 'react'
import { playApi, utiverseLoginUrl } from '../services/play-api'

async function launchUrl(): Promise<string | null> {
  const page = new URL(window.location.href)
  if (page.pathname !== '/' || window.top !== window.self) return null

  const launch = page.searchParams.get('sso') === '1'
  if (launch) {
    page.searchParams.delete('sso')
    window.history.replaceState(window.history.state, '', page)
  }
  if (await playApi.session()) return null

  const providers = await playApi.authProviders()
  const destination = page.pathname + page.search
  if (launch) return providers.utiverse ? utiverseLoginUrl(destination) : null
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
  const attempt = useRef<Promise<string | null> | null>(null)

  useEffect(() => {
    let active = true
    attempt.current ??= launchUrl()
    void attempt.current.then((url) => {
      if (active && url) window.location.replace(url)
    }).catch(() => {
      // Leave the homepage available for guests when a service is offline.
    })
    return () => { active = false }
  }, [])
}
