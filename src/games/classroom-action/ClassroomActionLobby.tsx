import { useEffect } from 'react'
import { gameRegistry, type GameDefinition } from '../registry'
import { AppHeader } from '../../ui/AppHeader'
import { Icon } from '../../ui/Icon'
import { StudioLink } from '../../auth/StudioLink'
import { HeroAtmosphere } from '../../landing/HeroAtmosphere'
import '../../landing/landing.css'
import './classroom-action.css'

const games = gameRegistry.filter(game => game.mode === 'classroom-action')

function ClassroomGameCard({ game }: { game: GameDefinition }) {
  const movement = game.capabilities.includes('camera')
  return <article className={`ca-game-card ca-game-${movement ? 'movement' : 'team'}`} aria-labelledby={`ca-${game.slug}`}>
    <div className={`arcade-card-art arcade-cover-${movement ? 'pick-a-side' : 'word-pull'}`} aria-hidden="true">
      <span className={`arcade-category arcade-category-${movement ? 'green' : 'blue'}`}><Icon name={movement ? 'run' : 'users'} />{movement ? 'Gerak bersama' : 'Duel tim'}</span>
    </div>
    <div className="ca-game-body">
      <div className="ca-game-meta"><span><Icon name="users" />{game.presentation.players}</span><span><Icon name="clock" />{game.presentation.duration}</span></div>
      <h3 id={`ca-${game.slug}`}>{game.displayName}</h3>
      <p className="ca-game-description">{game.description}</p>
      <p className="ca-game-how">{movement ? 'Guru menampilkan soal. Siswa bergerak ke sisi A atau B untuk memilih jawaban.' : 'Siapkan dua tim. Jawaban benar menarik bintang ke sisi timmu sampai duel dimenangkan.'}</p>
      <p className="ca-game-device"><Icon name="monitor" /><span><strong>Perangkat</strong>{game.presentation.device}</span></p>
      <div className="ca-game-actions">
        <a className="ca-play" href={game.launchPath} aria-label={`Mainkan ${game.displayName}`}><Icon name="play" />Mainkan<Icon name="arrowRight" /></a>
        <StudioLink className="ca-studio" href={`/?view=studio&game=${movement ? 'pick-a-side' : 'word-pull'}`}><Icon name="studio" />Buka Studio</StudioLink>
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

  return <div className="arcade-shell arcade-scrollbar ca-shell arcade-is-scrolled">
    <a className="arcade-skip-link" href="#classroom-games">Lewati ke pilihan permainan</a>
    <AppHeader current="games" />
    <main>
      <section className="ca-hero" aria-labelledby="classroom-title">
        <div className="ca-hero-art arcade-card-art arcade-cover-pick-a-side" aria-hidden="true" />
        <HeroAtmosphere />
        <div className="ca-width ca-hero-content">
          <a className="ca-back" href="/#games"><Icon name="arrowLeft" />Semua game</a>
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
        <a className="ca-back ca-footer-back" href="/#games"><Icon name="arrowLeft" />Jelajahi game lainnya</a>
      </div>
    </main>
  </div>
}
