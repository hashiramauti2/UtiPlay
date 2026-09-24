import { useEffect, useRef, useState } from 'react'
import { utiplayApi, type UtiClassSession } from '../services/utiplay-api'

type SessionState =
  | { status: 'loading' }
  | { status: 'authenticated'; session: UtiClassSession }
  | { status: 'guest' }
  | { status: 'unavailable' }

export function UtiClassSessionStatus({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const initialHandoff = useRef(new URL(window.location.href).searchParams.get('handoff'))
  const sessionBootstrap = useRef<Promise<UtiClassSession> | null>(null)
  const utiClassUrl = import.meta.env.VITE_UTICLASS_URL || 'http://uticlass.test'
  const returnTo = `${window.location.origin}${window.location.pathname}${window.location.search}${window.location.hash}`
  const loginUrl = `${utiClassUrl}/utiplay/launch?return_to=${encodeURIComponent(returnTo)}`

  useEffect(() => {
    let active = true
    if (!sessionBootstrap.current) {
      const handoff = initialHandoff.current
      if (handoff) {
        const url = new URL(window.location.href)
        url.searchParams.delete('handoff')
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
        sessionBootstrap.current = utiplayApi.bootstrapSession(handoff)
      } else {
        sessionBootstrap.current = utiplayApi.bootstrapSession()
      }
    }

    void sessionBootstrap.current
      .then((session) => { if (active) setState({ status: 'authenticated', session }) })
      .catch((error: unknown) => {
        if (!active) return
        setState({ status: error instanceof Error && 'status' in error && error.status === 401 ? 'guest' : 'unavailable' })
      })
    return () => { active = false }
  }, [])

  if (state.status === 'authenticated') {
    return (
      <div className={`identity-status is-authenticated ${compact ? 'is-compact' : ''}`} role="status">
        <span className="identity-avatar" aria-hidden="true">✓</span>
        <div className="identity-info">
          <strong>{state.session.user.name}</strong>
          <small>Terhubung ke UtiClass · {state.session.user.role}</small>
        </div>
      </div>
    )
  }

  if (state.status === 'guest') {
    return (
      <div className={`identity-status ${compact ? 'is-compact' : ''}`} role="status">
        <span className="identity-avatar" aria-hidden="true">↗</span>
        <div className="identity-info">
          <strong>Masuk dengan UtiClass</strong>
          <small>Siapkan game dan simpan laporan</small>
        </div>
        <a href={loginUrl}>Masuk</a>
      </div>
    )
  }

  if (state.status === 'unavailable') {
    return (
      <div className={`identity-status is-unavailable ${compact ? 'is-compact' : ''}`} role="status">
        <span className="identity-avatar" aria-hidden="true">!</span>
        <div className="identity-info">
          <strong>Layanan akun belum tersedia</strong>
          <small>Periksa koneksi lalu coba lagi</small>
        </div>
      </div>
    )
  }

  return (
    <div className={`identity-status is-loading ${compact ? 'is-compact' : ''}`} role="status" aria-busy="true">
      <span className="identity-avatar identity-spinner" aria-hidden="true" />
      <div className="identity-info">
        <strong>Memeriksa sesi…</strong>
        <small>UtiClass Single Sign-On</small>
      </div>
    </div>
  )
}
