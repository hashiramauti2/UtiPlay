import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../ui/Icon'
import { getInstallState, subscribeInstall, takeInstallPrompt } from './install'
import './pwa.css'

function InstallDialog({ available, onClose }: { available: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(navigator.userAgent)

  useEffect(() => { dialog.current?.showModal() }, [])
  const dismiss = () => { dialog.current?.close(); onClose() }
  const install = async () => {
    const prompt = takeInstallPrompt()
    if (!prompt) return
    setBusy(true)
    try {
      await prompt.prompt()
      const choice = await prompt.userChoice
      setMessage(choice.outcome === 'accepted' ? 'Ikuti petunjuk browser untuk menyelesaikan pemasangan.' : 'Pemasangan belum dilanjutkan. Kamu tetap bisa bermain lewat browser.')
    } catch { setMessage('Gunakan menu browser untuk memasang UtiPlay, atau coba lagi nanti.') }
    finally { setBusy(false) }
  }

  return createPortal(<dialog ref={dialog} className="pwa-dialog" aria-labelledby="pwa-title" aria-describedby="pwa-description"
    onCancel={event => { event.preventDefault(); dismiss() }} onClick={event => { if (event.target === event.currentTarget) dismiss() }}>
    <div className="pwa-dialog-content">
      <button type="button" className="pwa-close" aria-label="Tutup panduan pemasangan" onClick={dismiss}><Icon name="close" /></button>
      <img src="/assets/brand/pwa-192.png" alt="" width="80" height="80" />
      <p className="pwa-kicker">Selalu dekat, siap bermain</p>
      <h2 id="pwa-title">Pasang UtiPlay</h2>
      <p id="pwa-description">Buka langsung dari layar utama HP atau daftar aplikasi laptop.</p>
      {available ? <button type="button" className="ui-button ui-button-primary" disabled={busy} onClick={() => void install()}><Icon name="download" />Pasang sekarang</button> : !busy && !message && <ol className="pwa-instructions">
        {ios ? <><li>Buka UtiPlay di Safari, lalu buka menu <strong>Bagikan</strong>.</li><li>Pilih <strong>Tambahkan ke Layar Utama</strong>, lalu <strong>Tambah</strong>.</li></> : android ? <><li>Buka menu <strong>⋮</strong> di browser Chrome.</li><li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>, lalu ikuti petunjuknya.</li></> : <><li>Buka UtiPlay di Chrome atau Edge.</li><li>Klik ikon instal di bilah alamat atau pilih <strong>Instal UtiPlay</strong> melalui menu browser, jika tersedia.</li></>}
      </ol>}
      {message && <p role="status" className="pwa-message">{message}</p>}
      <p className="pwa-note">Permainan live dan akses akun tetap memerlukan internet. Pemasangan bersifat opsional.</p>
      <button type="button" className="pwa-later" onClick={dismiss}>Lanjut jelajahi game</button>
    </div>
  </dialog>, document.body)
}

export function InstallApp() {
  const { prompt, installed } = useSyncExternalStore(subscribeInstall, getInstallState)
  const [open, setOpen] = useState(false)
  if (installed) return null
  return <div className="pwa-install">
    <button type="button" className="pwa-install-trigger" onClick={() => setOpen(true)}><Icon name="download" />Pasang UtiPlay</button>
    <span>Akses cepat dari layar utama</span>
    {open && <InstallDialog available={!!prompt} onClose={() => setOpen(false)} />}
  </div>
}
