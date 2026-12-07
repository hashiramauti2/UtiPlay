import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { accountLinkReturnTo, playApi, playLoginUrl, profileSettingsUrl, utiClassLinkUrl, utiverseLinkUrl, type PlaySession } from '../services/play-api'
import { AccountAvatar } from '../ui/AccountAvatar'
import { useAccountPhoto } from '../ui/use-account-photo'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import { canAccessStudentAssessments, canAccessStudio } from './studio-access'
import { SessionChecksContext } from './SessionChecksContext'
import '../ui/account-menu.css'

type SessionState =
  | { status: 'loading' }
  | { status: 'authenticated'; session: PlaySession }
  | { status: 'guest' }
  | { status: 'unavailable' }

const ROLE_LABEL: Record<string, string> = { teacher: 'Guru', admin: 'Admin', creator: 'Kreator', student: 'Siswa', member: 'Member' }
const PROVIDER_LABEL = { uticlass: 'UtiClass', google: 'Google', utiverse: 'Utiverse', password: 'kata sandi' }

export function UtiClassSessionStatus({ compact = false }: { compact?: boolean }) {
  const sessionChecksEnabled = useContext(SessionChecksContext)
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const menu = useRef<HTMLDetailsElement>(null)
  const photoUrl = useAccountPhoto(state.status === 'authenticated' ? state.session.avatar_url : null)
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
    if (!sessionChecksEnabled || state.status !== 'unavailable') return
    const retry = () => {
      if (document.visibilityState === 'hidden') return
      setState({ status: 'loading' })
      setAttempt(value => value + 1)
    }
    window.addEventListener('online', retry)
    window.addEventListener('focus', retry)
    document.addEventListener('visibilitychange', retry)
    return () => {
      window.removeEventListener('online', retry)
      window.removeEventListener('focus', retry)
      document.removeEventListener('visibilitychange', retry)
    }
  }, [sessionChecksEnabled, state.status])

  useEffect(() => {
    const fitPopover = () => {
      if (menu.current?.open) menu.current.style.setProperty('--account-menu-top', `${menu.current.getBoundingClientRect().bottom + 12}px`)
    }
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
    window.addEventListener('resize', fitPopover)
    window.visualViewport?.addEventListener('resize', fitPopover)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', fitPopover)
      window.visualViewport?.removeEventListener('resize', fitPopover)
    }
  }, [])

  const logout = useCallback(() => requestNavigation(async () => {
    setLoggingOut(true)
    setLogoutError(null)
    try {
      const logoutUrl = await playApi.logout()
      if (logoutUrl) window.location.assign(logoutUrl)
      else leavePage('/', true)
    } catch { setLogoutError('Belum bisa keluar. Coba lagi.'); setLoggingOut(false) }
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

  const studentProfile = state.session.student_profile
  const name = studentProfile?.name ?? state.session.name
  const profileProvider = state.session.profile_provider
  const authProvider = state.session.auth_provider
  const profileLabel = profileProvider ? PROVIDER_LABEL[profileProvider] : null
  const signInLabel = authProvider ? `Masuk dengan ${PROVIDER_LABEL[authProvider]}` : undefined
  const identityEmail = state.session.identities.find((identity) => identity.provider === (authProvider ?? profileProvider))?.email?.trim()
  const email = authProvider ? identityEmail : identityEmail || state.session.email?.trim()
  const settingsUrl = profileSettingsUrl(state.session)
  const superadmin = state.session.capabilities?.superadmin === true
  const membership = state.session.memberships.find((item) => item.status === 'active' && ['teacher', 'admin'].includes(item.role))
    ?? state.session.memberships.find((item) => item.status === 'active')
  const role = superadmin ? 'Superadmin' : ROLE_LABEL[membership?.role ?? 'member'] ?? 'Member'
  const linkedProviders = new Set(state.session.identities.map((identity) => identity.provider))
  const linkReturnTo = accountLinkReturnTo()

  return <details ref={menu} className={`${className} account-menu account-player-menu`} onToggle={(event) => {
    if (event.currentTarget.open) event.currentTarget.style.setProperty('--account-menu-top', `${event.currentTarget.getBoundingClientRect().bottom + 12}px`)
  }}>
    <summary role="button" aria-label={`Menu akun ${name}`} aria-description={signInLabel}>
      <AccountAvatar photoUrl={photoUrl} provider={profileProvider} />
      <span className="account-name">
        <span className="account-display-name">{name}</span>
        {superadmin && <small className="account-nav-role">Superadmin</small>}
      </span>
      <Icon name="chevronDown" className="account-chevron" />
    </summary>
    <div className="account-popover account-player-card">
      <div className="account-profile">
        <div className="account-card-heading"><span><Icon name="game" />Kartu pemain</span><Icon name="spark" /></div>
        <div className="account-player-identity">
          <AccountAvatar photoUrl={photoUrl} provider={profileProvider} />
          <div><strong>{name}</strong><small className={superadmin ? 'account-role account-role-superadmin' : 'account-role'}>Akun UtiPlay · {role}</small></div>
        </div>
      </div>
      <div className="account-card-body">
        <div className="account-email"><Icon name="mail" /><div><small>{signInLabel ?? 'Email akun'}</small><span>{email || 'Email belum tersedia'}</span></div></div>
        {studentProfile ? <section className="account-student-profile" aria-label="Profil siswa MABA">
          <p className="account-provider-note"><Icon name="shield" />Identitas siswa dari MABA</p>
          <dl><div><dt>NISN</dt><dd>{studentProfile.nisn || 'Belum tersedia'}</dd></div><div><dt>Kelas</dt><dd>{studentProfile.class_name || 'Belum tersedia'}</dd></div></dl>
          <small>Diperbarui saat masuk. Berbagi profil dikelola di MABA.</small>
        </section> : profileLabel && <p className="account-provider-note"><Icon name="shield" />Profil mengikuti {profileLabel}</p>}
        <a className="account-game-link" href="/#games" onClick={() => menu.current?.removeAttribute('open')}><Icon name="game" />Jelajahi game<Icon name="arrowRight" /></a>
        <div className="account-card-actions">
          {studentProfile && <a href="https://maba.utiverse.app/settings/connected-accounts" target="_blank" rel="noopener noreferrer"><span className="account-action-icon"><Icon name="school" /></span><span>Kelola profil siswa di MABA</span><Icon name="arrowUpRight" /></a>}
          {canAccessStudio(state.session) && <a href="/?view=studio"><span className="account-action-icon"><Icon name="studio" /></span><span>Studio saya</span><Icon name="chevronRight" /></a>}
          {canAccessStudentAssessments(state.session) && <a href="/?game=arcade&view=assessments"><span className="account-action-icon"><Icon name="shield" /></span><span>Asesmen saya</span><Icon name="chevronRight" /></a>}
          {settingsUrl && <a href={settingsUrl} target="_blank" rel="noopener noreferrer"><span className="account-action-icon"><Icon name="user" /></span><span>Kelola profil di {profileLabel}</span><Icon name="arrowUpRight" /></a>}
          {profileProvider !== 'utiverse' && linkedProviders.has('utiverse') && <a href="https://account.utiverse.app/account" target="_blank" rel="noopener noreferrer"><span className="account-action-icon"><Icon name="shield" /></span><span>Kelola Akun Utiverse</span><Icon name="arrowUpRight" /></a>}
          {(!linkedProviders.has('utiverse') || !linkedProviders.has('uticlass')) && <p className="account-provider-note"><Icon name="shield" />Hubungkan akun lain agar progres game tetap di akun UtiPlay yang sama.</p>}
          {!linkedProviders.has('utiverse') && <a href={utiverseLinkUrl(linkReturnTo)}><span className="account-action-icon"><Icon name="shield" /></span><span>Hubungkan akun Utiverse</span><Icon name="arrowRight" /></a>}
          {!linkedProviders.has('uticlass') && <a href={utiClassLinkUrl(linkReturnTo)}><span className="account-action-icon"><Icon name="school" /></span><span>Hubungkan akun UtiClass</span><Icon name="arrowRight" /></a>}
          <button type="button" className="account-logout" onClick={() => void logout()} disabled={loggingOut}><span className="account-action-icon"><Icon name="logOut" /></span><span>{loggingOut ? 'Keluar…' : 'Keluar'}</span></button>
        </div>
      </div>
      {logoutError && <p className="ui-inline-error" role="alert">{logoutError}</p>}
    </div>
  </details>
}
