import { useCallback, useEffect, useState, type FormEvent } from 'react'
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
  draft: 'Draft',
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
    setGame(next)
    writeGame(next)
    closePack()
    if (next === 'pick-a-side') setPacks([])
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

  const needsLogin = game === 'word-pull'
    ? sessionState.status !== 'ready'
    : tab !== 'public' && sessionState.status !== 'ready'

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <a className="studio-brand" href="/" aria-label="Kembali ke beranda UtiPlay">
          <span className="platform-mark" aria-hidden="true"><span>U</span></span>
          <span>
            <strong>UtiPlay Studio</strong>
            <small>{game === 'word-pull' ? 'Editor Word Pull' : 'Editor Pick A Side'}</small>
          </span>
        </a>
        <nav className="studio-tabs studio-game-switch" aria-label="Pilih permainan">
          {GAMES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={game === item.id ? 'is-active' : ''}
              aria-pressed={game === item.id}
              onClick={() => switchGame(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        {game === 'pick-a-side' && (
          <nav className="studio-tabs" aria-label="Tab Studio">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={tab === item.id ? 'is-active' : ''}
                aria-pressed={tab === item.id}
                onClick={() => { setTab(item.id); closePack() }}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
        {sessionState.status === 'ready' && (
          <span className="studio-user">{sessionState.session.name}</span>
        )}
      </header>

      <div className="studio-body">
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
            <button type="button" onClick={() => window.location.reload()}>Coba lagi</button>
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
                )}

                {listError && <p className="studio-error" role="alert">{listError}</p>}
                {listLoading && <p className="studio-state" role="status">Memuat paket…</p>}

                {!listLoading && packs.length === 0 && (
                  <p className="studio-state">
                    {tab === 'mine' ? canAuthor ? 'Belum ada paket. Buat paket pertama kamu.' : 'Jelajahi tab Publik untuk melihat paket yang tersedia.' : 'Belum ada paket pada tab ini.'}
                  </p>
                )}

                <ul className="studio-pack-list">
                  {packs.map((pack) => (
                    <li key={pack.id} className="studio-pack-card">
                      <div className="studio-pack-main">
                        <span className={`studio-status studio-status-${pack.status}`}>
                          {STATUS_LABEL[pack.status] ?? pack.status}
                        </span>
                        <h3>{pack.name}</h3>
                        <p className="studio-pack-slug">/{pack.slug}</p>
                        {pack.description && <p className="studio-pack-description">{pack.description}</p>}
                        <p className="studio-pack-meta">
                          {pack.questions_count ?? 0} soal · {pack.subject ?? 'Tanpa mata pelajaran'} · {pack.visibility}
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
