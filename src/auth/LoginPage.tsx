import { useEffect, useState } from 'react'
import { googleLoginUrl, playApi, safeLoginReturnTo, utiClassLoginUrl, utiverseLoginUrl } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import './auth.css'

const ERROR_MESSAGES: Record<string, string> = {
  utiverse_not_configured: 'Login Utiverse belum tersedia. Silakan coba lagi nanti.',
  utiverse_cancelled: 'Login Utiverse dibatalkan. Kamu bisa mencoba lagi.',
  utiverse_invalid_state: 'Sesi masuk sudah kedaluwarsa. Mulai login lagi.',
  utiverse_invalid_token: 'Identitas Utiverse belum dapat diverifikasi. Silakan masuk kembali.',
  utiverse_unavailable: 'Utiverse belum dapat dihubungi. Silakan coba lagi nanti.',
  utiverse_account_disabled: 'Akun UtiPlay ini dinonaktifkan. Hubungi pengelola.',
  utiverse_identity_conflict: 'Pengaitan akun berbeda dari akun UtiPlay yang sudah ada. Hubungi pengelola agar riwayatmu tetap terjaga.',
  utiverse_session_changed: 'Akun yang sedang masuk berubah. Keluar dari UtiPlay lalu mulai login lagi.',
  utiverse_google_required: 'Hubungkan Google dari pengaturan Akun Utiverse, lalu coba lagi. Kamu juga bisa memilih Lanjutkan dengan Utiverse.',
  google_not_configured: 'Login Google belum tersedia. Silakan gunakan UtiClass atau coba lagi nanti.',
  google_cancelled: 'Login Google dibatalkan. Kamu bisa mencoba lagi kapan saja.',
  google_invalid_state: 'Sesi masuk sudah kedaluwarsa. Mulai login Google lagi.',
  google_invalid_token: 'Identitas Google belum dapat diverifikasi. Silakan masuk kembali.',
  google_unavailable: 'Google belum dapat dihubungi. Coba masuk kembali dalam beberapa saat.',
  google_account_disabled: 'Akun UtiPlay ini dinonaktifkan. Hubungi pengelola untuk bantuan.',
}

export function LoginPage({ preview = false }: { preview?: boolean }) {
  const params = new URLSearchParams(window.location.search)
  const returnTo = safeLoginReturnTo(params.get('return_to'))
  const authError = params.get('auth_error')
  const [googleAvailable, setGoogleAvailable] = useState<boolean | null>(null)
  const [utiverseAvailable, setUtiverseAvailable] = useState(false)
  const [providerError, setProviderError] = useState(false)

  useEffect(() => {
    if (preview) return
    let active = true
    void playApi.authProviders().then((providers) => {
      if (active) {
        setGoogleAvailable(providers.google)
        setUtiverseAvailable(providers.utiverse === true)
      }
    }).catch(() => { if (active) setProviderError(true) })
    return () => { active = false }
  }, [preview])

  return (
    <main className="auth-shell">
      <a className="auth-home" href="/"><Icon name="arrowLeft" /> Kembali ke UtiPlay</a>
      <section className="auth-card" aria-labelledby="auth-title">
        <Brand variant="stacked" linked={false} />
        <h1 id="auth-title">Masuk atau daftar</h1>
        <p className="auth-intro">Pilih akun untuk melanjutkan permainanmu.</p>
        {authError && <p className="auth-error" role="alert">{ERROR_MESSAGES[authError] || 'Masuk belum berhasil. Silakan coba lagi.'}</p>}
        {googleAvailable !== false ? (
          <a className="auth-google" href={googleLoginUrl(returnTo)}><GoogleIcon />Lanjutkan dengan Google</a>
        ) : (
          <button className="auth-google" type="button" disabled><GoogleIcon />Login Google belum tersedia</button>
        )}
        <p className="auth-note">{utiverseAvailable ? 'Masuk dengan Google juga menghubungkan Akun Utiverse. Akun dan riwayat UtiPlay lamamu tetap dipakai.' : 'Pertama kali di sini? Akun member UtiPlay dibuat saat kamu masuk dengan Google.'}</p>
        {utiverseAvailable && <a className="auth-school auth-utiverse" href={utiverseLoginUrl(returnTo)}><Icon name="user" />Lanjutkan dengan Utiverse</a>}
        {providerError && <div className="auth-error" role="alert">Status layanan belum dapat diperiksa. Kamu tetap bisa mencoba masuk. <button type="button" className="ui-button" onClick={() => window.location.reload()}><Icon name="refresh" />Coba lagi</button></div>}
        <div className="auth-divider"><span>Warga sekolah</span></div>
        <a className="auth-school" href={utiClassLoginUrl(returnTo)}>Lanjutkan dengan UtiClass</a>
        <p className="auth-note">Guru dan siswa dapat memakai akun sekolah yang sudah ada.</p>
      </section>
    </main>
  )
}

function GoogleIcon() {
  return <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 20.5H24v8h11.2c-1 5.1-5.4 8-11.2 8a12.5 12.5 0 1 1 0-25c3 0 5.5 1 7.6 3l5.9-5.9A20.7 20.7 0 0 0 24 3a21 21 0 1 0 0 42c12 0 20-8.4 20-20.2 0-1.4-.1-2.9-.4-4.3Z"/><path fill="#34A853" d="M24 45c5.7 0 10.5-1.9 14-5.1l-6.9-5.4a13 13 0 0 1-7.1 2 12.5 12.5 0 0 1-11.8-8.6l-7.1 5.5A21 21 0 0 0 24 45Z"/><path fill="#FBBC05" d="M12.2 27.9a12.5 12.5 0 0 1 0-7.8l-7.1-5.5a21 21 0 0 0 0 18.8l7.1-5.5Z"/><path fill="#EA4335" d="M24 11.5c3 0 5.5 1 7.6 3l5.9-5.9A20.7 20.7 0 0 0 24 3 21 21 0 0 0 5.1 14.6l7.1 5.5A12.5 12.5 0 0 1 24 11.5Z"/></svg>
}
