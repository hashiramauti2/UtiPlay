import { useRef, useState, type ReactNode } from 'react'
import { Brand } from '../../ui/Brand'
import { Icon } from '../../ui/Icon'
import { GameDialog } from '../shared/GameDialog'
import { GameViewport } from '../shared/GameViewport'
import type { useGameFullscreen } from '../shared/use-game-fullscreen'
import './race-host.css'

type ProjectorInvite = { pin: string; qr: string; url: string; rejoin?: boolean }

export function LiveProjector({ mode, title, fullscreen, invite, className = '', titleIcon, headerActions, message, footer, children }: {
  mode: string
  title: string
  fullscreen: ReturnType<typeof useGameFullscreen>
  invite?: ProjectorInvite
  className?: string
  titleIcon?: ReactNode
  headerActions?: ReactNode
  message: ReactNode
  footer: ReactNode
  children: ReactNode
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const linkInput = useRef<HTMLInputElement>(null)

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('Tautan disalin.')
    } catch {
      linkInput.current?.focus()
      linkInput.current?.select()
      setCopyStatus('Salin tautan dari kolom.')
    }
  }

  return <GameViewport className={`race-projector ${className}`} label={'Layar guru ' + mode}>
    <header className="race-projector-header">
      <a href="/" aria-label="Beranda UtiPlay"><Brand variant="landscape" linked={false} /></a>
      <div className="race-projector-title">{titleIcon}<div><strong>{mode}</strong><span title={title}>{title}</span></div></div>
      <div className="race-projector-actions">
        {invite && <button className="ui-button race-share-button" type="button" aria-haspopup="dialog" onClick={() => { setCopyStatus(''); setShareOpen(true) }}>
          <Icon name="scan" /><span>PIN &amp; QR</span><strong>{invite.pin}</strong>
        </button>}
        <button className="ui-button race-fullscreen-button" type="button" aria-pressed={fullscreen.active} disabled={fullscreen.pending} onClick={() => void fullscreen.toggle()}>
          <Icon name={fullscreen.active && !titleIcon ? 'minimize' : 'fullscreen'} /><span>{fullscreen.active ? 'Keluar layar penuh' : 'Layar penuh'}</span>
        </button>
        {headerActions}
      </div>
    </header>
    <main className="race-projector-main">
      <div className="race-stage-messages">
        {fullscreen.error && <p className="race-stale" role="status">{fullscreen.error}</p>}
        {message}
      </div>
      {children}
    </main>
    <footer className="race-projector-footer">{footer}</footer>
    {shareOpen && invite && <GameDialog title={'PIN & QR ' + mode} onClose={() => setShareOpen(false)}>
      <div className="race-share-dialog">
        <strong className="live-pin-display">{invite.pin}</strong>
        {invite.qr && <img src={invite.qr} width={300} height={300} alt={'QR untuk bergabung ' + mode} />}
        {invite.rejoin ? <><p>Pakai akun UtiPlay yang sama untuk melanjutkan sesi.</p><p>Peserta baru hanya dapat bergabung sebelum sesi dimulai.</p></> : <p>Masukkan PIN atau scan QR di UtiPlay.</p>}
        <label htmlFor="projector-join-link">Tautan peserta</label>
        <div><input id="projector-join-link" ref={linkInput} value={invite.url} readOnly onFocus={event => event.currentTarget.select()} />
          <button type="button" className="ui-button" onClick={() => void copy(invite.url)}><Icon name="share" />Salin tautan</button></div>
        {copyStatus && <p role="status">{copyStatus}</p>}
      </div>
    </GameDialog>}
  </GameViewport>
}
