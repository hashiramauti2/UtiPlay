import { useEffect, useState } from 'react'
import { getGame } from '../games/registry'
import { AppHeader } from '../ui/AppHeader'
import { Brand } from '../ui/Brand'
import { Icon, type IconName } from '../ui/Icon'
import { StudioLink } from '../auth/StudioLink'
import { StudentAssessmentsLink } from '../auth/StudentAssessmentsLink'
import { useRaceResume } from './use-race-resume'
import { useUtiverseSignIn } from '../auth/useUtiverseSignIn'
import { HeroAtmosphere } from './HeroAtmosphere'
import './landing.css'
import { InstallApp } from '../pwa/InstallApp'
import { GameVisibilityControl } from '../studio/GameVisibilityAdmin'
import { gameAccessLabel, useGameVisibility, type ManagedGame } from '../games/game-visibility'
import '../games/game-visibility.css'

type Cover = 'word-pull' | 'pick-a-side' | 'word-builder' | 'word-search' | 'arcade' | 'battle' | 'live-arena' | 'live-tournament' | 'language-lab'
const modes: { id: ManagedGame; title: string; description: string; detail: string; icon: IconName; cover: Cover; href?: string; action?: string }[] = [
  { id: 'language-lab', title: 'SpeakQuest', description: 'Dengar, ucapkan, lalu bangun percaya diri berbahasa Inggris.', detail: 'Speaking · Listening · Level bertahap', icon: 'mic', cover: 'language-lab', href: getGame('language-lab')!.launchPath, action: 'Jelajahi SpeakQuest' },
  { id: 'arcade', title: 'Arcade', description: 'Main sendiri, campur jenis game, dan kejar rekor.', detail: 'Cari Kata · Susun Kata · Memory · Kuis', icon: 'game', cover: 'arcade', href: getGame('arcade')!.launchPath, action: 'Mainkan Arcade' },
  { id: 'classroom-action', title: 'Classroom Action', description: 'Hidupkan kelas lewat kerja sama tim dan gerak.', detail: 'Duel Rasi · Pick A Side · Mystery Board', icon: 'users', cover: 'pick-a-side', href: '?game=classroom-action', action: 'Jelajahi Classroom Action' },
  { id: 'battle', title: 'Battle', description: 'Duel 1 lawan 1 adu cepat dan kecerdasan. Tantang teman via PIN atau temukan lawan publik.', detail: '1 vs 1 · 2 Pemain · Head-to-Head', icon: 'bolt', cover: 'battle', href: '?game=battle', action: 'Jelajahi Battle' },
  { id: 'live-arena', title: 'Live Arena', description: 'Main seru bareng satu kelas atau kelompok: Balapan Arcade Race, Battle Royale 3 nyawa, Boss Raid, atau Kuis.', detail: 'Arcade Race hingga 100 pemain', icon: 'monitor', cover: 'live-arena', href: getGame('live-arena')!.launchPath, action: 'Jelajahi Live Arena' },
  { id: 'live-tournament', title: 'Live Tournament', description: 'Lomba individu satu kelas atau antarkelas: semua siswa menjawab dari HP, skor dan peringkat tampil di proyektor.', detail: 'Bank soal · Proyektor · Peringkat individu', icon: 'trophy', cover: 'live-tournament', href: '/?game=live-tournament', action: 'Jelajahi Live Tournament' },
]

function ModeCard({ mode }: { mode: typeof modes[number] }) {
  const { catalog } = useGameVisibility()
  const access = catalog?.games[mode.id]
  const href = access?.available ? mode.href : undefined
  const content = <>
    <div className={`arcade-card-art arcade-cover-${mode.cover}`}>
      {href && <span className="arcade-category arcade-category-purple"><Icon name={mode.icon} />{gameAccessLabel(access)}</span>}
      {!href && <span className="arcade-coming-soon"><Icon name={access ? 'lock' : 'clock'} />{gameAccessLabel(access)}</span>}
    </div>
    <div className="arcade-card-body"><div><h3>{mode.title}</h3><p>{mode.description}</p><p className="arcade-mode-detail">{mode.detail}</p></div>
      {href && <span className="arcade-card-action" aria-hidden="true"><span className="arcade-card-action-label">Jelajahi</span><Icon name="chevronRight" /></span>}
    </div>
  </>
  return <article className={`arcade-game-card arcade-mode-card${href ? '' : ' arcade-game-planned'}`} data-mode={mode.id}>
    {href ? <a href={href} aria-label={mode.action}>{content}</a> : <div className="arcade-planned-content">{content}</div>}
    <GameVisibilityControl game={mode.id} onCard />
  </article>
}

