import { useId, useState } from 'react'
import { Icon } from '../../ui/Icon'
import './room-pin-form.css'

export function RoomPinForm({ initialPin = '', busy = false, disabled = false, loginRequired = false, defaultMode = 'room', onJoin, onPinChange }: {
  initialPin?: string; busy?: boolean; disabled?: boolean; loginRequired?: boolean; defaultMode?: string; onJoin: (pin: string) => void; onPinChange?: () => void
}) {
  const id = useId()
  const [pin, setPin] = useState(initialPin.toUpperCase())
  const normalizedPin = pin.replace(/\s+/g, '').toUpperCase()
  const mode = normalizedPin.startsWith('B') ? 'Battle' : normalizedPin.startsWith('L') ? 'Live Arena' : normalizedPin.startsWith('T') ? 'Tournament' : null
  const valid = /^[LBT]\d{6}$/.test(normalizedPin)
  const blocked = disabled && mode !== 'Tournament'
  const needsLogin = loginRequired && mode !== 'Tournament'
  return <form className="room-pin-form" data-mode={mode ?? undefined} aria-busy={busy} onSubmit={event => { event.preventDefault(); if (valid && !busy && !blocked) onJoin(normalizedPin) }}>
    <label htmlFor={id}>PIN room</label>
    <input id={id} name="pin" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-describedby={id + '-kind'} maxLength={20} value={pin} disabled={busy} onChange={event => { setPin(event.target.value.toUpperCase()); onPinChange?.() }} placeholder="Contoh: T123456" required />
    <p id={id + '-kind'} className="room-pin-hint" role="status">{mode === 'Tournament' ? 'Terdeteksi: Tournament. Cara masuk mengikuti pengaturan lomba.' : mode === 'Battle' ? 'Terdeteksi: Battle private.' : mode === 'Live Arena' ? 'Terdeteksi: Live Arena.' : 'Huruf B, L, atau T diikuti 6 angka. Mode dikenali otomatis.'}</p>
    {needsLogin && <p className="room-pin-hint">Masuk dengan akunmu untuk bergabung. PIN tetap tersimpan setelah login.</p>}
    <button className="ui-button ui-button-primary" disabled={busy || blocked || !valid} type="submit"><Icon name={busy ? 'refresh' : 'rocket'} />{busy ? 'Menghubungkan…' : (needsLogin ? 'Masuk & gabung ' : 'Gabung ') + (mode ?? defaultMode)}{!busy && <Icon name="arrowRight" />}</button>
  </form>
}
