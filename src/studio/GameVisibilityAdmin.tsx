import { useState } from 'react'
import { GAME_NAMES, GAME_STATUS_LABEL, type GameStatus, type ManagedGame, useGameVisibility } from '../games/game-visibility'
import { Icon } from '../ui/Icon'

export function GameVisibilityControl({ game, onCard = false }: { game: ManagedGame; onCard?: boolean }) {
  const { catalog, saving, update } = useGameVisibility()
  const [draft, setDraft] = useState<GameStatus>()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const access = catalog?.games[game]
  if (!catalog?.superadmin || !access) return null
  const value = draft ?? access.status

  return <form className={onCard ? 'game-visibility-control game-visibility-on-card' : 'game-visibility-control'} onSubmit={async event => {
    event.preventDefault()
    if (saving || value === access.status) return
    setError('')
    setSaved(false)
    try {
      await update(game, value)
      setDraft(undefined)
      setSaved(true)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Status game belum tersimpan.')
    }
  }}>
    <label><span>{onCard ? 'Akses game' : GAME_NAMES[game]}</span><select
      aria-label={`Akses ${GAME_NAMES[game]}`} value={value} disabled={saving}
      onChange={event => { setDraft(event.target.value as GameStatus); setSaved(false); setError('') }}
    >
      {Object.entries(GAME_STATUS_LABEL).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
    </select></label>
    <button type="submit" className="ui-button" disabled={saving || value === access.status}>Simpan</button>
    {error && <p role="alert">{error}</p>}
    {saved && <p role="status">Tersimpan.</p>}
    {!onCard && game !== 'live-tournament' && access.effective_status !== access.status && <p>Akses mengikuti batas mode induk.</p>}
  </form>
}

export function GameVisibilityAdmin() {
  const { catalog, failed, refresh } = useGameVisibility()
  if (!catalog && !failed) return <p role="status">Memeriksa akses admin…</p>
  if (!catalog) return <section className="studio-panel"><p role="alert">Status akses belum dapat diperiksa.</p><button type="button" className="ui-button" onClick={refresh}>Coba lagi</button></section>
  if (!catalog.superadmin) return <section className="studio-panel"><p><Icon name="lock" /> Hanya superadmin UtiPlay yang dapat mengelola akses game.</p></section>

  return <section className="studio-panel">
    <p>Publik membuka game sesuai izin akun. Pratinjau admin membuka game untuk superadmin. Ditutup menghentikan akses untuk semua akun.</p>
    {!catalog.tournament_enabled && <p>Live Tournament masih dinonaktifkan oleh konfigurasi server.</p>}
    <div className="game-visibility-list">
      {(Object.keys(GAME_NAMES) as ManagedGame[]).map(game => <GameVisibilityControl key={game} game={game} />)}
    </div>
  </section>
}
