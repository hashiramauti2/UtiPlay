import { useEffect, useState, type MouseEvent } from 'react'
import { PlayApiError, parseUtiverseSubjectHint, playApi, playLoginUrl, safeLoginReturnTo, schoolLoginUrl, utiClassLoginUrl, utiverseLoginUrl, type PlaySession } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { ArcadeLoading, type UtiverseHandoff } from '../ui/ArcadeLoading'
import { Icon } from '../ui/Icon'
import { authorizedReturnTo, canAccessStudentAssessments } from './studio-access'
import './auth.css'

const ERROR_MESSAGES: Record<string, string> = {
  login_required: 'Masuk ke UtiPlay dulu sebelum menghubungkan akun.',
  utiverse_not_configured: 'Login Utiverse belum tersedia. Silakan coba lagi nanti.',
  utiverse_cancelled: 'Login Utiverse dibatalkan. Kamu bisa mencoba lagi.',
  utiverse_invalid_state: 'Sesi masuk sudah kedaluwarsa. Mulai login lagi.',
  utiverse_invalid_token: 'Identitas Utiverse belum dapat diverifikasi. Silakan masuk kembali.',
  utiverse_unavailable: 'Utiverse belum dapat dihubungi. Silakan coba lagi nanti.',
  utiverse_account_disabled: 'Akun UtiPlay ini dinonaktifkan. Hubungi pengelola.',
  utiverse_identity_conflict: 'Pengaitan akun berbeda dari akun UtiPlay yang sudah ada. Hubungi pengelola agar riwayatmu tetap terjaga.',
  utiverse_session_changed: 'Silakan masuk lagi untuk melanjutkan ke UtiPlay.',
  utiverse_account_mismatch: 'Akun Utiverse yang sedang masuk berbeda dari akun MABA. Periksa akun Utiverse, lalu buka UtiPlay kembali dari MABA.',
  utiverse_google_required: 'Hubungkan Google dari pengaturan Akun Utiverse, lalu coba lagi. Kamu juga bisa memilih Lanjutkan dengan Utiverse.',
  google_not_configured: 'Login Google belum tersedia. Silakan gunakan UtiClass atau coba lagi nanti.',
  google_cancelled: 'Login Google dibatalkan. Kamu bisa mencoba lagi kapan saja.',
  google_invalid_state: 'Sesi masuk sudah kedaluwarsa. Mulai login Google lagi.',
  google_invalid_token: 'Identitas Google belum dapat diverifikasi. Silakan masuk kembali.',
  google_unavailable: 'Google belum dapat dihubungi. Coba masuk kembali dalam beberapa saat.',
  google_account_disabled: 'Akun UtiPlay ini dinonaktifkan. Hubungi pengelola untuk bantuan.',
}

