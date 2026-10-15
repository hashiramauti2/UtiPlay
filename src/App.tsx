import { lazy, Suspense } from 'react'
import { gameRegistry, getGame, type GameDefinition } from './games/registry'
import { WordPullController } from './games/word-pull/WordPullController'
import { WordPullHost } from './games/word-pull/WordPullHost'
import { WordPullOnlineController } from './games/word-pull/WordPullOnlineController'
import { WordPullOnlineHost } from './games/word-pull/WordPullOnlineHost'
import { AppHeader } from './ui/AppHeader'
import { Brand } from './ui/Brand'
import { Icon } from './ui/Icon'
import { AuthCallback } from './auth/AuthCallback'
import { UtiClassLaunch } from './auth/UtiClassLaunch'
import './styles/app.css'

const PickASideHost = lazy(() => import('./games/pick-a-side/PickASideHost').then((module) => ({ default: module.PickASideHost })))
const StudioPage = lazy(() => import('./studio/StudioPage').then((module) => ({ default: module.StudioPage })))
const LoginPage = lazy(() => import('./auth/LoginPage').then((module) => ({ default: module.LoginPage })))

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
        <Icon name="spark" />
        <span><small>MODE BERMAIN</small><strong>Seluruh kelas</strong></span>
      </div>
      <div className="showcase-float showcase-float-bottom">
        <span className="showcase-score">+20</span>
        <span><small>DUEL RASI</small><strong>Tim Aurora</strong></span>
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
          Siapkan permainan <Icon name="arrowUpRight" />
        </a>
      </div>
    </article>
  )
}

