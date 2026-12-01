import { useEffect, useState } from 'react'
import { Icon } from '../ui/Icon'
import './account-link-notice.css'

const SUCCESS_MESSAGES: Record<string, string> = {
  utiverse: 'Akun Utiverse berhasil dihubungkan ke akun UtiPlay ini.',
  uticlass: 'Akun UtiClass berhasil dihubungkan ke akun UtiPlay ini.',
}

const ERROR_MESSAGES: Record<string, string> = {
  login_required: 'Masuk ke UtiPlay dulu sebelum menghubungkan akun.',
  utiverse_not_configured: 'Penghubungan akun Utiverse belum tersedia. Coba lagi nanti.',
  utiverse_unavailable: 'Utiverse belum dapat dihubungi. Coba hubungkan lagi nanti.',
  utiverse_invalid_state: 'Sesi penghubungan sudah kedaluwarsa. Mulai lagi dari menu akun.',
  utiverse_invalid_token: 'Identitas Utiverse belum dapat diverifikasi. Coba lagi.',
  utiverse_session_changed: 'Sesi UtiPlay berubah saat penghubungan. Masuk kembali lalu coba lagi.',
  utiverse_identity_conflict: 'Akun Utiverse ini sudah terhubung ke akun UtiPlay lain. Jika akun UtiClass-mu yang utama, masuk ke akun itu lalu hubungkan akun lama ini untuk menggabungkan riwayat.',
  google_identity_conflict: 'Akun Google ini sudah terhubung ke akun UtiPlay lain. Masuk ke akun UtiClassmu lalu hubungkan lagi untuk menggabungkan riwayat.',
  uticlass_unavailable: 'UtiClass belum dapat dihubungi. Coba hubungkan lagi nanti.',
  uticlass_invalid_state: 'Sesi penghubungan sudah kedaluwarsa. Mulai lagi dari menu akun.',
  uticlass_session_changed: 'Sesi UtiPlay berubah saat penghubungan. Masuk kembali lalu coba lagi.',
  uticlass_identity_conflict: 'Akun UtiClass ini sudah terhubung ke akun UtiPlay lain. Masuk ke akun UtiClass itu, lalu hubungkan akun Google/Utiverse lamamu untuk menggabungkan riwayat.',
}

type Notice = { message: string; error: boolean }

export function AccountLinkNotice() {
  const [notice] = useState<Notice | null>(() => {
    const params = new URLSearchParams(window.location.search)
    const linked = params.get('linked')
    const error = params.get('link_error')
    if (!linked && !error) return null
    return error
      ? { message: ERROR_MESSAGES[error] || 'Akun belum berhasil dihubungkan. Coba lagi dari menu akun.', error: true }
      : { message: SUCCESS_MESSAGES[linked || ''] || 'Akun berhasil dihubungkan.', error: false }
  })
  const [open, setOpen] = useState(notice !== null)

  useEffect(() => {
    if (!notice) return
    const params = new URLSearchParams(window.location.search)
    params.delete('linked')
    params.delete('link_error')
    const query = params.toString()
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
  }, [notice])

  if (!notice || !open) return null

  return <div className={`account-link-notice${notice.error ? ' is-error' : ''}`} role={notice.error ? 'alert' : 'status'}>
    <Icon name={notice.error ? 'alert' : 'shield'} />
    <p>{notice.message}</p>
    <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setOpen(false)}><Icon name="close" /></button>
  </div>
}
