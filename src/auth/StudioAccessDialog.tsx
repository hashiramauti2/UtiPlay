import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { playApi, playLoginUrl } from '../services/play-api'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import './studio-access.css'

export function StudioAccessDialog({ destination, unavailable = false, onClose }: {
  destination: string
  unavailable?: boolean
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const [retrying, setRetrying] = useState(false)
  const [failed, setFailed] = useState(unavailable)
  const { leavePage } = useUi()

  useEffect(() => { dialog.current?.showModal(); later.current?.focus() }, [])

  const dismiss = () => { dialog.current?.close(); onClose() }

  const retry = async () => {
    setRetrying(true)
    playApi.refreshSession()
    try {
      const session = await playApi.session()
      if (session) leavePage(destination)
      else setFailed(false)
    } catch { setFailed(true) }
    finally { setRetrying(false) }
  }

  return createPortal(<dialog ref={dialog} className="studio-access-dialog arcade-scrollbar" aria-labelledby="studio-access-title" aria-describedby="studio-access-description"
    onCancel={(event) => { event.preventDefault(); dismiss() }} onClick={(event) => { if (event.target === event.currentTarget) dismiss() }}>
    <div className="studio-access-content">
      <button type="button" className="studio-access-close" aria-label="Tutup modal masuk" onClick={dismiss}><Icon name="close" /></button>
      <Brand variant="mark" linked={false} />
      <span className="studio-access-kicker">Ruang kreatifmu menanti</span>
      <h2 id="studio-access-title">{failed ? 'Akun belum bisa diperiksa' : 'Masuk dulu, yuk!'}</h2>
      <p id="studio-access-description">{failed ? 'Layanan akun belum dapat dihubungi. Coba lagi untuk membuka Studio.' : 'Studio adalah ruangmu menyiapkan paket soal dan merancang keseruan kelas. Masuk untuk melanjutkan.'}</p>
      <div className="studio-access-benefits"><span><Icon name="layers" />Kelola paket soal</span><span><Icon name="game" />Siap untuk dimainkan</span></div>
      {failed
        ? <button type="button" className="ui-button ui-button-primary" disabled={retrying} onClick={() => void retry()}><Icon name="refresh" />{retrying ? 'Memeriksa akun…' : 'Coba lagi'}</button>
        : <a className="ui-button ui-button-primary" href={playLoginUrl(destination)}><Icon name="user" />Masuk ke UtiPlay<Icon name="arrowRight" /></a>}
      <button ref={later} type="button" className="studio-access-later" onClick={dismiss}>Jelajahi game dulu</button>
      {!failed && <small>Gunakan akun Google atau akun sekolah UtiClass.</small>}
    </div>
  </dialog>, document.body)
}
