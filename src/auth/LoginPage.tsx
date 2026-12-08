import { useEffect, useState } from 'react'
import { playApi, safeLoginReturnTo, utiClassLoginUrl, utiverseLoginUrl } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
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
  utiverse_session_changed: 'Akun yang sedang masuk berubah. Keluar dari UtiPlay lalu mulai login lagi.',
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
  const useLocalLogin = params.get('local') === '1'
  const sharedLoginUrl = utiverseLoginUrl(returnTo, school ? 'school' : undefined)
  const [providers, setProviders] = useState<{ utiverse: boolean; uticlass: boolean; school: boolean } | null>(null)
  const [providerError, setProviderError] = useState(false)
  const [switching, setSwitching] = useState(false)
  const expectedSubject = params.get('sso_subject')

  async function switchAccount() {
    setSwitching(true)
    const destination = `/?sso=1${expectedSubject ? `&sso_subject=${encodeURIComponent(expectedSubject)}` : ''}`
    try {
      const logoutUrl = await playApi.logout(destination)
      if (logoutUrl) window.location.assign(logoutUrl)
      else window.location.replace(destination)
    } catch {
      setSwitching(false)
      setProviderError(true)
    }
  }

  useEffect(() => {
    if (preview) return
    let active = true
    void playApi.authProviders().then((providers) => {
      if (!active) return
      if (providers.school_login === true && providers.utiverse === true && !authError && !useLocalLogin) {
        window.location.replace(sharedLoginUrl)
        return
      }
      setProviders({ utiverse: providers.utiverse === true, uticlass: providers.uticlass, school: providers.school_login === true })
    }).catch(() => { if (active) setProviderError(true) })
    return () => { active = false }
  }, [preview, authError, useLocalLogin, sharedLoginUrl])

  const loading = !preview && !providers && !providerError && !authError && !useLocalLogin

  return (
    <main className="auth-shell">
      <a className="auth-home" href="/"><Icon name="arrowLeft" /> Kembali ke UtiPlay</a>
      <section className="auth-card" aria-labelledby="auth-title">
        <Brand variant="stacked" linked={false} />
        <h1 id="auth-title">{school ? 'Masuk sebagai siswa' : 'Masuk atau daftar'}</h1>
        {loading ? <p className="auth-intro" role="status">Membuka halaman login…</p> : <>
          <p className="auth-intro">{providers?.school ? 'Gunakan akun Utiverse untuk melanjutkan.' : 'Pilih akun untuk melanjutkan permainanmu.'}</p>
          {authError && <p className="auth-error" role="alert">{ERROR_MESSAGES[authError] || 'Masuk belum berhasil. Silakan coba lagi.'}</p>}
          {authError === 'utiverse_account_mismatch' && <a className="ui-button" href="https://account.utiverse.app/account?tab=security" target="_blank" rel="noopener noreferrer">Periksa Akun Utiverse</a>}
          {authError === 'utiverse_session_changed' && expectedSubject && <button type="button" className="ui-button" disabled={switching} onClick={() => void switchAccount()}>{switching ? 'Menyiapkan akun…' : 'Keluar dari UtiPlay dan lanjutkan akun MABA'}</button>}
          {providers?.school ? <>
            <a className="ui-button ui-button-primary" href={sharedLoginUrl}>
              {school ? 'Masuk dengan NISN' : 'Lanjutkan ke Utiverse'}
            </a>
            {providers.uticlass && <p className="auth-note"><a href={utiClassLoginUrl(returnTo)}>Masuk langsung lewat UtiClass</a></p>}
          </> : <>
            <div className="auth-providers" role="group" aria-label="Pilih akun untuk masuk">
              <ProviderChoice name="Utiverse" icon="utiverse-icon.png" href={utiverseLoginUrl(returnTo)} available={providers?.utiverse !== false} />
              <ProviderChoice name="UtiClass" icon="uticlass-icon.webp" href={utiClassLoginUrl(returnTo)} available={providers?.uticlass !== false} />
            </div>
            <p className="auth-note">Google tersedia melalui Utiverse.<br />Punya akun sekolah? Pilih UtiClass.</p>
          </>}
          {providers?.utiverse === false && <p className="auth-note" role="status">Login Utiverse belum tersedia. Silakan coba lagi nanti.</p>}
          {providers?.uticlass === false && <p className="auth-note" role="status">Login UtiClass belum tersedia. Silakan coba lagi nanti.</p>}
          {providerError && <div className="auth-error" role="alert">Status layanan belum dapat diperiksa. Kamu tetap bisa mencoba masuk. <button type="button" className="ui-button" onClick={() => window.location.reload()}><Icon name="refresh" />Coba lagi</button></div>}
        </>}
      </section>
    </main>
  )
}

function ProviderChoice({ name, icon, href, available }: { name: string; icon: string; href: string; available: boolean }) {
  const content = <><img src={`/assets/brand/${icon}`} width="64" height="64" alt="" /><span className="auth-provider-label" aria-hidden="true">{name}</span></>
  return available
    ? <a className="auth-provider" href={href} aria-label={`Lanjutkan dengan ${name}`} title={`Lanjutkan dengan ${name}`}>{content}</a>
    : <button className="auth-provider" type="button" disabled aria-label={`Login ${name} belum tersedia`}>{content}</button>
}
