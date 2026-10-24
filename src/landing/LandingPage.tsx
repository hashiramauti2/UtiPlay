import { useState } from 'react'
import { gameRegistry, getGame, type GameDefinition, type GameMode } from '../games/registry'
import { AppHeader } from '../ui/AppHeader'
import { Brand } from '../ui/Brand'
import { Icon, type IconName } from '../ui/Icon'
import { StudioLink } from '../auth/StudioLink'
import { HeroAtmosphere } from './HeroAtmosphere'
import './landing.css'

type Cover = 'word-pull' | 'pick-a-side' | 'word-builder' | 'word-search' | 'arcade'
type GamePreview = {
  id: string
  title: string
  description: string
  badge: string
  badgeColor: 'blue' | 'green' | 'purple'
  cover: Cover
  game: GameDefinition
}

const classroomGames: GamePreview[] = gameRegistry.filter(game => game.mode === 'classroom-action').map((game): GamePreview => ({
    id: game.slug,
    title: game.displayName,
    description: game.description,
    badge: game.capabilities.includes('solo') ? 'Mandiri' : game.capabilities.includes('camera') ? 'Gerak' : 'Tim',
    badgeColor: game.capabilities.includes('solo') ? 'purple' : game.capabilities.includes('camera') ? 'green' : 'blue',
    cover: game.presentation.theme === 'arcade' ? 'arcade' : game.presentation.theme === 'word-search' ? 'word-search' : game.presentation.theme === 'duel-rasi' ? 'word-pull' : 'pick-a-side',
    game,
  }))

const modes: { id: GameMode; title: string; description: string; detail: string; icon: IconName; cover: Cover; href?: string; action?: string }[] = [
  { id: 'arcade', title: 'Arcade', description: 'Main sendiri, campur jenis game, dan kejar rekor.', detail: 'Cari Kata · Susun Kata · Memory · Kuis', icon: 'game', cover: 'arcade', href: getGame('arcade')!.launchPath, action: 'Mainkan Arcade' },
  { id: 'classroom-action', title: 'Classroom Action', description: 'Hidupkan kelas lewat kerja sama tim dan gerak.', detail: 'Duel Rasi · Pick A Side', icon: 'users', cover: 'pick-a-side', href: '#classroom-action', action: 'Jelajahi Classroom Action' },
  { id: 'battle', title: 'Battle', description: 'Tantang teman melalui PIN atau temukan lawan di Battle publik.', detail: 'Private · Publik · Cari lawan', icon: 'bolt', cover: 'word-pull', href: '?game=battle', action: 'Jelajahi Battle' },
  { id: 'live-arena', title: 'Live Arena', description: 'Guru memandu kuis, balapan, bertahan dengan nyawa, atau melawan boss bersama kelas.', detail: 'Quiz · Race · Royale · Boss Raid', icon: 'monitor', cover: 'word-search', href: getGame('live-arena')!.launchPath, action: 'Jelajahi Live Arena' },
]

function ModeCard({ mode }: { mode: typeof modes[number] }) {
  const content = <>
    <div className={`arcade-card-art arcade-cover-${mode.cover}`}>
      {mode.href && <span className="arcade-category arcade-category-purple"><Icon name={mode.icon} />Tersedia</span>}
      {!mode.href && <span className="arcade-coming-soon"><Icon name="clock" />Belum tersedia</span>}
    </div>
    <div className="arcade-card-body"><div><h3>{mode.title}</h3><p>{mode.description}</p><p className="arcade-mode-detail">{mode.detail}</p></div>
      {mode.href && <span className="arcade-card-action" aria-hidden="true"><Icon name="chevronRight" /></span>}
    </div>
  </>
  return <article className={`arcade-game-card arcade-mode-card${mode.href ? '' : ' arcade-game-planned'}`} data-mode={mode.id}>
    {mode.href ? <a href={mode.href} aria-label={mode.action}>{content}</a> : <div className="arcade-planned-content">{content}</div>}
  </article>
}

function GameCard({ preview }: { preview: GamePreview }) {
  const content = <>
    <div className={`arcade-card-art arcade-cover-${preview.cover}`}>
      <span className={`arcade-category arcade-category-${preview.badgeColor}`}>{preview.badge}</span>
    </div>
    <div className="arcade-card-body">
      <div><h3>{preview.title}</h3><p>{preview.description}</p></div>
      <span className="arcade-card-action" aria-hidden="true">
        <Icon name="play" />
      </span>
    </div>
  </>

  return <article className="arcade-game-card">
    <a href={preview.game.launchPath} aria-label={`Mainkan ${preview.title}`}>{content}</a>
  </article>
}

export function LandingPage({ unknownGame }: { unknownGame: string | null }) {
  const [headerScrolled, setHeaderScrolled] = useState(false)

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
              <a className="arcade-button arcade-button-secondary" href="/?view=join"><Icon name="users" />Masuk dengan PIN</a>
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
          <div><p className="arcade-eyebrow">Cara bermain</p><h2 id="games-title">Pilih petualanganmu</h2></div>
          <p className="arcade-mode-intro">Main mandiri atau hidupkan suasana kelas. Pilih yang pas untukmu.</p>
        </div>
        <div className="arcade-game-grid">
          {modes.map(mode => <ModeCard key={mode.id} mode={mode} />)}
        </div>
        <p className="arcade-collection-note">Pilih Arcade, Classroom Action, atau Live Quiz di Live Arena. Battle sedang disiapkan.</p>
      </section>

      <section className="arcade-collection arcade-classroom" id="classroom-action" aria-labelledby="classroom-title">
        <div className="arcade-collection-heading"><div><p className="arcade-eyebrow">Main bersama di kelas</p><h2 id="classroom-title">Classroom Action</h2></div><p className="arcade-mode-intro">Guru memandu di layar kelas. Siswa berkolaborasi atau menjawab dengan bergerak.</p></div>
        <div className="arcade-game-grid arcade-classroom-grid">{classroomGames.map(preview => <GameCard key={preview.id} preview={preview} />)}</div>
      </section>

      <section className="arcade-how" id="how-it-works" aria-labelledby="how-title">
        <div className="arcade-section-heading"><p className="arcade-eyebrow">Cara kerja</p><h2 id="how-title">Kelas siap. Keseruan dimulai.</h2><p>Tiga langkah kecil untuk pengalaman belajar yang berbeda.</p></div>
        <ol className="arcade-steps">
          <li><span className="arcade-step-icon"><Icon name="game" /><b>01</b></span><h3>Pilih cara bermain</h3><p>Main mandiri di Arcade atau ajak kelas bergerak dan bekerja sama lewat Classroom Action.</p></li>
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
