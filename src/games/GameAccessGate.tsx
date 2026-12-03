import type { ReactNode } from 'react'
import { PageLoading } from '../landing/PageLoading'
import { AppHeader } from '../ui/AppHeader'
import { Icon } from '../ui/Icon'
import { GAME_NAMES, type ManagedGame, useGameVisibility } from './game-visibility'

export function GameAccessGate({ game, children, inStudio = false }: { game: ManagedGame; children: ReactNode; inStudio?: boolean }) {
  const { catalog, failed, refresh } = useGameVisibility()
  const access = catalog?.games[game]
  if (!access && !failed) return <PageLoading />
  if (access?.available) return children

  const message = !access ? 'Status akses belum dapat diperiksa. Coba lagi.' : access.effective_status === 'admin_only'
    ? 'Game ini masih dalam pengembangan.' : 'Game ini sedang ditutup.'
  const notice = <section className={inStudio ? 'studio-panel' : 'game-access-notice'} aria-label="Status akses game">
    {!inStudio && <h1>{GAME_NAMES[game]}</h1>}
    <p><Icon name="lock" /> {message}</p>
    {!access && <button type="button" className="ui-button" onClick={refresh}>Coba lagi</button>}
    {!inStudio && <a className="ui-button" href="/#games">Kembali ke koleksi game</a>}
  </section>

  if (inStudio) return notice
  return <div className="arcade-shell"><AppHeader current="games" backToGames /><main className="arcade-collection">{notice}</main></div>
}
