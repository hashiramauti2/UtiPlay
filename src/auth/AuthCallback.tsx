import { useEffect, useState } from 'react'
import { playApi, playLoginUrl, safeLoginReturnTo } from '../services/play-api'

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
      <span aria-hidden="true" />
      {status === 'loading' ? (
        <p role="status">Menyelesaikan masuk ke UtiPlay…</p>
      ) : (
        <div className="studio-panel" role="alert">
          <h2>Masuk belum berhasil</h2>
          <p>Sesi UtiPlay belum terbentuk. Coba masuk kembali.</p>
          <a className="studio-button studio-button-primary" href={playLoginUrl()}>Coba masuk lagi</a>
          <a className="studio-button" href="/">Beranda</a>
        </div>
      )}
    </main>
  )
}