function LandingPage({ unknownGame }: { unknownGame: string | null }) {
  return (
    <main className="platform-shell">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>

      <AppHeader current="games" />
      <div className="platform-first-fold">

        {unknownGame && (
          <div className="platform-alert" role="alert">
            Game “{unknownGame}” belum tersedia. Pilih permainan dari koleksi UtiPlay.
          </div>
        )}

        <section className="platform-hero" id="main-content" aria-labelledby="app-title">
          <div className="platform-hero-copy">
            <div className="platform-kicker"><span aria-hidden="true" /> Ruang bermain untuk kelasmu</div>
            <h1 id="app-title">Bawa energi <em>bermain</em> ke dalam kelas.</h1>
            <p>Game pembelajaran interaktif untuk proyektor, ponsel, dan aktivitas fisik—dirancang agar guru dapat memulai dalam beberapa langkah.</p>
            <div className="hero-actions">
              <a className="platform-button platform-button-primary" href="#games">
                Jelajahi game <Icon name="chevronRight" />
              </a>
              <a className="platform-button platform-button-secondary" href="#how-it-works">Lihat cara kerja</a>
            </div>
            <div className="hero-proof" aria-label="Keunggulan UtiPlay">
              <span><Icon name="shield" /> Google atau akun sekolah</span>
              <span><Icon name="monitor" /> Siap untuk proyektor</span>
              <span><Icon name="layers" /> Terus bertambah</span>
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
              <span className="section-kicker">Koleksi game</span>
              <h2 id="games-title">Setiap game, cara belajar yang berbeda.</h2>
            </div>
            <p>Pilih pengalaman yang sesuai dengan tujuan kelas. Game baru akan hadir dalam koleksi yang sama.</p>
          </div>

          <div className="library-grid">
            {gameRegistry.map((game) => <GameCard game={game} key={game.slug} />)}
          </div>

          <div className="library-future">
            <div className="future-icon" aria-hidden="true"><Icon name="spark" /></div>
            <div>
              <span className="section-kicker">Dari materi ke permainan</span>
              <h3>Paket soalmu, siap dimainkan kembali.</h3>
              <p>Siapkan materi di Studio, rapikan soal, lalu gunakan kembali untuk sesi kelas berikutnya.</p>
            </div>
            <a className="text-link" href="/?view=studio">Buka Studio <Icon name="arrowRight" /></a>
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
            <li><span>02</span><div><h3>Siapkan sesi</h3><p>Masuk dengan Google atau UtiClass, pilih paket soal, lalu atur permainan.</p></div></li>
            <li><span>03</span><div><h3>Mainkan bersama</h3><p>Tampilkan di proyektor, libatkan kelas, dan simpan laporan resmi.</p></div></li>
          </ol>
        </section>

        <section className="platform-section teacher-section" id="for-teachers" aria-labelledby="teacher-title">
          <div className="teacher-copy">
            <span className="section-kicker">Siap untuk guru dan kelas</span>
            <h2 id="teacher-title">Materi tertata. Kelas siap bermain.</h2>
            <p>Masuk dengan Google untuk bermain, atau gunakan akun sekolah UtiClass. Guru dapat menyiapkan paket di Studio; sesi dan hasil permainan tersimpan di UtiPlay.</p>
            <a className="text-link" href="/?view=studio">Buat paket di Studio <Icon name="arrowUpRight" /></a>
          </div>
          <div className="ecosystem-panel" aria-label="Alur ekosistem UtiPlay dan UtiClass">
            <div className="ecosystem-node ecosystem-node-class"><span>UC</span><div><small>AKUN SEKOLAH</small><strong>UtiClass</strong></div></div>
            <i aria-hidden="true" />
            <div className="ecosystem-node ecosystem-node-play"><span><img src="/assets/brand/utiplay-icon.png" alt="" width="44" height="44" loading="lazy" /></span><div><small>GAME & PAKET</small><strong>UtiPlay</strong></div></div>
            <div className="ecosystem-output"><small>HASIL</small><strong>Hasil permainan tersimpan di UtiPlay</strong></div>
          </div>
        </section>

        <section className="platform-cta" aria-labelledby="cta-title">
          <div>
            <span className="section-kicker">Saatnya bermain bersama</span>
            <h2 id="cta-title">Pilih game. Siapkan kelas. Mulai bermain.</h2>
          </div>
          <a className="platform-button platform-button-light" href="#games">Buka koleksi game <Icon name="chevronRight" /></a>
        </section>
      </div>

      <footer className="platform-footer">
        <Brand />
        <p>Permainan pembelajaran untuk kelas yang lebih hidup.</p>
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
    return <Suspense fallback={<main className="platform-loading"><span className="platform-spinner" aria-hidden="true" /><p role="status">Menyelesaikan masuk…</p></main>}><AuthCallback /></Suspense>
  }

  if (view === 'studio') {
    return <Suspense fallback={<main className="platform-loading"><span className="platform-spinner" aria-hidden="true" /><p role="status">Membuka UtiPlay Studio…</p></main>}><StudioPage /></Suspense>
  }

  if (view === 'login') {
    return <Suspense fallback={<main className="platform-loading"><span className="platform-spinner" aria-hidden="true" /><p role="status">Membuka halaman masuk…</p></main>}><LoginPage /></Suspense>
  }

  if (gameSlug === 'pick-a-side-camera-quiz' && view === 'host') {
    return <Suspense fallback={<main className="platform-loading"><span className="platform-spinner" aria-hidden="true" /><p role="status">Menyiapkan Pick A Side…</p></main>}><PickASideHost /></Suspense>
  }

  if (isWordPull && online && view === 'host') return <WordPullOnlineHost matchId={matchId} />
  if (isWordPull && online && view === 'controller' && matchId) return <WordPullOnlineController matchId={matchId} requestedTeam={explicitTeam} />
  if (isWordPull && view === 'host') return <WordPullHost />
  if (isWordPull && view === 'controller') return <WordPullController team={explicitTeam ?? 'aurora'} />

  const unknownGame = gameSlug && !getGame(gameSlug) ? gameSlug : null

  return <LandingPage unknownGame={unknownGame} />
}

export default App
