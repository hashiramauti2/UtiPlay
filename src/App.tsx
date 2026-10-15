import { lazy, Suspense } from 'react'
import { gameRegistry, getGame, type GameDefinition } from './games/registry'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { UtiClassSessionStatus } from './auth/UtiClassSessionStatus'
import { AuthCallback } from './auth/AuthCallback'
import { UtiClassLaunch } from './auth/UtiClassLaunch'
import './styles/app.css'

const PickASideHost = lazy(() => import('./games/pick-a-side/PickASideHost').then((module) => ({ default: module.PickASideHost })))
const StudioPage = lazy(() => import('./studio/StudioPage').then((module) => ({ default: module.StudioPage })))
const LoginPage = lazy(() => import('./auth/LoginPage').then((module) => ({ default: module.LoginPage })))

function ArrowUpRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  )
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 1.45 4.55L18 9l-4.55 1.45L12 15l-1.45-4.55L6 9l4.55-1.45L12 3Z" />
      <path d="m18.5 15 .75 2.25L21.5 18l-2.25.75L18.5 21l-.75-2.25L15.5 18l2.25-.75L18.5 15Z" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 5.5 5.5v5.25c0 4.2 2.7 8.1 6.5 9.25 3.8-1.15 6.5-5.05 6.5-9.25V5.5L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

function ScreenIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  )
}

function LayersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </svg>
  )
}

function HeroShowcase() {
  return (
    <div className="hero-showcase" aria-label="Pratinjau pengalaman bermain UtiPlay">
      <div className="showcase-glow" aria-hidden="true" />
      <div className="showcase-window">
        <div className="showcase-window-bar">
          <span className="showcase-brand"><i aria-hidden="true" /> UtiPlay Live</span>
          <span className="showcase-round">Ronde 04 / 10</span>
        </div>
        <div className="showcase-question">
          <span>PERTANYAAN</span>
          <strong>Which greeting belongs in the morning?</strong>
          <b>08</b>
        </div>
        <div className="showcase-stage">
          <div className="showcase-side showcase-side-a">
            <span>A</span>
            <strong>Good morning</strong>
          </div>
          <div className="showcase-center"><i /> TENGAH <i /></div>
          <div className="showcase-side showcase-side-b">
            <span>B</span>
            <strong>Good night</strong>
          </div>
        </div>
        <div className="showcase-footer">
          <span><i aria-hidden="true" /> Kamera tetap lokal</span>
          <strong>Berjalan ke pilihanmu</strong>
        </div>
      </div>
      <div className="showcase-float showcase-float-top">
        <SparkIcon />
        <span><small>GAME MODE</small><strong>Whole class</strong></span>
      </div>
      <div className="showcase-float showcase-float-bottom">
        <span className="showcase-score">+20</span>
        <span><small>DUEL RASI</small><strong>Team Aurora</strong></span>
      </div>
    </div>
  )
}

function GameVisual({ game }: { game: GameDefinition }) {
  if (game.presentation.theme === 'duel-rasi') {
    return (
      <div className="game-visual game-visual-duel" aria-hidden="true">
        <div className="duel-orbit duel-orbit-one" />
        <div className="duel-orbit duel-orbit-two" />
        <img className="duel-mascot duel-mascot-aurora" src="/assets/mascots/aurora-cosmic-guardian-v1.png" alt="" loading="lazy" />
        <div className="duel-star"><span>WORD</span><strong>STAR</strong></div>
        <img className="duel-mascot duel-mascot-solar" src="/assets/mascots/solar-cosmic-guardian-v1.png" alt="" loading="lazy" />
        <span className="game-visual-caption">Jawab tepat. Tarik bintang. Menang bersama.</span>
      </div>
    )
  }

  return (
    <div className="game-visual game-visual-side" aria-hidden="true">
      <div className="side-question">Choose the correct answer</div>
      <div className="side-timer">08</div>
      <div className="side-lane side-lane-a"><strong>A</strong><span>Past tense</span></div>
      <div className="side-divider"><span>START</span></div>
      <div className="side-lane side-lane-b"><strong>B</strong><span>Present tense</span></div>
      <span className="game-visual-caption">Bergerak. Memilih. Bertahan.</span>
    </div>
  )
}

