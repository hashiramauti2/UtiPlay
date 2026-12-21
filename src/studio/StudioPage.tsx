import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  playApi,
  type LibraryScope,
  type PlaySession,
  type StudioPack,
  type WordPullPack,
} from '../services/play-api'
import { PackEditor } from './PackEditor'
import { WordPullPackEditor } from './WordPullPackEditor'
import { WordPullStudioList } from './WordPullStudioList'
import { WordSearchStudio } from './WordSearchStudio'
import { ArcadeStudio } from './ArcadeStudio'
import { LanguageLabStudio } from './LanguageLabStudio'
import { QuestionBankStudio } from './QuestionBankStudio'
import { TournamentReports } from './TournamentReports'
import { ArcadeReports } from './ArcadeReports'
import { LiveArenaReports } from './LiveArenaReports'
import { MysteryBoardStudio } from './MysteryBoardStudio'
import { MysteryBoardReports } from './MysteryBoardReports'
import { AppHeader } from '../ui/AppHeader'
import { StudioNavigation } from './StudioNavigation'
import { StudioDashboard } from './StudioDashboard'
import { StudioSettings } from './StudioSettings'
import { GameVisibilityAdmin } from './GameVisibilityAdmin'
import { GameAccessGate } from '../games/GameAccessGate'
import { useGameVisibility } from '../games/game-visibility'
import { readStudioLocation, writeStudioLocation, STUDIO_GAMES, STUDIO_GAME_ACCESS, type StudioSection, type StudioGame } from './studio-navigation'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import './studio.css'
import './studio-density.css'
import { canAccessStudio } from '../auth/studio-access'

type Tab = 'mine' | 'public' | 'organization'

type Game = StudioGame

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'mine', label: 'Paket Saya' },
  { id: 'public', label: 'Publik' },
  { id: 'organization', label: 'Organisasi' },
]

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Diarsipkan',
}

function readPackedId(): string | null {
  return new URLSearchParams(window.location.search).get('pack')
}

function writePackedId(packId: string | null, pushIndex?: number): void {
  const url = new URL(window.location.href)
  if (packId) url.searchParams.set('pack', packId)
  else url.searchParams.delete('pack')
  if (pushIndex !== undefined) {
    window.history.pushState({ ...(window.history.state ?? {}), studioIndex: pushIndex, studioPack: packId }, '', `${url.pathname}${url.search}${url.hash}`)
    return
  }
  const state = { ...(window.history.state ?? {}) }
  if (packId === null) delete state.studioPack
  else if (state.studioPack) state.studioPack = packId
  window.history.replaceState(state, '', `${url.pathname}${url.search}${url.hash}`)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.'
}

