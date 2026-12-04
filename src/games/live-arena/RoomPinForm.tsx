import { useId } from 'react'
import { Icon } from '../../ui/Icon'
import './room-pin-form.css'

export function RoomPinForm({ pin, busy = false, disabled = false, loginRequired = false, onJoin, onPinChange, onScan }: {
  pin: string; busy?: boolean; disabled?: boolean; loginRequired?: boolean; onJoin: (pin: string) => void; onPinChange: (pin: string) => void; onScan: () => void
}) {
  const id = useId()
  const normalizedPin = pin.replace(/\s+/g, '').toUpperCase()
  const mode = normalizedPin.startsWith('B') ? 'Battle' : normalizedPin.startsWith('L') ? 'Live Arena' : normalizedPin.startsWith('T') ? 'Tournament' : null
  const valid = /^[LBT]\d{6}$/.test(normalizedPin)
  const blocked = disabled && mode !== 'Tournament'
  const needsLogin = loginRequired && mode !== 'Tournament'
  return <form className="room-pin-form" data-mode={mode ?? undefined} aria-busy={busy} onSubmit={event => { event.preventDefault(); if (valid && !busy && !blocked) onJoin(normalizedPin) }}>
    <label htmlFor={id}>PIN room</label>
    <div className="room-pin-input-row"><input id={id} name="pin" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} aria-describedby={id + '-kind'} maxLength={20} value={pin} disabled={busy} onChange={event => onPinChange(event.target.value.toUpperCase())} placeholder="Contoh: T123456" required />
      <button className="ui-button join-scan-button" type="button" disabled={busy} onClick={onScan}><Icon name="scan" />Scan QR</button>
    </div>
    <p id={id + '-kind'} className="room-pin-hint" role="status">{mode === 'Tournament' ? 'Terdeteksi: Tournament. Cara masuk mengikuti pengaturan lomba.' : mode === 'Battle' ? 'Terdeteksi: Battle private.' : mode === 'Live Arena' ? 'Terdeteksi: Live Arena.' : 'B, L, atau T + 6 angka. Mode dikenali otomatis.'}</p>
    {needsLogin && <p className="room-pin-hint">Login diperlukan. PIN tetap tersimpan.</p>}
    <button className="ui-button ui-button-primary" disabled={busy || blocked || !valid} type="submit"><Icon name={busy ? 'refresh' : 'rocket'} />{busy ? 'Menghubungkan…' : (needsLogin ? 'Masuk & gabung ' : 'Gabung ') + (mode ?? 'room')}{!busy && <Icon name="arrowRight" />}</button>
  </form>
}
