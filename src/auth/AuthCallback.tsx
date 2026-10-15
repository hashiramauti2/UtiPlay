import { useEffect, useState } from 'react'
import { playApi, playLoginUrl, safeLoginReturnTo } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'

export function AuthCallback() {
  const [status, setStatus] = useState<'loading' | 'failed'>('loading')

  useEffect(() => {
    let active = true
    const returnTo = safeLoginReturnTo(new URLSearchParams(window.location.search).get('return_to'), '/?view=studio')
    playApi.refreshSession()

    playApi.session()
      .then((session) => {
        if (!active) return
        if (session) window.location.replace(returnTo)
        else setStatus('failed')
      })
      .catch(() => {
        if (active) setStatus('failed')
      })

    return () => { active = false }
  }, [])

  return (
    <main className="platform-loading" aria-live="polite">
      <Brand variant="mark" linked={false} />
      {status === 'loading' ? (
        <><span className="platform-spinner" aria-hidden="true" /><p role="status">Menyelesaikan masuk ke UtiPlay…</p></>
      ) : (
        <div className="ui-state-card" role="alert">
          <Icon name="alert" />
          <h2>Masuk belum berhasil</h2>
          <p>Sesi UtiPlay belum terbentuk. Coba masuk kembali.</p>
          <div className="ui-state-actions">
            <a className="ui-button ui-button-primary" href={playLoginUrl()}>Coba masuk lagi</a>
            <a className="ui-button" href="/">Beranda</a>
          </div>
        </div>
      )}
    </main>
  )
}
