import { useUi } from '../ui/UiContext'
import { Icon } from '../ui/Icon'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  playApi,
  PlayApiError,
  type PackStatus,
  type WordPullPack,
  type WordPullPackSummary,
} from '../services/play-api'

type Props = {
  onOpen: (packId: string) => void
}

type StatusFilter = 'all' | PackStatus

const STATUS_TABS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'draft', label: 'Draf' },
  { id: 'published', label: 'Terbit' },
  { id: 'archived', label: 'Diarsipkan' },
]

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draf',
  published: 'Terbit',
  archived: 'Diarsipkan',
}

function errorMessage(error: unknown): string {
  if (error instanceof PlayApiError && error.details) {
    const [first] = Object.values(error.details)[0] ?? []
    if (first) return first
  }
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.'
}

export function WordPullStudioList({ onOpen }: Props) {
  const { confirm } = useUi()
  const [packs, setPacks] = useState<WordPullPack[]>([])
  const [summary, setSummary] = useState<WordPullPackSummary | null>(null)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newPack, setNewPack] = useState({ name: '', description: '' })
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await playApi.wordPullPacks({ status, search: debouncedSearch })
      setPacks(result.data)
      setSummary(result.summary)
    } catch (loadError: unknown) {
      setPacks([])
      setError(errorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [status, debouncedSearch])

  useEffect(() => {
    void load()
  }, [load])

  const createPack = async (event: FormEvent) => {
    event.preventDefault()
    if (newPack.name.trim().length < 3) {
      setError('Nama paket minimal 3 karakter.')
      return
    }

    setCreating(true)
    setError(null)
    try {
      const pack = await playApi.createWordPullPack({
        name: newPack.name.trim(),
        description: newPack.description.trim() === '' ? null : newPack.description.trim(),
      })
      setNewPack({ name: '', description: '' })
      onOpen(pack.public_id)
    } catch (createError: unknown) {
      setError(errorMessage(createError))
    } finally {
      setCreating(false)
    }
  }

  const runLifecycle = async (packId: string, action: 'publish' | 'archive' | 'restore') => {
    setError(null)
    try {
      const updated = await playApi.wordPullLifecycle(packId, action)
      setPacks((current) => current.map((item) => (item.public_id === updated.public_id ? updated : item)))
    } catch (lifecycleError: unknown) {
      setError(errorMessage(lifecycleError))
    }
  }

  const removePack = async (pack: WordPullPack) => {
    if (!await confirm({ title: 'Hapus paket permanen?', message: `Paket “${pack.name}” beserta isinya akan dihapus. Tindakan ini tidak bisa dibatalkan.`, confirmLabel: 'Hapus permanen', danger: true })) return

    setError(null)
    try {
      await playApi.deleteWordPullPack(pack.public_id)
      setPacks((current) => current.filter((item) => item.public_id !== pack.public_id))
    } catch (deleteError: unknown) {
      setError(errorMessage(deleteError))
    }
  }

  return (
    <>
      <details className="studio-create-panel">
      <summary role="button"><Icon name="plus" />Buat paket baru</summary>
      <form className="studio-create" onSubmit={createPack}>
        <div className="studio-field">
          <label htmlFor="new-word-pull-name">Paket Word Pull baru</label>
          <input
            id="new-word-pull-name"
            value={newPack.name}
            onChange={(event) => setNewPack((current) => ({ ...current, name: event.target.value }))}
            placeholder="Contoh: Kosakata Benda di Kelas"
            maxLength={120}
          />
        </div>
        <div className="studio-field">
          <label htmlFor="new-word-pull-description">Deskripsi</label>
          <textarea
            id="new-word-pull-description"
            value={newPack.description}
            onChange={(event) => setNewPack((current) => ({ ...current, description: event.target.value }))}
            placeholder="Cocok untuk kelas 1–3, 20 gambar konkrit."
            maxLength={500}
          />
        </div>
        <button className="studio-button studio-button-primary" type="submit" disabled={creating}>
          {creating ? 'Membuat…' : 'Buat paket'}
        </button>
      </form>
      </details>

      <div className="studio-list-filters">
        <div className="studio-field">
          <label htmlFor="word-pull-search">Cari paket</label>
          <input
            id="word-pull-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nama atau deskripsi paket"
            maxLength={120}
          />
        </div>
        <div className="studio-field">
          <label htmlFor="word-pull-status">Status paket</label>
          <select id="word-pull-status" value={status} onChange={(event) => setStatus(event.target.value as StatusFilter)}>
            {STATUS_TABS.map((item) => <option key={item.id} value={item.id}>{item.id === 'all' ? 'Semua status' : item.label}</option>)}
          </select>
        </div>
      </div>

      {summary && (
        <p className="studio-pack-meta studio-summary">
          {summary.total} paket · {summary.draft} draf · {summary.published} terbit · {summary.archived} diarsipkan
        </p>
      )}

      {error && <p className="studio-error" role="alert">{error}</p>}
      {loading && <p className="studio-state" role="status">Memuat paket Word Pull…</p>}

      {!loading && packs.length === 0 && (
        <p className="studio-state">
          {status === 'all' && debouncedSearch === ''
            ? 'Belum ada paket. Buat paket Word Pull pertama kamu.'
            : 'Tidak ada paket yang cocok dengan filter ini.'}
        </p>
      )}

      <ul className="studio-pack-list">
        {packs.map((pack) => (
          <li key={pack.public_id} className="studio-pack-card">
            <div className="studio-pack-main">
              <span className={`studio-status studio-status-${pack.status}`}>
                {STATUS_LABEL[pack.status] ?? pack.status}
                {pack.source === 'system' ? ' · sistem' : ''}
              </span>
              <h3>{pack.name}</h3>
              <p className="studio-pack-slug">/{pack.slug}</p>
              {pack.description && <p className="studio-pack-description">{pack.description}</p>}
              <p className="studio-pack-meta">
                {pack.prompts_count} soal · {pack.active_prompt_count} aktif · {pack.visual_ready_count} siap visual
              </p>
              {!pack.readiness.ready && (
                <p className="studio-notice" role="status">
                  Belum siap terbit: {pack.readiness.issues[0] ?? 'lengkapi isi paket.'}
                </p>
              )}
            </div>
            <div className="studio-pack-actions">
              {pack.can_edit && (
                <button type="button" className="studio-button" onClick={() => onOpen(pack.public_id)}>
                  Buka editor
                </button>
              )}
              {pack.can_edit && pack.status === 'draft' && (
                <button
                  type="button"
                  className="studio-button studio-button-primary"
                  onClick={() => void runLifecycle(pack.public_id, 'publish')}
                >
                  Terbitkan
                </button>
              )}
              {pack.can_edit && pack.status === 'published' && (
                <button type="button" className="studio-button" onClick={() => void runLifecycle(pack.public_id, 'archive')}>
                  Arsipkan
                </button>
              )}
              {pack.can_edit && pack.status === 'archived' && (
                <button type="button" className="studio-button" onClick={() => void runLifecycle(pack.public_id, 'restore')}>
                  Pulihkan
                </button>
              )}
              {pack.can_delete && (
                <button
                  type="button"
                  className="studio-button studio-button-danger"
                  onClick={() => void removePack(pack)}
                >
                  Hapus
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
