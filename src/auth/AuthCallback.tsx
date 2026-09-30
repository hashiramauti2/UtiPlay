import { useEffect, useState } from 'react'
import { playApi } from '../services/play-api'

export function AuthCallback() {
  const [status, setStatus] = useState<'loading' | 'failed'>('loading')

  useEffect(() => {
    let active = true

    playApi.session()
      .then((session) => {
        if (!active) return
        if (session) window.location.replace('/?view=studio')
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
          <p>Sesi UtiPlay belum terbentuk. Ulangi login dari Studio, atau kembali ke beranda.</p>
          <a className="studio-button studio-button-primary" href="/?view=studio">Coba dari Studio</a>
          <a className="studio-button" href="/">Beranda</a>
        </div>
      )}
    </main>
  )
}
