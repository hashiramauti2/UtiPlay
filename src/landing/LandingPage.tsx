import { useState } from 'react'
import { gameRegistry, type GameDefinition } from '../games/registry'
import { AppHeader } from '../ui/AppHeader'
import { Brand } from '../ui/Brand'
import { Icon, type IconName } from '../ui/Icon'
import { StudioLink } from '../auth/StudioLink'
import { HeroAtmosphere } from './HeroAtmosphere'
import './landing.css'

type Category = 'all' | 'quiz' | 'team' | 'movement'
type Cover = 'word-pull' | 'pick-a-side' | 'word-builder' | 'word-search' | 'arcade'
type GamePreview = {
  id: string
  title: string
  description: string
  categories: Category[]
  badge: string
  badgeColor: 'blue' | 'green' | 'purple'
  cover: Cover
  game?: GameDefinition
}

// Playable cards always use the registry's title, description, and launch route.
// Planned concepts stay out of the registry until they have a real game runtime.
const previews: GamePreview[] = [
  ...[...gameRegistry].sort((a, b) => Number(b.slug === 'arcade') - Number(a.slug === 'arcade')).map((game): GamePreview => ({
    id: game.slug,
    title: game.displayName,
    description: game.description,
    categories: game.capabilities.includes('solo') ? ['quiz'] : game.capabilities.includes('camera') ? ['quiz', 'movement'] : ['quiz', 'team'],
    badge: game.capabilities.includes('solo') ? 'Mandiri' : game.capabilities.includes('camera') ? 'Gerak' : 'Tim',
    badgeColor: game.capabilities.includes('solo') ? 'purple' : game.capabilities.includes('camera') ? 'green' : 'blue',
    cover: game.presentation.theme === 'arcade' ? 'arcade' : game.presentation.theme === 'word-search' ? 'word-search' : game.presentation.theme === 'duel-rasi' ? 'word-pull' : 'pick-a-side',
    game,
  })),
  {
    id: 'susun-kata', title: 'Susun Kata',
    description: 'Rangkai huruf, temukan kata, dan taklukkan tantangan kosakata.',
    categories: ['quiz'], badge: 'Kuis', badgeColor: 'purple', cover: 'word-builder',
  },
]

const filters: { value: Category; label: string; icon: IconName }[] = [
  { value: 'all', label: 'Semua', icon: 'grid' },
  { value: 'quiz', label: 'Kuis', icon: 'help' },
  { value: 'team', label: 'Tim', icon: 'users' },
  { value: 'movement', label: 'Gerak', icon: 'run' },
]

function GameCard({ preview }: { preview: GamePreview }) {
  const content = <>
    <div className={`arcade-card-art arcade-cover-${preview.cover}`}>
      <span className={`arcade-category arcade-category-${preview.badgeColor}`}>{preview.badge}</span>
      {!preview.game && <span className="arcade-coming-soon"><Icon name="clock" />Coming soon</span>}
    </div>
    <div className="arcade-card-body">
      <div><h3>{preview.title}</h3><p>{preview.description}</p></div>
      <span className={`arcade-card-action${preview.game ? '' : ' arcade-card-action-soon'}`} aria-hidden="true">
        <Icon name={preview.game ? 'play' : 'clock'} />
      </span>
    </div>
  </>

  return <article className={`arcade-game-card${preview.game ? '' : ' arcade-game-planned'}`}>
    {preview.game
      ? <a href={preview.game.launchPath} aria-label={`Mainkan ${preview.title}`}>{content}</a>
      : <div className="arcade-planned-content">{content}<span className="arcade-sr-only">Belum tersedia untuk dimainkan.</span></div>}
  </article>
}

