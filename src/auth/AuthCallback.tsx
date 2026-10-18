import { useEffect, useRef, useState } from 'react'
import { playApi, playLoginUrl, safeLoginReturnTo, type PlaySession } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import { PageLoading } from '../landing/PageLoading'
import { authorizedReturnTo } from './studio-access'

export function AuthCallback({ onAuthenticated }: { onAuthenticated: (destination: string) => void }) {
  const [status, setStatus] = useState<'loading' | 'failed'>('loading')
  const sessionRequest = useRef<Promise<PlaySession | null> | null>(null)

  useEffect(() => {
    let active = true
    const returnTo = safeLoginReturnTo(new URLSearchParams(window.location.search).get('return_to'), '/?view=studio')
    if (!sessionRequest.current) {
      playApi.refreshSession()
      sessionRequest.current = playApi.session()
    }

    sessionRequest.current
      .then((session) => {
        if (!active) return
        if (session) onAuthenticated(authorizedReturnTo(session, returnTo))
        else setStatus('failed')
      })
      .catch(() => {
        if (active) setStatus('failed')
      })

    return () => { active = false }
  }, [onAuthenticated])

  if (status === 'loading') return <PageLoading />

  return (
    <main className="platform-loading" aria-live="polite">
      <Brand variant="mark" linked={false} />
      <div className="ui-state-card" role="alert">
        <Icon name="alert" />
        <h2>Masuk belum berhasil</h2>
        <p>Sesi UtiPlay belum terbentuk. Coba masuk kembali.</p>
        <div className="ui-state-actions">
          <a className="ui-button ui-button-primary" href={playLoginUrl()}>Coba masuk lagi</a>
          <a className="ui-button" href="/">Beranda</a>
        </div>
      </div>
    </main>
  )
}
