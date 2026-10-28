import { useId, useState } from 'react'
import { Icon } from '../../ui/Icon'

export function RoomPinForm({ initialPin = '', busy = false, disabled = false, loginRequired = false, autoFocus = false, defaultMode = 'room', variant = 'default', onJoin }: {
  initialPin?: string; busy?: boolean; disabled?: boolean; loginRequired?: boolean; autoFocus?: boolean; defaultMode?: string; variant?: 'default' | 'arcade'; onJoin: (pin: string) => void
}) {
  const id = useId()
  const [pin, setPin] = useState(initialPin.toUpperCase())
  const normalizedPin = pin.replace(/\s+/g, '').toUpperCase()
  const mode = normalizedPin.startsWith('B') ? 'Battle' : normalizedPin.startsWith('L') ? 'Live Arena' : normalizedPin.startsWith('T') ? 'Tournament' : null
  const valid = /^[LBT]\d{6}$/.test(normalizedPin)
  const blocked = disabled && mode !== 'Tournament'
  const needsLogin = loginRequired && mode !== 'Tournament'
  return <form className="room-pin-form" data-variant={variant} data-mode={mode ?? undefined} onSubmit={event => { event.preventDefault(); if (valid && !busy && !blocked) onJoin(normalizedPin) }}>
    {variant === 'arcade' ? <div id={id + '-help'} className="room-pin-examples">
      <div className="room-pin-example room-pin-example-battle"><span className="room-pin-example-icon"><Icon name="bolt" /></span><span><strong>Battle private</strong><span>Contoh <b>B123456</b></span></span></div>
      <div className="room-pin-example room-pin-example-live"><span className="room-pin-example-icon"><Icon name="users" /></span><span><strong>Live Arena</strong><span>Contoh <b>L123456</b></span></span></div>
    </div> : <p id={id + '-help'}>Masukkan PIN lengkap dari pembuat room: <strong>B123456</strong> untuk Battle private, <strong>L123456</strong> untuk Live Arena, atau <strong>T123456</strong> untuk Tournament.</p>}
    <label htmlFor={id}>PIN room</label>
    <input id={id} name="pin" autoComplete="off" autoCapitalize="characters" data-dialog-autofocus={autoFocus || undefined} spellCheck={false} aria-describedby={id + '-help ' + id + '-kind'} maxLength={20} value={pin} disabled={busy} onChange={event => setPin(event.target.value.toUpperCase())} placeholder="B123456 atau L123456" required />
    <p id={id + '-kind'} className="room-pin-hint" role="status">{mode === 'Tournament' ? 'Terdeteksi: Tournament. Peserta dapat masuk tanpa akun.' : mode === 'Battle' ? 'Terdeteksi: Battle private.' : mode === 'Live Arena' ? 'Terdeteksi: Live Arena.' : 'Sertakan huruf B, L, atau T di depan enam angka PIN.'}</p>
    {needsLogin && <p className="room-pin-hint">Masuk dengan akunmu untuk bergabung. PIN tetap tersimpan setelah login.</p>}
    <button className="ui-button ui-button-primary" disabled={busy || blocked || !valid} type="submit">{variant === 'arcade' && <Icon name={busy ? 'refresh' : 'rocket'} />}{busy ? 'Menghubungkan…' : (needsLogin ? 'Masuk & gabung ' : 'Gabung ') + (mode ?? defaultMode)}{variant === 'arcade' && !busy && <Icon name="arrowRight" />}</button>
  </form>
}
