import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { playApi, playLoginUrl, profileSettingsUrl, type PlaySession } from '../services/play-api'
import { AccountAvatar } from '../ui/AccountAvatar'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { canAccessStudio } from './studio-access'
import { SessionChecksContext } from './SessionChecksContext'

type SessionState =
  | { status: 'loading' }
  | { status: 'authenticated'; session: PlaySession }
  | { status: 'guest' }
  | { status: 'unavailable' }

const ROLE_LABEL: Record<string, string> = { teacher: 'Guru', admin: 'Admin', student: 'Siswa', member: 'Member' }

export function UtiClassSessionStatus({ compact = false }: { compact?: boolean }) {
  const sessionChecksEnabled = useContext(SessionChecksContext)
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const { requestNavigation, leavePage } = useUi()

  useEffect(() => {
    if (!sessionChecksEnabled) return
    let active = true
    void playApi.session().then((session) => {
      if (active) setState(session ? { status: 'authenticated', session } : { status: 'guest' })
    }).catch(() => { if (active) setState({ status: 'unavailable' }) })
    return () => { active = false }
  }, [attempt, sessionChecksEnabled])

  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) menu.current?.removeAttribute('open')
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false
        menu.current.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [])

  const logout = useCallback(() => requestNavigation(async () => {
    setLoggingOut(true)
    setLogoutError(null)
    try { await playApi.logout(); leavePage('/', true) }
    catch { setLogoutError('Belum bisa keluar. Coba lagi.'); setLoggingOut(false) }
  }), [requestNavigation, leavePage])

  const className = `account-control ${compact ? 'is-compact' : ''}`
  if (state.status === 'loading') return <div className={`${className} account-loading`} role="status" aria-label="Memeriksa akun" aria-busy="true"><span className="ui-spinner" aria-hidden="true" /><span className="account-label">Akun</span></div>
  if (state.status === 'guest') return <a className={`${className} account-signin`} href={playLoginUrl()}><Icon name="user" /><span>Masuk</span></a>
  if (state.status === 'unavailable') return <details ref={menu} className={`${className} account-menu account-unavailable`}>
    <summary role="button" aria-label="Layanan akun belum tersedia"><Icon name="alert" /><span>Akun</span></summary>
    <div className="account-popover">
      <strong>Layanan akun belum tersedia</strong>
      <p>Status akun belum dapat diperiksa. Kamu bisa mencoba masuk kembali.</p>
      <a href={playLoginUrl()}><Icon name="user" />Masuk ke UtiPlay<Icon name="arrowRight" /></a>
      <button type="button" className="ui-button" onClick={() => { setState({ status: 'loading' }); setAttempt((value) => value + 1) }}><Icon name="refresh" />Coba lagi</button>
    </div>
  </details>

  const name = state.session.name
  const provider = state.session.profile_provider === 'uticlass' ? 'UtiClass' : state.session.profile_provider === 'google' ? 'Google' : null
  const settingsUrl = profileSettingsUrl(state.session)
  const membership = state.session.memberships.find((item) => item.status === 'active' && ['teacher', 'admin'].includes(item.role))
    ?? state.session.memberships.find((item) => item.status === 'active')
  const role = ROLE_LABEL[membership?.role ?? 'member'] ?? 'Member'

  return <details ref={menu} className={`${className} account-menu`}>
    <summary role="button" aria-label={`Menu akun ${name}`}>
      <AccountAvatar name={name} avatarUrl={state.session.avatar_url} />
      <span className="account-name">{name}</span><Icon name="chevronDown" className="account-chevron" />
    </summary>
    <div className="account-popover">
      <div className="account-profile"><strong>{name}</strong><small>Akun UtiPlay · {role}</small>{provider && <small>Profil mengikuti {provider}</small>}</div>
      {settingsUrl && <a href={settingsUrl} target="_blank" rel="noopener noreferrer"><Icon name="user" />Kelola profil di {provider}<Icon name="arrowRight" /></a>}
      {canAccessStudio(state.session) && <a href="/?view=studio"><Icon name="studio" />Studio saya</a>}
      <button type="button" onClick={() => void logout()} disabled={loggingOut}><Icon name="logOut" />{loggingOut ? 'Keluar…' : 'Keluar'}</button>
      {logoutError && <p className="ui-inline-error" role="alert">{logoutError}</p>}
    </div>
  </details>
}
