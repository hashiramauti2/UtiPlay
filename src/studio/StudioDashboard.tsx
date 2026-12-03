import { useEffect, useState } from 'react'
import { playApi, type PlaySession, type WordPullPackSummary } from '../services/play-api'
import { Icon } from '../ui/Icon'
import { gameAccessLabel, useGameVisibility } from '../games/game-visibility'
import { STUDIO_GAMES, STUDIO_GAME_ACCESS, type StudioGame } from './studio-navigation'

export function StudioDashboard({ session, canAuthor, onSelectGame }: {
  session: PlaySession
  canAuthor: boolean
  onSelectGame: (game: StudioGame) => void
}) {
  const { catalog } = useGameVisibility()
  const catalogReady = catalog !== undefined
  const pickOpen = catalog?.games['pick-a-side-camera-quiz'].available === true
  const wordOpen = catalog?.games['duel-rasi-word-pull'].available === true
  const searchOpen = catalog?.games['cari-kata'].available === true
  const [summary, setSummary] = useState<WordPullPackSummary | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!canAuthor || !catalogReady) return
    let active = true
    void Promise.all([pickOpen ? playApi.myPacks() : [], wordOpen ? playApi.wordPullPacks() : { summary: { total: 0, draft: 0, published: 0, archived: 0 } }, searchOpen ? playApi.wordSearchPacks() : { meta: { total: 0 } }]).then(([pick, word, search]) => {
      if (!active) return
      setSummary({ total: pick.length + word.summary.total + search.meta.total, draft: pick.filter((pack) => pack.status === 'draft').length + word.summary.draft + search.meta.total, published: pick.filter((pack) => pack.status === 'published').length + word.summary.published, archived: pick.filter((pack) => pack.status === 'archived').length + word.summary.archived })
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [canAuthor, attempt, catalogReady, pickOpen, wordOpen, searchOpen])

  const firstName = session.name.trim().split(/\s+/)[0] || 'Kawan'
  return <>
    <section className="studio-welcome" aria-labelledby="studio-welcome-title">
      <div className="studio-welcome-copy"><span className="studio-eyebrow"><Icon name="spark" />Saatnya berkreasi</span><h2 id="studio-welcome-title">Halo, {firstName}!<br />Kelas seru dimulai <em>di sini.</em></h2><p>{canAuthor ? 'Ubah materi pelajaran jadi tantangan yang mereka tunggu-tunggu. Pilih game di bawah untuk mulai menyiapkan paketmu.' : 'Pilih permainan favoritmu dan ajak kelas bermain dengan paket publik yang tersedia.'}</p><button type="button" className="studio-button studio-button-primary" onClick={() => document.getElementById('studio-your-games')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}><Icon name="game" />{canAuthor ? 'Siapkan permainan' : 'Pilih permainan'}<Icon name="arrowRight" /></button></div>
      <div className="studio-welcome-art" aria-hidden="true"><img src="/assets/landing/neon-arcade-hero.webp" alt="" /><span><Icon name="bolt" />Ide guru. Energi satu kelas.</span></div>
    </section>
    {canAuthor && <section className="studio-overview" aria-label="Ringkasan paket">
      <div className="studio-stat-grid">
        {([{ key: 'total', label: 'Paket di Studio', icon: 'layers' }, { key: 'published', label: 'Sudah terbit', icon: 'check' }, { key: 'draft', label: 'Dalam draf', icon: 'studio' }] as const).map((stat) => <div key={stat.key} className={`studio-stat studio-stat-${stat.key}`}><span className="studio-stat-icon"><Icon name={stat.icon} /></span><div><strong>{summary ? summary[stat.key] : '—'}</strong><span>{stat.label}</span></div></div>)}
      </div>
      {error ? <p className="studio-dashboard-note" role="alert">Ringkasan belum dapat dimuat. <button type="button" onClick={() => { setError(false); setAttempt((value) => value + 1) }}>Coba lagi</button></p> : <p className="studio-dashboard-note" role="status">{summary ? 'Paket Pick A Side dan Cari Kata milikmu, serta paket Word Pull yang tersedia.' : 'Memuat ringkasan paket…'}</p>}
    </section>}
    {canAuthor && catalog?.games['live-tournament'].available && <section className="studio-panel"><div className="studio-panel-heading"><div><h2>Bank Soal Lomba</h2><p>Impor Excel sampai 500 soal, periksa kunci dan gambar, lalu siapkan Live Tournament.</p></div><button className="studio-button studio-button-primary" onClick={() => onSelectGame('question-bank')}><Icon name="layers" />Kelola Bank Soal</button></div></section>}
    <section className="studio-your-games" id="studio-your-games" aria-labelledby="studio-games-heading">
      <div className="studio-section-heading"><div><span className="studio-eyebrow">Bawa materi ke arena</span><h2 id="studio-games-heading">Mau siapkan game apa?</h2></div><span className="studio-count-label">{STUDIO_GAMES.filter(item => catalog?.games[STUDIO_GAME_ACCESS[item.id]].available).length} game tersedia</span></div>
      <div className="studio-game-grid">{STUDIO_GAMES.map((item) => {
        const access = catalog?.games[STUDIO_GAME_ACCESS[item.id]]
        return <article key={item.id} className="studio-game-card"><div className={`studio-game-art arcade-cover-${item.id}`}><span><Icon name={item.icon} />{item.tag}</span></div><div className="studio-game-copy"><h3>{item.name}</h3><p>{item.description}</p>{!access?.available ? <span><Icon name="lock" /> {gameAccessLabel(access)}</span> : canAuthor || item.id === 'language-lab' && catalog?.superadmin ? <button type="button" className="studio-button" aria-label={`Kelola paket ${item.name}`} onClick={() => onSelectGame(item.id)}><span>Kelola paket</span><Icon name="arrowRight" /></button> : <a className="studio-button" href={item.launch} aria-label={`Main ${item.name}`}><span>Mainkan</span><Icon name="play" /></a>}</div></article>
      })}</div>
    </section>
    <div className="studio-flow-note"><span><Icon name="layers" />Siapkan paket</span><Icon name="chevronRight" /><span><Icon name="monitor" />Buka di layar kelas</span><Icon name="chevronRight" /><span><Icon name="users" />Main bersama</span></div>
  </>
}
