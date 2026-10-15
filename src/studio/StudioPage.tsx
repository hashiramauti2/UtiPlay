import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  playApi,
  playLoginUrl,
  type LibraryScope,
  type PlaySession,
  type StudioPack,
  type WordPullPack,
} from '../services/play-api'
import { PackEditor } from './PackEditor'
import { WordPullPackEditor } from './WordPullPackEditor'
import { WordPullStudioList } from './WordPullStudioList'
import { AppHeader } from '../ui/AppHeader'
import { Icon } from '../ui/Icon'
import { useUi } from '../ui/UiContext'
import './studio.css'

type SessionState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'ready'; session: PlaySession }
  | { status: 'error'; message: string }

type Tab = 'mine' | 'public' | 'organization'

type Game = 'pick-a-side' | 'word-pull'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'mine', label: 'Paket Saya' },
  { id: 'public', label: 'Publik' },
  { id: 'organization', label: 'Organisasi' },
]

const GAMES: Array<{ id: Game; label: string }> = [
  { id: 'pick-a-side', label: 'Pick A Side' },
  { id: 'word-pull', label: 'Word Pull' },
]

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Diarsipkan',
}

function readPackedId(): string | null {
  return new URLSearchParams(window.location.search).get('pack')
}

function writePackedId(packId: string | null): void {
  const url = new URL(window.location.href)
  if (packId) url.searchParams.set('pack', packId)
  else url.searchParams.delete('pack')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

function readGame(): Game {
  return new URLSearchParams(window.location.search).get('game') === 'word-pull' ? 'word-pull' : 'pick-a-side'
}

function writeGame(game: Game): void {
  const url = new URL(window.location.href)
  if (game === 'word-pull') url.searchParams.set('game', 'word-pull')
  else url.searchParams.delete('game')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.'
}

export function StudioPage() {
  const [sessionState, setSessionState] = useState<SessionState>({ status: 'loading' })
  const { requestNavigation } = useUi()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [game, setGame] = useState<Game>(readGame)
  const [tab, setTab] = useState<Tab>('mine')
  const [packs, setPacks] = useState<StudioPack[]>([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [editingPackId, setEditingPackId] = useState<string | null>(readPackedId)
  const [wordPullListKey, setWordPullListKey] = useState(0)
  const [newPackName, setNewPackName] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const canAuthor = sessionState.status === 'ready' && sessionState.session.memberships.some(
    (membership) => membership.status === 'active' && ['teacher', 'admin'].includes(membership.role),
  )

  useEffect(() => {
    let active = true

    playApi.session()
      .then((session) => {
        if (!active) return
        setSessionState(session ? { status: 'ready', session } : { status: 'guest' })
      })
      .catch((error: unknown) => {
        if (!active) return
        setSessionState({ status: 'error', message: errorMessage(error) })
      })

    return () => { active = false }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      setEditingPackId(readPackedId())
      setGame(readGame())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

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

  useEffect(() => {
    if (sessionState.status === 'loading') return
    if (tab === 'mine' && sessionState.status !== 'ready') {
      setPacks([])
      setListError(null)
      return
    }
    void loadPacks(tab)
  }, [tab, sessionState.status, loadPacks])

  const openPack = (packId: string) => {
    setEditingPackId(packId)
    writePackedId(packId)
  }

  const closePack = () => {
    setEditingPackId(null)
    writePackedId(null)
  }

  const switchGame = (next: Game) => {
    if (next === game) return
    void requestNavigation(() => {
      setGame(next)
      writeGame(next)
      closePack()
      setSearch('')
      setStatusFilter('all')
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

  const needsLogin = game === 'word-pull'
    ? sessionState.status !== 'ready'
    : tab !== 'public' && sessionState.status !== 'ready'

  return (
    <main className="studio-shell">
      <a className="skip-link" href="#studio-content">Lewati ke konten utama</a>
      <AppHeader current="studio" />
      <div className="studio-body" id="studio-content">
        <div className="studio-page-heading">
          <div><span className="section-kicker">Ruang kerja guru</span><h1>Studio</h1><p>Siapkan paket soal, lalu bawa ke permainan kelas.</p></div>
          <a className="studio-button" href="/#games"><Icon name="game" />Pilih permainan</a>
        </div>
        <div className="studio-workspace-toolbar">
          <div className="studio-game-picker">
            <span className="studio-field-label">Permainan</span>
            <nav className="studio-tabs studio-game-switch" aria-label="Pilih permainan">
              {GAMES.map((item) => <button key={item.id} type="button" className={game === item.id ? 'is-active' : ''} aria-pressed={game === item.id} onClick={() => switchGame(item.id)}>{item.label}</button>)}
            </nav>
          </div>
          {game === 'pick-a-side' && <nav className="studio-tabs studio-scope-tabs" aria-label="Tab Studio">
            {TABS.map((item) => <button key={item.id} type="button" className={tab === item.id ? 'is-active' : ''} aria-pressed={tab === item.id} onClick={() => { if (tab !== item.id) void requestNavigation(() => { setTab(item.id); setSearch(''); setStatusFilter('all'); closePack() }) }}>{item.label}</button>)}
          </nav>}
        </div>

        {sessionState.status === 'loading' && (
          <p className="studio-state" role="status">Memeriksa sesi UtiPlay…</p>
        )}

        {sessionState.status === 'ready' && !canAuthor && (
          <section className="studio-panel">
            <h2>Pilih permainanmu</h2>
            <p>Akun member dapat menjadi host paket publik. Editor paket tersedia untuk guru.</p>
            <a className="studio-button studio-button-primary" href="/?view=host&game=pick-a-side-camera-quiz">Main Pick A Side</a>
            <a className="studio-button" href="/?view=host&online=1">Main Word Pull</a>
          </section>
        )}

        {sessionState.status === 'error' && (
          <div className="studio-panel" role="alert">
            <h2>Layanan UtiPlay belum tersedia</h2>
            <p>{sessionState.message}</p>
            <button type="button" className="studio-button" onClick={() => window.location.reload()}><Icon name="refresh" />Coba lagi</button>
          </div>
        )}

        {sessionState.status !== 'loading' && sessionState.status !== 'error' && editingPackId && !(game === 'word-pull' && !canAuthor) && (
          game === 'word-pull' ? (
            <WordPullPackEditor
              packId={editingPackId}
              onChanged={(pack: WordPullPack) => { void pack }}
              onExit={() => { closePack(); setWordPullListKey((key) => key + 1) }}
            />
          ) : (
            <PackEditor
              packId={editingPackId}
              organizations={sessionState.status === 'ready'
                ? sessionState.session.memberships
                  .filter((membership) => membership.status === 'active' && ['teacher', 'admin'].includes(membership.role))
                  .map((membership) => ({ id: membership.organization.id, name: membership.organization.name }))
                : []}
              onChanged={(pack) => setPacks((current) => current.map((item) => (item.id === pack.id ? { ...item, ...pack } : item)))}
              onExit={() => { closePack(); void loadPacks(tab) }}
            />
          )
        )}

        {sessionState.status !== 'loading' && sessionState.status !== 'error' && !editingPackId && (
          <>
            {needsLogin ? (
              <section className="studio-login" aria-labelledby="studio-login-title">
                <h2 id="studio-login-title">Masuk untuk mengelola paket</h2>
                <p>Masuk dengan Google untuk bermain, atau UtiClass untuk memakai akun sekolah.</p>
                <a className="studio-button studio-button-primary" href={playLoginUrl()}>
                  Masuk ke UtiPlay
                </a>
              </section>
            ) : game === 'word-pull' && !canAuthor ? (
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
      </div>
    </main>
  )
}