export function LoginPage({ preview = false, schoolEntry = false }: { preview?: boolean; schoolEntry?: boolean }) {
  const params = new URLSearchParams(window.location.search)
  const school = schoolEntry || params.get('school') === '1'
  const returnTo = safeLoginReturnTo(params.get('return_to'), schoolEntry ? '/?game=arcade&view=assessments' : '/')
  const authError = params.get('auth_error')
  const sessionChanged = authError === 'utiverse_session_changed'
  const useLocalLogin = params.get('local') === '1'
  const expectedSubject = parseUtiverseSubjectHint(params.get('sso_subject'))
  const sharedLoginUrl = utiverseLoginUrl(returnTo, school ? 'school' : undefined, expectedSubject)
  const [providers, setProviders] = useState<{ utiverse: boolean; uticlass: boolean; school: boolean } | null>(null)
  const [providerError, setProviderError] = useState(false)
  const [session, setSession] = useState<PlaySession | null>(null)
  const [sessionUnavailable, setSessionUnavailable] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [switchError, setSwitchError] = useState(false)
  const [handoff, setHandoff] = useState<UtiverseHandoff | null>(null)

  function startUtiverse(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    const url = event.currentTarget.href
    setHandoff(current => current ?? { url, history: 'assign' })
  }

  useEffect(() => {
    if (!handoff) return
    const restoreLogin = (event: PageTransitionEvent) => {
      if (event.persisted) setHandoff(null)
    }
    window.addEventListener('pageshow', restoreLogin)
    return () => window.removeEventListener('pageshow', restoreLogin)
  }, [handoff])

  async function switchAccount() {
    setSwitching(true)
    setSwitchError(false)
    const loginPage = school ? schoolLoginUrl(returnTo) : playLoginUrl(returnTo)
    const destination = expectedSubject ? `${loginPage}&sso_subject=${encodeURIComponent(expectedSubject)}` : loginPage
    try {
      const logoutUrl = await playApi.logout(destination)
      if (logoutUrl) window.location.assign(logoutUrl)
      else window.location.replace(destination)
    } catch (error) {
      if (error instanceof PlayApiError && error.status === 401) {
        window.location.replace(destination)
        return
      }
      setSwitching(false)
      setSwitchError(true)
    }
  }

  useEffect(() => {
    if (preview) return
    let active = true
    void (async () => {
      const current = sessionChanged || (!authError && !useLocalLogin)
        ? await playApi.session().catch(() => undefined) : null
      if (!active) return
      if (current) {
        setSession(current)
        return
      }
      setSessionUnavailable(current === undefined)

      const providers = await playApi.authProviders()
      if (!active) return
      const availableProviders = { utiverse: providers.utiverse === true, uticlass: providers.uticlass, school: providers.school_login === true }
      if (current === null && providers.utiverse === true && (providers.school_login === true || expectedSubject) && !authError && !useLocalLogin) {
        const available = await playApi.utiverseAvailable().catch((error: unknown) => {
          // Older API releases can still start the normal redirect.
          if (error instanceof PlayApiError && error.status === 404) return true
          throw error
        })
        if (!active) return
        if (available) {
          setProviders(availableProviders)
          setHandoff({ url: sharedLoginUrl, history: 'replace' })
          return
        }
        setProviderError(true)
      }
      setProviders(availableProviders)
    })().catch(() => { if (active) setProviderError(true) })
    return () => { active = false }
  }, [preview, authError, useLocalLogin, sessionChanged, expectedSubject, sharedLoginUrl])

  const loading = !preview && !session && !providers && !providerError && (sessionChanged || (!authError && !useLocalLogin))
  const shared = providers?.school || providerError
  const serviceUnavailable = providerError || providers?.utiverse === false || authError === 'utiverse_unavailable' || authError === 'utiverse_not_configured'
  const checkAgain = sessionChanged && sessionUnavailable
  const continueWithSession = session?.status === 'active' && !expectedSubject && (!school || canAccessStudentAssessments(session))

  if (loading || handoff) {
    return <ArcadeLoading active message="Membuka halaman Utiverse…" title="Menghubungkan akun" provider="utiverse" handoff={handoff} />
  }

  return (
    <main className="auth-shell">
      <a className="auth-home" href="/"><Icon name="arrowLeft" /> Kembali ke UtiPlay</a>
      <section className="auth-card" aria-labelledby="auth-title">
        <Brand variant="stacked" linked={false} />
        <h1 id="auth-title">{session ? 'Lanjut ke UtiPlay' : shared || authError ? 'Masuk ke UtiPlay' : 'Pilih akun'}</h1>
        {session ? <>
          <p className="auth-intro">Kamu sudah masuk sebagai <strong>{session.name}</strong>.</p>
          {school && !continueWithSession && <p className="auth-note">Masuk dengan akun siswa UtiClass untuk membuka halaman ini.</p>}
          <div className="auth-recovery-actions">
            {continueWithSession && <a className="ui-button ui-button-primary" href={authorizedReturnTo(session, returnTo)}>Lanjut dengan akun ini</a>}
            <button type="button" className={continueWithSession ? 'ui-button' : 'ui-button ui-button-primary'} disabled={switching} onClick={() => void switchAccount()}>
              {switching ? 'Menyiapkan akun…' : expectedSubject ? 'Keluar dari UtiPlay dan lanjutkan akun MABA' : 'Ganti akun'}
            </button>
          </div>
          {switchError && <p className="auth-error" role="alert">Sesi sebelumnya belum dapat diakhiri. Coba lagi.</p>}
        </> : <>
          {checkAgain ? <p className="auth-error" role="alert">Sesi UtiPlay belum bisa diperiksa. Coba periksa lagi atau masuk langsung lewat UtiClass.</p>
            : serviceUnavailable ? <p className="auth-error" role="alert">Utiverse belum bisa dibuka. Kamu bisa masuk langsung lewat UtiClass.</p>
            : authError && <p className="auth-error" role="alert">{ERROR_MESSAGES[authError] || 'Masuk belum berhasil. Silakan coba lagi.'}</p>}
          {authError === 'utiverse_account_mismatch' && <a className="ui-button" href="https://account.utiverse.app/account?tab=security" target="_blank" rel="noopener noreferrer">Periksa Akun Utiverse</a>}
          {shared || serviceUnavailable || sessionChanged ? <div className="auth-recovery-actions">
            {providers?.uticlass !== false && <a className="ui-button ui-button-primary" href={utiClassLoginUrl(returnTo)}>Masuk langsung lewat UtiClass</a>}
            {checkAgain ? <button type="button" className="ui-button" onClick={() => window.location.reload()}>Periksa sesi lagi</button>
              : providers?.utiverse !== false && <a className="ui-button" href={sharedLoginUrl} onClick={startUtiverse}>Coba lagi lewat Utiverse</a>}
          </div> : <>
            <div className="auth-providers" role="group" aria-label="Pilih akun untuk masuk">
              <ProviderChoice name="Utiverse" icon="utiverse-icon.png" href={sharedLoginUrl} available={providers?.utiverse !== false} onClick={startUtiverse} />
              <ProviderChoice name="UtiClass" icon="uticlass-icon.webp" href={utiClassLoginUrl(returnTo)} available={providers?.uticlass !== false} />
            </div>
            <p className="auth-note">Google tersedia melalui Utiverse.<br />Punya akun sekolah? Pilih UtiClass.</p>
          </>}
          {providers?.uticlass === false && <p className="auth-note" role="status">Login UtiClass belum tersedia. Silakan coba lagi nanti.</p>}
        </>}
      </section>
    </main>
  )
}

function ProviderChoice({ name, icon, href, available, onClick }: { name: string; icon: string; href: string; available: boolean; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const content = <><img src={`/assets/brand/${icon}`} width="64" height="64" alt="" /><span className="auth-provider-label" aria-hidden="true">{name}</span></>
  return available
    ? <a className="auth-provider" href={href} aria-label={`Lanjutkan dengan ${name}`} title={`Lanjutkan dengan ${name}`} onClick={onClick}>{content}</a>
    : <button className="auth-provider" type="button" disabled aria-label={`Login ${name} belum tersedia`}>{content}</button>
}
