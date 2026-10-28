import { useEffect, useRef, useState } from 'react'
import { GameDialog } from '../games/shared/GameDialog'
import { RoomPinForm } from '../games/live-arena/RoomPinForm'
import { Icon } from '../ui/Icon'
import { liveApi } from '../services/live-api'
import { playApi, playLoginUrl, PlayApiError, type PlaySession } from '../services/play-api'
import '../games/shared/game-viewport.css'
import './join-room-dialog.css'

export function JoinRoomDialog({ onClose }: { onClose: () => void }) {
  const [session, setSession] = useState<PlaySession | null>()
  const [accountError, setAccountError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    let alive = true
    void playApi.session().then(value => { if (alive) { setSession(value); setAccountError('') } }).catch(() => { if (alive) setAccountError('Akun belum dapat dihubungkan. Coba hubungkan kembali.') })
    return () => { alive = false; mounted.current = false }
  }, [attempt])
  const join = async (pin: string) => {
    if (/^T\d{6}$/.test(pin)) { window.location.assign('/?game=live-tournament&pin=' + encodeURIComponent(pin)); return }
    if (busy || session === undefined) return
    if (session === null) {
      window.location.assign(playLoginUrl('/?view=join&pin=' + encodeURIComponent(pin)))
      return
    }
    if (session.status !== 'active') return
    setBusy(true); setError('')
    try {
      const room = await liveApi.join(pin, crypto.randomUUID())
      if (!mounted.current) return
      const game = room.mode === 'battle-private' || room.mode === 'battle-public' ? 'battle' : 'live-arena'
      window.location.assign('/?game=' + game + '&room=' + encodeURIComponent(room.id))
    } catch (problem) {
      if (!mounted.current) return
      setError(problem instanceof PlayApiError && problem.status === 404 ? 'Room tidak ditemukan atau tidak tersedia lewat PIN. Periksa kembali PIN dari pembuat room.' : problem instanceof Error ? problem.message : 'Belum dapat bergabung. Coba lagi.')
      setBusy(false)
    }
  }
  return <GameDialog title="Gabung dengan PIN" onClose={onClose} autoFocusClose={false}>
    <div className="room-pin-dialog">
      <div className="room-pin-welcome">
        <div className="room-pin-welcome-copy">
          <span className="room-pin-kicker"><Icon name="spark" />Mabar dimulai di sini</span>
          <h3>Siap main<br /><span>bareng?</span></h3>
          <p>Masukkan PIN dari teman atau gurumu. Yuk, masuk ke arena!</p>
        </div>
        <div className="room-pin-mascot" aria-hidden="true">
          <span className="room-pin-orbit" />
          <Icon name="star" className="room-pin-star room-pin-star-one" />
          <Icon name="spark" className="room-pin-star room-pin-star-two" />
          <img src="/assets/landing/arcade-loading-mascot.webp" alt="" width={1280} height={1280} />
          <span className="room-pin-mascot-tag">LET’S PLAY!</span>
        </div>
      </div>
      <RoomPinForm variant="arcade" initialPin={new URLSearchParams(window.location.search).get('pin') ?? ''} busy={busy} disabled={session === undefined || session !== null && session.status !== 'active'} loginRequired={session === null} autoFocus onJoin={pin => { void join(pin) }} />
      {accountError ? <div role="alert"><p>{accountError}</p><button className="ui-button" onClick={() => { playApi.refreshSession(); setAttempt(value => value + 1) }}>Coba hubungkan akun</button></div> : session === undefined ? <p className="room-pin-hint" role="status">Menyiapkan akun…</p> : session !== null && session.status !== 'active' ? <p role="alert">Akunmu belum aktif untuk bermain.</p> : null}
      {error && <p className="room-pin-error" role="alert">{error}</p>}
      <p className="room-pin-note"><Icon name="bolt" /><span>Mau cari lawan otomatis? Buka halaman <strong>Battle</strong>, tanpa PIN.</span></p>
    </div>
  </GameDialog>
}