function GameCard({ game }: { game: GameDefinition }) {
  return (
    <article className={`library-card theme-${game.presentation.theme}`}>
      <GameVisual game={game} />
      <div className="library-card-body">
        <div className="library-card-heading">
          <div>
            <span className="library-category">{game.presentation.category}</span>
            <h3>{game.displayName}</h3>
          </div>
          <span className="library-badge">{game.presentation.badge}</span>
        </div>
        <p>{game.description}</p>
        <dl className="library-facts">
          <div><dt>Durasi</dt><dd>{game.presentation.duration}</dd></div>
          <div><dt>Pemain</dt><dd>{game.presentation.players}</dd></div>
          <div><dt>Perangkat</dt><dd>{game.presentation.device}</dd></div>
        </dl>
        <a className="library-launch" href={game.launchPath}>
          Mulai sebagai guru <ArrowUpRightIcon />
        </a>
      </div>
    </article>
  )
}

function LandingPage({ unknownGame }: { unknownGame: string | null }) {
  return (
    <main className="platform-shell">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>

      <div className="platform-first-fold">
        <header className="platform-header">
          <div className="platform-header-inner">
            <a className="platform-brand" href="/" aria-label="UtiPlay beranda">
              <span className="platform-mark" aria-hidden="true"><span>U</span></span>
              <span><strong>UtiPlay</strong><small>Learning Arcade</small></span>
            </a>
            <nav className="platform-nav" aria-label="Navigasi utama">
              <a href="#games">Game</a>
              <a href="#how-it-works">Cara kerja</a>
              <a href="#for-teachers">Untuk guru</a>
              <a href="/?view=studio">Studio</a>
            </nav>
            <div className="platform-header-auth">
              <UtiClassSessionStatus compact />
            </div>
          </div>
        </header>

        {unknownGame && (
          <div className="platform-alert" role="alert">
            Game “{unknownGame}” belum tersedia. Pilih permainan dari koleksi UtiPlay.
          </div>
        )}

        <section className="platform-hero" id="main-content" aria-labelledby="app-title">
          <div className="platform-hero-copy">
            <div className="platform-kicker"><span aria-hidden="true" /> Platform game pembelajaran UtiClass</div>
            <h1 id="app-title">Bawa energi <em>bermain</em> ke dalam kelas.</h1>
            <p>Game pembelajaran interaktif untuk proyektor, ponsel, dan aktivitas fisik—dirancang agar guru dapat memulai dalam beberapa langkah.</p>
            <div className="hero-actions">
              <a className="platform-button platform-button-primary" href="#games">
                Jelajahi game <ChevronRightIcon />
              </a>
              <a className="platform-button platform-button-secondary" href="#how-it-works">Lihat cara kerja</a>
            </div>
            <div className="hero-proof" aria-label="Keunggulan UtiPlay">
              <span><ShieldIcon /> Satu akun UtiClass</span>
              <span><ScreenIcon /> Siap untuk proyektor</span>
              <span><LayersIcon /> Terus bertambah</span>
            </div>
          </div>
          <HeroShowcase />
        </section>
      </div>

      <div className="platform-body-content">

        <section className="platform-trust" aria-label="Prinsip UtiPlay">
          <p>Dirancang untuk kelas nyata</p>
          <div>
            <span>Tanpa instalasi</span>
            <i aria-hidden="true" />
            <span>Identitas terpusat</span>
            <i aria-hidden="true" />
            <span>Privasi sejak awal</span>
            <i aria-hidden="true" />
            <span>Belajar bersama</span>
          </div>
        </section>

        <section className="platform-section game-library" id="games" aria-labelledby="games-title">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Game library</span>
              <h2 id="games-title">Setiap game, cara belajar yang berbeda.</h2>
            </div>
            <p>Pilih pengalaman yang sesuai dengan tujuan kelas. Game baru akan hadir dalam koleksi yang sama.</p>
          </div>

          <div className="library-grid">
            {gameRegistry.map((game) => <GameCard game={game} key={game.slug} />)}
          </div>

          <div className="library-future">
            <div className="future-icon" aria-hidden="true"><SparkIcon /></div>
            <div>
              <span className="section-kicker">Next in UtiPlay</span>
              <h3>Koleksi yang tumbuh bersama cara mengajarmu.</h3>
              <p>Format kuis, bahasa, kolaborasi, dan aktivitas kelas berikutnya dapat ditambahkan tanpa mengubah pengalaman utama UtiPlay.</p>
            </div>
            <span className="future-status">Game baru segera hadir</span>
          </div>
        </section>

        <section className="platform-section how-section" id="how-it-works" aria-labelledby="how-title">
          <div className="section-heading section-heading-compact">
            <div>
              <span className="section-kicker">Cara kerja</span>
              <h2 id="how-title">Dari materi ke permainan dalam tiga langkah.</h2>
            </div>
          </div>
          <ol className="steps-grid">
            <li><span>01</span><div><h3>Pilih pengalaman</h3><p>Temukan game berdasarkan cara bermain, durasi, dan perangkat kelas.</p></div></li>
            <li><span>02</span><div><h3>Siapkan sesi</h3><p>Masuk dengan UtiClass, pilih bank soal, lalu atur permainan.</p></div></li>
            <li><span>03</span><div><h3>Mainkan bersama</h3><p>Tampilkan di proyektor, libatkan kelas, dan simpan laporan resmi.</p></div></li>
          </ol>
        </section>

        <section className="platform-section teacher-section" id="for-teachers" aria-labelledby="teacher-title">
          <div className="teacher-copy">
            <span className="section-kicker">Built for teachers</span>
            <h2 id="teacher-title">Satu identitas. Banyak pengalaman kelas.</h2>
            <p>UtiPlay memakai akun UtiClass yang sama untuk menyiapkan permainan, mengakses bank soal, dan menyimpan ringkasan sesi—tanpa membuat akun kedua.</p>
            <a className="text-link" href="/?view=studio">Buat paket di Studio <ArrowUpRightIcon /></a>
          </div>
          <div className="ecosystem-panel" aria-label="Alur ekosistem UtiPlay dan UtiClass">
            <div className="ecosystem-node ecosystem-node-class"><span>UC</span><div><small>IDENTITAS & KONTEN</small><strong>UtiClass</strong></div></div>
            <i aria-hidden="true" />
            <div className="ecosystem-node ecosystem-node-play"><span>UP</span><div><small>GAME EXPERIENCE</small><strong>UtiPlay</strong></div></div>
            <div className="ecosystem-output"><small>HASIL</small><strong>Sesi dan laporan tetap terhubung</strong></div>
          </div>
        </section>

        <section className="platform-cta" aria-labelledby="cta-title">
          <div>
            <span className="section-kicker">Ready when your class is</span>
            <h2 id="cta-title">Pilih game. Siapkan kelas. Mulai bermain.</h2>
          </div>
          <a className="platform-button platform-button-light" href="#games">Buka game library <ChevronRightIcon /></a>
        </section>
      </div>

      <footer className="platform-footer">
        <a className="platform-brand platform-brand-footer" href="/" aria-label="UtiPlay beranda">
          <span className="platform-mark" aria-hidden="true"><span>U</span></span>
          <span><strong>UtiPlay</strong><small>Learning Arcade</small></span>
        </a>
        <p>Bagian dari ekosistem pembelajaran UtiClass.</p>
        <span>© {new Date().getFullYear()} UtiPlay</span>
      </footer>
    </main>
  )
}

