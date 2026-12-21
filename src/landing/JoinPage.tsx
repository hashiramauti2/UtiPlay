import { useCallback, useEffect, useRef, useState } from 'react'
import { Brand } from '../ui/Brand'
import { Icon } from '../ui/Icon'
import { RoomPinForm } from '../games/live-arena/RoomPinForm'
import { TournamentEntry } from '../games/live-arena/TournamentEntry'
import { useVisualViewport } from '../games/shared/use-visual-viewport'
import { liveApi } from '../services/live-api'
import { competitionApi, competitionError, type TournamentInfo } from '../services/tournament-api'
import { playApi, playLoginUrl, PlayApiError, type PlaySession } from '../services/play-api'
import { roomJoinPath, type ScannedRoom } from '../services/room-links'
import { gameAccessLabel, GAME_NAMES, pinGame, useGameVisibility } from '../games/game-visibility'
import { RoomQrScanner } from './RoomQrScanner'
import './landing.css'
import './join-page.css'

export function JoinPage({ onNavigate = destination => window.location.assign(destination) }: { onNavigate?: (destination: string) => void }) {
  const { catalog } = useGameVisibility()
  const viewport = useVisualViewport<HTMLDivElement>()
  const [lastPin, setLastPin] = useState(() => (window.history.state?.joinTournamentPin ?? window.history.state?.joinPin ?? new URLSearchParams(window.location.search).get('pin') ?? '').replace(/\s+/g, '').toUpperCase())
  const [session, setSession] = useState<PlaySession | null>()
  const [accountError, setAccountError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [scanOpen, setScanOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tournament, setTournament] = useState<{ pin: string; info: TournamentInfo } | null>(() => {
    const state = window.history.state
    return state?.joinTournamentPin && state.joinTournamentInfo ? { pin: state.joinTournamentPin, info: state.joinTournamentInfo } : null
  })
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    const previousTitle = document.title
    document.title = 'Gabung dengan PIN · UtiPlay'
    // Keep old shared links working while giving participants one address.
    window.history.replaceState(window.history.state ?? {}, '', roomJoinPath(new URLSearchParams(window.location.search).get('pin') ?? ''))
    const syncTournament = () => {
      const state = window.history.state
      if (state?.joinTournamentPin && state.joinTournamentInfo) {
        setTournament({ pin: state.joinTournamentPin, info: state.joinTournamentInfo })
        setLastPin(state.joinTournamentPin)
        return
      }
      setTournament(null)
      setLastPin((new URLSearchParams(window.location.search).get('pin') ?? state?.joinPin ?? '').replace(/\s+/g, '').toUpperCase())
      setError('')
    }
    window.addEventListener('popstate', syncTournament)
    return () => { mounted.current = false; window.removeEventListener('popstate', syncTournament); document.title = previousTitle }
  }, [])

  useEffect(() => {
    let alive = true
    void playApi.session().then(value => {
      if (alive) { setSession(value); setAccountError('') }
    }).catch(() => { if (alive) setAccountError('Akun belum dapat diperiksa. Coba hubungkan kembali.') })
    return () => { alive = false }
  }, [attempt])

  const join = async (pin: string) => {
    if (busy) return
    setError('')
    window.history.replaceState(window.history.state ?? {}, '', roomJoinPath(pin))
    const game = pinGame(pin)
    const access = game && catalog?.games[game]
    if (game && access && !access.available) { setError(`${GAME_NAMES[game]} · ${gameAccessLabel(access)}`); return }
    if (!pin.startsWith('T')) {
      if (session === undefined || session !== null && session.status !== 'active') return
      if (session === null) { window.location.assign(playLoginUrl(roomJoinPath(pin))); return }
    }
    setBusy(true)
    try {
      if (pin.startsWith('T')) {
        const caps = await competitionApi.capabilities()
        if (!caps.enabled) { if (mounted.current) setError('Tournament belum tersedia. Hubungi guru atau panitia.'); return }
        const info = await competitionApi.info(pin)
        if (mounted.current) {
          setLastPin(pin)
          setTournament({ pin, info })
          window.history.pushState(
            { ...(window.history.state ?? {}), joinTournamentPin: pin, joinTournamentInfo: info, joinPin: pin },
            '',
            roomJoinPath(pin),
          )
        }
      } else {
        const room = await liveApi.join(pin, crypto.randomUUID())
        if (mounted.current) onNavigate('/?game=' + (room.mode.startsWith('battle-') && room.mode !== 'battle-royale' ? 'battle' : 'live-arena') + '&room=' + encodeURIComponent(room.id))
      }
    } catch (problem) {
      if (mounted.current) setError(problem instanceof PlayApiError && problem.status === 404
        ? 'Room tidak ditemukan atau tidak tersedia lewat PIN. Periksa kembali PIN dari pembuat room.'
        : competitionError(problem))
    } finally { if (mounted.current) setBusy(false) }
  }

  const useScan = useCallback((result: ScannedRoom) => {
    setScanOpen(false)
    if (result.kind === 'controller') { window.location.assign(result.path); return }
    setLastPin(result.pin)
    setError('')
  }, [])

  const retryAccount = () => { playApi.refreshSession(); setAccountError(''); setAttempt(value => value + 1) }

  return <div ref={viewport} className="join-page" data-step={tournament ? 'identity' : 'pin'}>
    <picture className="join-world" aria-hidden="true">
      <source media="(max-width: 700px)" srcSet="/assets/landing/neon-arcade-hero-mobile-v1.webp" />
      <img src="/assets/landing/neon-arcade-hero.webp" alt="" width={2048} height={768} fetchPriority="high" />
    </picture>
    <header className="join-header">
      <Brand />
      <a className="join-home" href="/"><Icon name="arrowLeft" /><span>Beranda</span></a>
    </header>
    <main className="join-main" id="main-content">
      <section className="join-content" aria-labelledby="join-title">
        <div className="join-intro">
          <p className="join-kicker"><span />SATU PIN, MULAI KESERUAN</p>
          <h1 id="join-title">Siap main{' '}<span>bareng?</span><Icon name="spark" /></h1>
          <p className="join-subtitle">{tournament ? 'Tinggal selangkah lagi. Kenalan dulu, yuk!' : 'Masukkan PIN dari guru atau temanmu.'}</p>
        </div>
        <div className="join-card">
          {tournament ? <TournamentEntry pin={tournament.pin} info={tournament.info} session={session} accountError={accountError} onRetryAccount={retryAccount} onEnter={snapshot => onNavigate('/?game=live-tournament&room=' + encodeURIComponent(snapshot.id))} onBack={() => { setTournament(null); setError(''); if (window.history.state?.joinTournamentPin) window.history.back() }} /> : <>
            <div className="join-card-heading"><span><Icon name="game" />GABUNG PERMAINAN</span><span className="join-card-stars" aria-hidden="true"><Icon name="star" /><Icon name="star" /><Icon name="star" /></span></div>
            <RoomPinForm pin={lastPin} busy={busy} disabled={session === undefined || session !== null && session.status !== 'active'} loginRequired={session === null} onPinChange={pin => { setLastPin(pin); setError('') }} onJoin={pin => { void join(pin) }} onScan={() => setScanOpen(true)} />
            {error && <p className="join-error" role="alert">{error}</p>}
            {accountError ? <p className="join-account-note" role="alert">{accountError} <button type="button" onClick={retryAccount}>Coba lagi</button></p>
              : session === undefined ? <p className="join-account-note" role="status">Memeriksa akun… PIN Tournament tetap bisa diperiksa.</p>
                : session !== null && session.status !== 'active' ? <p className="join-account-note" role="alert">Akunmu belum aktif untuk Battle dan Live Arena. Hubungi pengelola.</p> : null}
            <div className="join-modes" aria-label="Mode dengan PIN">
              <span className="join-mode-tournament"><Icon name="trophy" />Tournament<small>T</small></span>
              <span className="join-mode-battle"><Icon name="bolt" />Battle private<small>B</small></span>
              <span className="join-mode-live"><Icon name="users" />Live Arena<small>L</small></span>
            </div>
          </>}
        </div>
        {catalog?.games.battle.available && <p className="join-battle-link"><Icon name="bolt" />Mau cari lawan? <a href="/?game=battle">Buka Battle<Icon name="arrowUpRight" /></a></p>}
      </section>
    </main>
    {scanOpen && <RoomQrScanner onClose={() => setScanOpen(false)} onRead={useScan} />}
    <footer className="join-footer"><span>Belajar seru. Main bersama.</span><a href="/?view=studio"><Icon name="studio" />Guru? Buka Studio<Icon name="arrowUpRight" /></a></footer>
  </div>
}
