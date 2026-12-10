import { useEffect } from 'react'
import { gameAccessLabel, useGameVisibility, type ManagedGame } from '../game-visibility'
import { gameRegistry, type GameDefinition } from '../registry'
import { AppHeader } from '../../ui/AppHeader'
import { Icon } from '../../ui/Icon'
import { StudioLink } from '../../auth/StudioLink'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import '../../landing/landing.css'
import './classroom-action.css'

const games = gameRegistry.filter(game => game.mode === 'classroom-action')

type CardPresentation = {
  cover: string
  badgeClass: string
  badgeIcon: 'run' | 'users' | 'bolt'
  badgeLabel: string
  cardClass: string
  studioGame: string
}

const CARD_STYLE: Record<string, CardPresentation> = {
  'pick-a-side-camera-quiz': {
    cover: 'pick-a-side',
    badgeClass: 'arcade-category-green',
    badgeIcon: 'run',
    badgeLabel: 'Gerak bersama',
    cardClass: 'ca-game-movement',
    studioGame: 'pick-a-side',
  },
  'mystery-board': {
    cover: 'mystery-board',
    badgeClass: 'arcade-category-purple',
    badgeIcon: 'bolt',
    badgeLabel: 'Rebut poin',
    cardClass: 'ca-game-mystery',
    studioGame: 'mystery-board',
  },
  'duel-rasi-word-pull': {
    cover: 'word-pull',
    badgeClass: 'arcade-category-blue',
    badgeIcon: 'users',
    badgeLabel: 'Duel tim',
    cardClass: 'ca-game-team',
    studioGame: 'word-pull',
  },
}

function ClassroomGameCard({ game }: { game: GameDefinition }) {
  const { catalog } = useGameVisibility()
  const access = catalog?.games[game.slug as ManagedGame]
  const style = CARD_STYLE[game.slug] ?? CARD_STYLE['duel-rasi-word-pull']
  return <article className={`ca-game-card ${style.cardClass}`} aria-labelledby={`ca-${game.slug}`}>
    <div className={`arcade-card-art arcade-cover-${style.cover}`} aria-hidden="true">
      <span className={`arcade-category ${style.badgeClass}`}><Icon name={style.badgeIcon} />{style.badgeLabel}</span>
    </div>
    <div className="ca-game-body">
      <div className="ca-game-meta"><span><Icon name="users" />{game.presentation.players}</span><span><Icon name="clock" />{game.presentation.duration}</span></div>
      <h3 id={`ca-${game.slug}`}>{game.displayName}</h3>
      <p className="ca-game-description">{game.description}</p>
      <p className="ca-game-device"><Icon name="monitor" /><span><span className="arcade-sr-only">Perangkat: </span>{game.presentation.device}</span></p>
      <div className="ca-game-actions">
        {access?.available ? <><a className="ca-play" href={game.launchPath} aria-label={`Mainkan ${game.displayName}`}><Icon name="play" />Mainkan</a>
        <StudioLink className="ca-studio" href={`/?view=studio&game=${style.studioGame}`}><Icon name="studio" />Buka Studio</StudioLink></> : <span><Icon name="lock" /> {gameAccessLabel(access)}</span>}
      </div>
    </div>
  </article>
}

export function ClassroomActionLobby() {
  useEffect(() => {
    // Keep existing landing bookmarks useful after moving the collection here.
    const url = new URL(window.location.href)
    if (!url.searchParams.has('game') && url.hash === '#classroom-action') {
      url.searchParams.set('game', 'classroom-action')
      url.hash = ''
      window.history.replaceState(window.history.state, '', url.pathname + url.search)
    }
  }, [])

  return <div className="lobby-shell arcade-scrollbar ca-shell">
    <a className="arcade-skip-link" href="#classroom-games">Lewati ke pilihan permainan</a>
    <AppHeader current="games" backToGames />
    <main>
      <section className="ca-hero" aria-labelledby="classroom-title">
        <div className="ca-hero-art arcade-card-art arcade-cover-pick-a-side" aria-hidden="true" />
        <HeroAtmosphere />
        <div className="ca-width ca-hero-content">
          <p className="ca-eyebrow"><Icon name="users" />Classroom Action</p>
          <h1 id="classroom-title">Kompak Bergerak.<br /><span>Seru Sekelas.</span></h1>
          <p className="ca-hero-description">Kerja sama tim atau gerak bersama. Guru memandu, seluruh kelas ikut beraksi.</p>
          <div className="ca-hero-tags"><span><Icon name="monitor" />Layar kelas</span><span><Icon name="users" />Main bersama</span><span><Icon name="spark" />Belajar aktif</span></div>
        </div>
      </section>
      <div className="ca-width ca-content">
        <section id="classroom-games" aria-labelledby="classroom-games-title" tabIndex={-1}>
          <div className="ca-heading"><h2 id="classroom-games-title">Pilih permainan kelasmu</h2><p>Ajak tim beradu jawaban atau gerakkan seluruh kelas. Pilih yang pas untuk kegiatanmu.</p></div>
          <div className="ca-game-grid">{games.map(game => <ClassroomGameCard key={game.slug} game={game} />)}</div>
        </section>
        <p className="ca-guidance"><Icon name="help" /><span>Setelah memilih permainan, siapkan paket soal dan ikuti panduan sebelum mulai.</span></p>
      </div>
    </main>
  </div>
}