function App() {
  const params = new URLSearchParams(window.location.search)
  const view = params.get('view')
  const rawTeam = params.get('team')
  const explicitTeam = rawTeam === 'solar' || rawTeam === 'aurora' ? rawTeam : undefined
  const online = params.get('online') === '1'
  const matchId = params.get('match') || undefined
  const gameSlug = params.get('game')
  const isWordPull = !gameSlug || gameSlug === 'duel-rasi-word-pull'

  if (params.has('handoff')) return <UtiClassLaunch />

  if (window.location.pathname === '/auth/callback') {
    return <Suspense fallback={<main className="platform-loading"><span aria-hidden="true" /><p role="status">Menyelesaikan masuk…</p></main>}><AuthCallback /></Suspense>
  }

  if (view === 'studio') {
    return <Suspense fallback={<main className="platform-loading"><span aria-hidden="true" /><p role="status">Membuka UtiPlay Studio…</p></main>}><StudioPage /></Suspense>
  }

  if (view === 'login') {
    return <Suspense fallback={<main className="platform-loading"><p role="status">Membuka halaman masuk…</p></main>}><LoginPage /></Suspense>
  }

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return <Suspense fallback={<main className="platform-loading"><span aria-hidden="true" /><p role="status">Menyiapkan Pick A Side…</p></main>}><PickASideHost /></Suspense>
  }

  if (isWordPull && online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (isWordPull && online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (isWordPull && view === 'host') return <WordPullHost />
  if (isWordPull && view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const unknownGame = gameSlug && !getGame(gameSlug) ? gameSlug : null

  return <LandingPage unknownGame={unknownGame} />
}

export default App