export function StudioPage({ session }: { session: PlaySession }) {
  const [section, setSection] = useState<StudioSection>(() => readStudioLocation().section)
  const [reportLocation, setReportLocation] = useState(() => window.location.search)
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem(`utiplay.studio.compact.${session.id}`) !== 'false' } catch { return true }
  })
  const { requestNavigation } = useUi()
  const { catalog } = useGameVisibility()
  const historyIndex = useRef<number>(window.history.state?.studioIndex ?? 0)
  const restorePop = useRef<(() => void) | null>(null)
  const approvedPop = useRef(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [game, setGame] = useState<Game>(() => readStudioLocation().game)
  const [tab, setTab] = useState<Tab>('mine')
  const [packs, setPacks] = useState<StudioPack[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [editingPackId, setEditingPackId] = useState<string | null>(readPackedId)
  const [wordPullListKey, setWordPullListKey] = useState(0)
  const [newPackName, setNewPackName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const canAuthor = canAccessStudio(session)

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, studioIndex: historyIndex.current }, '')
    const applyLocation = () => {
      setEditingPackId(readPackedId())
      const next = readStudioLocation()
      setGame(next.game)
      setSection(next.section)
      setReportLocation(window.location.search)
      historyIndex.current = window.history.state?.studioIndex ?? 0
    }
    const onPopState = () => {
      if (restorePop.current) {
        const restored = restorePop.current
        restorePop.current = null
        restored()
        return
      }
      if (approvedPop.current) { approvedPop.current = false; applyLocation(); return }
      const nextIndex: number | undefined = window.history.state?.studioIndex
      const delta = (nextIndex ?? historyIndex.current) - historyIndex.current
      if (!delta) { applyLocation(); return }
      // Restore the current history entry before asking about unsaved edits.
      restorePop.current = () => { void requestNavigation(() => { approvedPop.current = true; window.history.go(delta) }) }
      window.history.go(-delta)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [requestNavigation])

  const loadPacks = useCallback(async (currentTab: Tab) => {
    setListLoading(true)
    setListError(null)
    try {
      const scope: LibraryScope = currentTab === 'public' ? 'public' : 'organization'
      const result = currentTab === 'mine' ? await playApi.myPacks() : await playApi.library(scope)
      setPacks(result)
    } catch (error: unknown) {
      setPacks([])
      setListError(errorMessage(error))
    } finally {
      setListLoading(false)
    }
  }, [])

  const pickAvailable = catalog?.games['pick-a-side-camera-quiz'].available === true
  useEffect(() => {
    if (pickAvailable && section === 'games' && game === 'pick-a-side' && (canAuthor || tab !== 'mine')) void loadPacks(tab)
  }, [tab, section, game, canAuthor, loadPacks, pickAvailable])

  const openPack = (packId: string) => {
    const alreadyOpen = editingPackId !== null || Boolean(window.history.state?.studioPack)
    setEditingPackId(packId)
    if (alreadyOpen) {
      writePackedId(packId)
      return
    }
    const nextIndex = (window.history.state?.studioIndex ?? historyIndex.current) + 1
    historyIndex.current = nextIndex
    writePackedId(packId, nextIndex)
  }

  const closePack = () => {
    setEditingPackId(null)
    if (window.history.state?.studioPack) {
      approvedPop.current = true
      window.history.back()
      return
    }
    writePackedId(null)
  }

  const navigate = (nextSection: StudioSection, nextGame: Game = game) => {
    const params = new URLSearchParams(window.location.search)
    if (nextSection === section && nextGame === game && !(nextSection === 'reports' && (params.has('report') || params.has('bank') || params.has('kind') || params.has('pack')))) return
    void requestNavigation(() => {
      setSection(nextSection)
      setGame(nextGame)
      historyIndex.current = writeStudioLocation(nextSection, nextGame)
      setReportLocation(window.location.search)
      closePack()
      setSearch('')
      setStatusFilter('all')
      setCreateError(null)
    })
  }

  const createPack = async (event: FormEvent) => {
    event.preventDefault()
    if (newPackName.trim().length < 3) {
      setCreateError('Nama paket minimal 3 karakter.')
      return
    }

    setCreating(true)
    setCreateError(null)
    try {
      const pack = await playApi.createPack({ name: newPackName.trim() })
      setNewPackName('')
      setTab('mine')
      setPacks((current) => [pack, ...current.filter((item) => item.id !== pack.id)])
      openPack(pack.id)
    } catch (error: unknown) {
      setCreateError(errorMessage(error))
    } finally {
      setCreating(false)
    }
  }

  const runLifecycle = async (packId: string, action: 'publish' | 'archive' | 'restore') => {
    setListError(null)
    try {
      const updated = action === 'publish'
        ? await playApi.publishPack(packId)
        : action === 'archive'
          ? await playApi.archivePack(packId)
          : await playApi.restorePack(packId)
      setPacks((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)))
    } catch (error: unknown) {
      setListError(errorMessage(error))
    }
  }

  const visiblePacks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id')
    return packs.filter((pack) => (statusFilter === 'all' || pack.status === statusFilter)
      && (!query || `${pack.name} ${pack.description ?? ''} ${pack.subject ?? ''}`.toLocaleLowerCase('id').includes(query)))
  }, [packs, search, statusFilter])

  const bankEditorOpen = catalog?.games['live-tournament'].available && section === 'games' && game === 'question-bank' && editingPackId !== null
  const arcadeEditorOpen = catalog?.games.arcade.available && section === 'games' && game === 'arcade' && editingPackId !== null && canAuthor
  const focusedEditorOpen = bankEditorOpen || arcadeEditorOpen

  return (
    <div className={`arcade-shell arcade-scrollbar studio-shell${compact ? ' studio-is-compact' : ''}${bankEditorOpen ? ' studio-bank-editor' : ''}${arcadeEditorOpen ? ' studio-arcade-editor' : ''}`}>
      <a className="skip-link" href="#studio-content">Lewati ke konten utama</a>
      {!focusedEditorOpen && <AppHeader current="studio" />}
      <div className="studio-layout">
      {!focusedEditorOpen && <StudioNavigation section={section} game={game} onNavigate={navigate} />}
      <main className="studio-body arcade-scrollbar" id="studio-content" tabIndex={-1} key={`${section}-${game}`}>
        {!focusedEditorOpen && <div className="studio-page-heading">
          <h1>{section === 'reports' ? 'Laporan' : section === 'dashboard' ? 'Dashboard' : section === 'game-access' ? 'Akses Game' : section === 'settings' ? 'Pengaturan' : game === 'question-bank' ? 'Bank Soal' : STUDIO_GAMES.find((item) => item.id === game)?.name}</h1>
          <a className="studio-button studio-back-games" href="/#games"><Icon name="game" />Koleksi game<Icon name="arrowUpRight" /></a>
        </div>}
        {section === 'dashboard' && <StudioDashboard session={session} canAuthor={canAuthor} onSelectGame={(next) => navigate('games', next)} />}
        {section === 'game-access' && <GameVisibilityAdmin />}
        {section === 'settings' && <StudioSettings session={session} compact={compact} onCompactChange={setCompact} />}
        {section === 'reports' && <StudioReports key={reportLocation} canAuthor={canAuthor} onPushLocation={(url) => { historyIndex.current += 1; window.history.pushState({ studioIndex: historyIndex.current }, '', url); setReportLocation(window.location.search) }} />}
        {section === 'games' && <GameAccessGate game={STUDIO_GAME_ACCESS[game]} inStudio>
        {game === 'mystery-board' && canAuthor && <MysteryBoardStudio />}
        {game === 'question-bank' && <QuestionBankStudio key={editingPackId ?? 'list'} owner={session.id} packId={editingPackId} canAuthor={canAuthor} onOpen={openPack} onExit={closePack} />}
        {game === 'arcade' && <ArcadeStudio key={editingPackId ?? 'list'} owner={session.id} packId={editingPackId} canAuthor={canAuthor} onOpen={openPack} onExit={closePack} navigation={arcadeEditorOpen ? <StudioNavigation section={section} game={game} onNavigate={navigate} compact /> : undefined} />}
        {game === 'language-lab' && <LanguageLabStudio key={editingPackId ?? 'list'} packId={editingPackId} onOpen={openPack} onExit={closePack} />}
        {game === 'word-search' && <WordSearchStudio key={editingPackId ?? 'list'} packId={editingPackId} canAuthor={canAuthor} onOpen={openPack} onExit={closePack} />}
        {game === 'pick-a-side' && <nav className="studio-tabs studio-scope-tabs" aria-label="Tab Studio">
          {TABS.map((item) => <button key={item.id} type="button" className={tab === item.id ? 'is-active' : ''} aria-pressed={tab === item.id} onClick={() => { if (tab !== item.id) void requestNavigation(() => { setTab(item.id); setSearch(''); setStatusFilter('all'); closePack() }) }}>{item.label}</button>)}
        </nav>}
        {game === 'pick-a-side' && !canAuthor && (
          <section className="studio-panel">
            <h2>Pilih permainanmu</h2>
            <p>Akun member dapat menjadi host paket publik. Editor paket tersedia untuk guru.</p>
            <a className="studio-button studio-button-primary" href="/?view=host&game=pick-a-side-camera-quiz">Main Pick A Side</a>
            <a className="studio-button" href="/?view=host&online=1">Main Word Pull</a>
          </section>
        )}

        {(game === 'pick-a-side' || game === 'word-pull') && editingPackId && !(game === 'word-pull' && !canAuthor) && (
          game === 'word-pull' ? (
            <WordPullPackEditor
              packId={editingPackId}
              onChanged={(pack: WordPullPack) => { void pack }}
              onExit={() => { closePack(); setWordPullListKey((key) => key + 1) }}
            />
          ) : (
            <PackEditor
              packId={editingPackId}
              organizations={session.memberships
                  .filter((membership) => membership.status === 'active' && ['teacher', 'admin'].includes(membership.role))
                  .map((membership) => ({ id: membership.organization.id, name: membership.organization.name }))}
              onChanged={(pack) => setPacks((current) => current.map((item) => (item.id === pack.id ? { ...item, ...pack } : item)))}
              onExit={() => { closePack(); void loadPacks(tab) }}
            />
          )
        )}

        {(game === 'pick-a-side' || game === 'word-pull') && !editingPackId && (
          <>
            {game === 'word-pull' && !canAuthor ? (
              <section className="studio-panel">
                <h2>Mainkan Word Pull</h2>
                <p>Akun member dapat memainkan paket publik. Pembuatan paket tersedia untuk guru.</p>
                <a className="studio-button studio-button-primary" href="/?view=host&online=1">Buka permainan</a>
              </section>
            ) : game === 'word-pull' ? (
              <WordPullStudioList key={wordPullListKey} onOpen={openPack} />
            ) : (
              <>
                {tab === 'mine' && canAuthor && (
                  <details className="studio-create-panel">
                    <summary role="button"><Icon name="plus" />Buat paket baru</summary>
                  <form className="studio-create" onSubmit={createPack}>
                    <label htmlFor="new-pack-name">Paket baru</label>
                    <input
                      id="new-pack-name"
                      value={newPackName}
                      onChange={(event) => setNewPackName(event.target.value)}
                      placeholder="Contoh: Latihan Tenses Kelas VIII"
                      maxLength={120}
                    />
                    <button className="studio-button studio-button-primary" type="submit" disabled={creating}>
                      {creating ? 'Membuat…' : 'Buat paket'}
                    </button>
                    {createError && <p className="studio-error" role="alert">{createError}</p>}
                  </form>
                  </details>
                )}

                <div className="studio-list-filters">
                  <div className="studio-field"><label htmlFor="studio-search">Cari paket</label><input id="studio-search" type="search" placeholder="Nama, deskripsi, atau mata pelajaran" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
                  <div className="studio-field"><label htmlFor="studio-status">Status paket</label><select id="studio-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">Semua status</option><option value="draft">Draf</option><option value="published">Terbit</option><option value="archived">Diarsipkan</option></select></div>
                </div>
                {listError && <p className="studio-error" role="alert">{listError}</p>}
                {listLoading && <p className="studio-state" role="status">Memuat paket…</p>}

                {!listLoading && !listError && visiblePacks.length === 0 && (
                  <p className="studio-state">
                    {search || statusFilter !== 'all' ? 'Tidak ada paket yang cocok dengan pencarian dan filter ini.' : tab === 'mine' ? canAuthor ? 'Belum ada paket. Buat paket pertama kamu.' : 'Jelajahi tab Publik untuk melihat paket yang tersedia.' : 'Belum ada paket pada tab ini.'}
                  </p>
                )}

                <ul className="studio-pack-list">
                  {visiblePacks.map((pack) => (
                    <li key={pack.id} className="studio-pack-card">
                      <div className="studio-pack-main">
                        <span className={`studio-status studio-status-${pack.status}`}>
                          {STATUS_LABEL[pack.status] ?? pack.status}
                        </span>
                        <h3>{pack.name}</h3>
                        <p className="studio-pack-slug">/{pack.slug}</p>
                        {pack.description && <p className="studio-pack-description">{pack.description}</p>}
                        <p className="studio-pack-meta">
                          {pack.questions_count ?? 0} soal · {pack.subject ?? 'Tanpa mata pelajaran'} · {{ private: 'Privat', public: 'Publik', organization: 'Organisasi', unlisted: 'Tautan saja' }[pack.visibility]}
                        </p>
                      </div>
                      <div className="studio-pack-actions">
                        {pack.can_edit && (
                          <button type="button" className="studio-button" onClick={() => openPack(pack.id)}>
                            Buka editor
                          </button>
                        )}
                        {pack.can_publish && pack.status === 'draft' && (
                          <button
                            type="button"
                            className="studio-button studio-button-primary"
                            onClick={() => void runLifecycle(pack.id, 'publish')}
                          >
                            Terbitkan
                          </button>
                        )}
                        {pack.can_publish && pack.status === 'published' && (
                          <button type="button" className="studio-button" onClick={() => void runLifecycle(pack.id, 'archive')}>
                            Arsipkan
                          </button>
                        )}
                        {pack.can_publish && pack.status === 'archived' && (
                          <button type="button" className="studio-button" onClick={() => void runLifecycle(pack.id, 'restore')}>
                            Pulihkan
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        </GameAccessGate>}
      </main>
      </div>
    </div>
  )
}

function StudioReports({ canAuthor, onPushLocation }: { canAuthor: boolean; onPushLocation: (url: string) => void }) {
  const params = new URLSearchParams(window.location.search)
  const requested = params.get('kind')
  const kind = requested === 'arcade' || requested === 'live' || requested === 'mystery-board' ? requested : 'tournament'
  const switchKind = (next: typeof kind) => {
    if (next === kind) return
    const url = new URL(window.location.href)
    url.searchParams.set('view', 'studio')
    url.searchParams.set('section', 'reports')
    for (const key of ['report', 'bank', 'tab', 'pack']) url.searchParams.delete(key)
    if (next !== 'tournament') url.searchParams.set('kind', next)
    else url.searchParams.delete('kind')
    onPushLocation(`${url.pathname}${url.search}`)
  }
  return <>
    <nav className="studio-tabs studio-scope-tabs" aria-label="Jenis laporan">
      <button type="button" className={kind === 'tournament' ? 'is-active' : ''} aria-pressed={kind === 'tournament'} onClick={() => switchKind('tournament')}>Live Tournament</button>
      <button type="button" className={kind === 'arcade' ? 'is-active' : ''} aria-pressed={kind === 'arcade'} onClick={() => switchKind('arcade')}>Arcade (Riwayat Siswa)</button>
      <button type="button" className={kind === 'live' ? 'is-active' : ''} aria-pressed={kind === 'live'} onClick={() => switchKind('live')}>Live Arena &amp; Battle</button>
      <button type="button" className={kind === 'mystery-board' ? 'is-active' : ''} aria-pressed={kind === 'mystery-board'} onClick={() => switchKind('mystery-board')}>Mystery Board</button>
    </nav>
    {kind === 'live' ? (
      <LiveArenaReports canAuthor={canAuthor} />
    ) : kind === 'mystery-board' ? (
      <GameAccessGate game="mystery-board" inStudio>
        {canAuthor && <MysteryBoardReports />}
      </GameAccessGate>
    ) : (
      <GameAccessGate game={kind === 'arcade' ? 'arcade' : 'live-tournament'} inStudio>
        {kind === 'arcade' ? <ArcadeReports canAuthor={canAuthor} /> : <TournamentReports canAuthor={canAuthor} />}
      </GameAccessGate>
    )}
  </>
}