export function LandingPage({ unknownGame }: { unknownGame: string | null }) {
  const [category, setCategory] = useState<Category>('all')
  const [headerScrolled, setHeaderScrolled] = useState(false)
  const visibleGames = previews.filter((preview) => category === 'all' || preview.categories.includes(category))

  return <div className={`arcade-shell arcade-scrollbar${headerScrolled ? ' arcade-is-scrolled' : ''}`} onScroll={(event) => setHeaderScrolled(event.currentTarget.scrollTop > 16)}>
    <a className="arcade-skip-link" href="#main-content">Lewati ke konten utama</a>
    <AppHeader current="games" />

    <main id="main-content">
      {unknownGame && <div className="arcade-alert" role="alert">Game “{unknownGame}” belum tersedia. Pilih permainan dari koleksi UtiPlay.</div>}

      <section className="arcade-hero" aria-labelledby="app-title">
        <img className="arcade-hero-art" src="/assets/landing/neon-arcade-hero.webp" alt="" width="2048" height="768" fetchPriority="high" />
        <HeroAtmosphere />
        <div className="arcade-hero-inner">
          <div className="arcade-hero-copy">
            <p className="arcade-eyebrow"><span className="arcade-status-dot" />Learning Arcade</p>
            <h1 id="app-title">Belajar seru.<br /><span>Main bersama.</span></h1>
            <p className="arcade-hero-subtitle">Game interaktif untuk kelas yang lebih hidup.</p>
            <div className="arcade-hero-actions">
              <a className="arcade-button arcade-button-primary" href="#games">Jelajahi game <Icon name="chevronRight" /></a>
              <StudioLink className="arcade-button arcade-button-secondary"><Icon name="studio" />Buka Studio</StudioLink>
            </div>
            <ul className="arcade-features" aria-label="Keunggulan UtiPlay">
              <li><Icon name="bolt" /><div><strong>Tanpa instalasi</strong><span>Langsung main di browser</span></div></li>
              <li><Icon name="monitor" /><div><strong>Siap untuk proyektor</strong><span>Sempurna untuk kelas</span></div></li>
              <li><Icon name="users" /><div><strong>Main bersama</strong><span>Kolaboratif dan interaktif</span></div></li>
            </ul>
          </div>
        </div>
      </section>

      <section className="arcade-collection" id="games" aria-labelledby="games-title">
        <div className="arcade-collection-heading">
          <div><p className="arcade-eyebrow">Koleksi game</p><h2 id="games-title">Pilih petualanganmu</h2></div>
          <div className="arcade-filters" role="group" aria-label="Filter kategori game">
            {filters.map((filter) => <button key={filter.value} type="button" aria-pressed={category === filter.value} onClick={() => setCategory(filter.value)}><Icon name={filter.icon} />{filter.label}</button>)}
          </div>
        </div>
        <div className="arcade-game-grid">
          {visibleGames.map((preview) => <GameCard key={preview.id} preview={preview} />)}
        </div>
        <p className="arcade-collection-note" role="status" aria-live="polite">{category === 'all'
          ? 'Petualangan baru terus disiapkan. Nantikan game berikutnya!'
          : `${visibleGames.filter((preview) => preview.game).length} game tersedia${visibleGames.some((preview) => !preview.game) ? ' · Game lainnya coming soon' : ''}`}</p>
      </section>

      <section className="arcade-how" id="how-it-works" aria-labelledby="how-title">
        <div className="arcade-section-heading"><p className="arcade-eyebrow">Cara kerja</p><h2 id="how-title">Kelas siap. Keseruan dimulai.</h2><p>Tiga langkah kecil untuk pengalaman belajar yang berbeda.</p></div>
        <ol className="arcade-steps">
          <li><span className="arcade-step-icon"><Icon name="game" /><b>01</b></span><h3>Pilih permainan</h3><p>Adu kosakata bersama tim atau jawab kuis dengan bergerak. Pilih yang pas untuk kelasmu.</p></li>
          <li><span className="arcade-step-icon"><Icon name="studio" /><b>02</b></span><h3>Siapkan materinya</h3><p>Masuk, pilih paket soal yang tersedia, atau buat paket sendiri di Studio sesuai materi kelas.</p></li>
          <li><span className="arcade-step-icon"><Icon name="users" /><b>03</b></span><h3>Ajak kelas bermain</h3><p>Buka di layar kelas, ikuti petunjuk permainan, dan mulai petualangan bersama.</p></li>
        </ol>
      </section>

      <section className="arcade-studio" aria-labelledby="studio-title">
        <div className="arcade-studio-copy"><p className="arcade-eyebrow"><Icon name="spark" />UtiPlay Studio</p><h2 id="studio-title">Materimu.<br /><span>Petualangan mereka.</span></h2><p>Ubah materi kelas menjadi paket soal untuk permainan favoritmu. Siapkan sekali, mainkan bersama lagi dan lagi.</p><StudioLink className="arcade-button arcade-button-primary"><Icon name="studio" />Buka Studio <Icon name="chevronRight" /></StudioLink></div>
        <div className="arcade-studio-art" aria-hidden="true"><img src="/assets/landing/neon-arcade-hero.webp" alt="" width="2048" height="768" loading="lazy" /><span className="arcade-studio-sticker"><Icon name="spark" />Dari ide, jadi keseruan.</span></div>
      </section>
    </main>

    <footer className="arcade-footer">
      <div className="arcade-footer-main"><div><Brand /><p>Belajar seru. Main bersama.<br />Untuk kelas yang lebih hidup.</p></div><nav aria-label="Navigasi footer"><a href="#games">Koleksi game</a><StudioLink>UtiPlay Studio</StudioLink><a href="#how-it-works">Cara kerja</a></nav><a className="arcade-back-top" href="#main-content">Kembali ke atas <Icon name="arrowUpRight" /></a></div>
      <div className="arcade-footer-bottom"><span>© {new Date().getFullYear()} UtiPlay. Learning Arcade.</span><span><i aria-hidden="true" />Ruang untuk belajar dan bermain.</span></div>
    </footer>
  </div>
}