export function LandingPage({ unknownGame }: { unknownGame: string | null }) {
  useUtiverseSignIn()
  const { catalog, failed, refresh } = useGameVisibility()
  const race = useRaceResume(catalog?.games['live-arena'].available === true)
  const [headerScrolled, setHeaderScrolled] = useState(false)

  useEffect(() => {
    const update = () => setHeaderScrolled(window.scrollY > 16)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return <div className={`arcade-shell landing-page arcade-scrollbar${headerScrolled ? ' arcade-is-scrolled' : ''}`}>
    <a className="arcade-skip-link" href="#main-content">Lewati ke konten utama</a>
    <AppHeader current="games" />

    <main id="main-content">
      {unknownGame && <div className="arcade-alert" role="alert">Game “{unknownGame}” belum tersedia. Pilih permainan dari koleksi UtiPlay.</div>}

      <section className="arcade-hero" aria-labelledby="app-title">
        <picture className="arcade-hero-picture">
          <source media="(max-width: 600px)" srcSet="/assets/landing/neon-arcade-hero-mobile-v1.webp" width="900" height="1600" />
          <img className="arcade-hero-art" src="/assets/landing/neon-arcade-hero.webp" alt="" width="2048" height="768" fetchPriority="high" />
        </picture>
        <HeroAtmosphere />
        <div className="arcade-hero-inner">
          <div className="arcade-hero-copy">
            <p className="arcade-eyebrow"><span className="arcade-status-dot" />Learning Arcade</p>
            <h1 id="app-title">Belajar seru.<br /><span>Main bersama.</span></h1>
            <p className="arcade-hero-subtitle">Game interaktif untuk kelas yang lebih hidup.</p>
            {race && <a className="landing-race-resume" href={'/?game=live-arena&room=' + encodeURIComponent(race.id)}>
              <Icon name={race.status === 'finished' ? 'trophy' : 'rocket'} />
              <span><strong>{race.status === 'finished' ? 'Lihat hasil Arcade Race' : 'Lanjutkan Arcade Race'}</strong><small>{race.title}</small></span>
              <Icon name="arrowRight" />
            </a>}
            <div className="arcade-hero-actions">
              <a className="arcade-button arcade-button-primary" href="#games">Jelajahi game <Icon name="chevronRight" /></a>
              <StudioLink className="arcade-button arcade-button-secondary"><Icon name="studio" />Buka Studio</StudioLink>
              <StudentAssessmentsLink className="arcade-button arcade-button-secondary arcade-button-assess"><Icon name="shield" />Asesmen Saya</StudentAssessmentsLink>
              <a className="arcade-button arcade-button-secondary" href="/join"><Icon name="users" />Gabung dengan PIN</a>
            </div>
            <ul className="arcade-features" aria-label="Keunggulan UtiPlay">
              <li><Icon name="bolt" /><div><strong>Tanpa instalasi</strong><span>Langsung main di browser</span></div></li>
              <li><Icon name="monitor" /><div><strong>Siap untuk proyektor</strong><span>Sempurna untuk kelas</span></div></li>
              <li><Icon name="users" /><div><strong>Main bersama</strong><span>Kolaboratif dan interaktif</span></div></li>
            </ul>
            <InstallApp />
          </div>
        </div>
      </section>

      <section className="arcade-collection" id="games" aria-labelledby="games-title">
        <div className="arcade-collection-heading">
          <div><p className="arcade-eyebrow">Cara bermain</p><h2 id="games-title">Pilih petualanganmu</h2></div>
          <p className="arcade-mode-intro">Main mandiri atau hidupkan suasana kelas. Pilih yang pas untukmu.</p>
        </div>
        {catalog?.superadmin && <p><a className="ui-button" href="/?view=studio&section=game-access"><Icon name="settings" /> Kelola akses semua game</a></p>}
        {!catalog && failed && <p className="arcade-alert" role="alert">Status akses game belum dapat diperiksa. <button type="button" className="ui-button" onClick={refresh}>Coba lagi</button></p>}
        <div className="arcade-game-grid">
          {modes.map(mode => <ModeCard key={mode.id} mode={mode} />)}
        </div>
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
