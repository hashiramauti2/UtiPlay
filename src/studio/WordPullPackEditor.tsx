import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  playApi,
  PlayApiError,
  type WordPullPack,
  type WordPullPreset,
  type WordPullPrompt,
  type WordPullPromptInput,
} from '../services/play-api'

type Props = {
  packId: string
  onChanged: (pack: WordPullPack) => void
  onExit: () => void
}

type PromptDraft = {
  asset_source: 'builtin' | 'upload'
  preset_key: string
  alt_text: string
  canonical_answer: string
  aliases: string
  category: string
  difficulty: number
  is_active: boolean
}

const EMPTY_PROMPT: PromptDraft = {
  asset_source: 'builtin',
  preset_key: '',
  alt_text: '',
  canonical_answer: '',
  aliases: '',
  category: '',
  difficulty: 1,
  is_active: true,
}

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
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

function splitAliases(value: string): string[] {
  return value.split(',').map((alias) => alias.trim()).filter((alias) => alias !== '')
}

export function WordPullPackEditor({ packId, onChanged, onExit }: Props) {
  const notifyChange = useRef(onChanged)
  notifyChange.current = onChanged

  const [pack, setPack] = useState<WordPullPack | null>(null)
  const [presets, setPresets] = useState<WordPullPreset[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [metaDirty, setMetaDirty] = useState(false)
  const [promptDirty, setPromptDirty] = useState(false)
  const [meta, setMeta] = useState({ name: '', description: '' })
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null)
  const [draft, setDraft] = useState<PromptDraft>(EMPTY_PROMPT)
  const [upload, setUpload] = useState<File | null>(null)

  const load = useCallback(async (preserveDraft = false) => {
    setLoading(true)
    setError(null)
    try {
      const [loadedPack, loadedPresets] = await Promise.all([
        playApi.wordPullPack(packId),
        playApi.wordPullPresets(),
      ])
      setPack(loadedPack)
      setPresets(loadedPresets)
      if (!preserveDraft) {
        setMeta({ name: loadedPack.name, description: loadedPack.description ?? '' })
        setMetaDirty(false)
      }
      notifyChange.current(loadedPack)
    } catch (loadError: unknown) {
      setError(errorMessage(loadError))
    } finally {
      setLoading(false)
    }
  }, [packId])

  useEffect(() => {
    void load()
  }, [load])

  const hasUnsavedChanges = metaDirty || promptDirty

  useEffect(() => {
    if (!hasUnsavedChanges) return

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }

    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [hasUnsavedChanges])

  const exitEditor = () => {
    if (!hasUnsavedChanges || window.confirm('Ada perubahan yang belum disimpan. Tetap keluar dari editor?')) {
      onExit()
    }
  }

  const applyPack = (updated: WordPullPack) => {
    setPack(updated)
    notifyChange.current(updated)
  }

  const saveMetadata = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await playApi.updateWordPullPack(packId, {
        name: meta.name,
        description: meta.description.trim() === '' ? null : meta.description,
      })
      applyPack(updated)
      setMetaDirty(false)
      setNotice('Metadata paket tersimpan.')
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const promptPayload = (): WordPullPromptInput => ({
    asset_source: draft.asset_source,
    preset_key: draft.asset_source === 'builtin' ? draft.preset_key : undefined,
    alt_text: draft.alt_text.trim(),
    canonical_answer: draft.canonical_answer.trim(),
    accepted_aliases: splitAliases(draft.aliases),
    category: draft.category.trim() === '' ? null : draft.category.trim(),
    difficulty: draft.difficulty,
    is_active: draft.is_active,
    upload: upload ?? undefined,
  })

  const submitPrompt = async (event: FormEvent) => {
    event.preventDefault()

    const editing = pack?.prompts?.find((item) => item.public_id === editingPromptId) ?? null

    if (draft.asset_source === 'builtin' && draft.preset_key === '') {
      setError('Pilih gambar preset terlebih dahulu.')
      return
    }

    if (draft.asset_source === 'upload' && !upload
      && !(editing?.asset_source === 'upload' && editing.asset_reference)) {
      setError('Pilih file gambar (jpg, png, atau webp) untuk diunggah.')
      return
    }

    if (draft.alt_text.trim().length < 3) {
      setError('Teks alternatif minimal 3 karakter.')
      return
    }

    if (draft.canonical_answer.trim() === '') {
      setError('Jawaban utama wajib diisi.')
      return
    }

    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      if (editingPromptId) {
        await playApi.updateWordPullPrompt(packId, editingPromptId, promptPayload())
      } else {
        await playApi.createWordPullPrompt(packId, promptPayload())
      }
      setEditingPromptId(null)
      setDraft(EMPTY_PROMPT)
      setUpload(null)
      setPromptDirty(false)
      setNotice(editingPromptId ? 'Soal diperbarui.' : 'Soal ditambahkan ke paket.')
      await load(true)
    } catch (saveError: unknown) {
      setError(errorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (prompt: WordPullPrompt) => {
    setEditingPromptId(prompt.public_id)
    setDraft({
      asset_source: prompt.asset_source,
      preset_key: prompt.asset_source === 'builtin' ? prompt.asset_reference ?? '' : '',
      alt_text: prompt.alt_text,
      canonical_answer: prompt.canonical_answer,
      aliases: prompt.accepted_aliases.join(', '),
      category: prompt.category ?? '',
      difficulty: prompt.difficulty,
      is_active: prompt.is_active,
    })
    setUpload(null)
    setPromptDirty(false)
    setNotice(null)
    setError(null)
  }

  const cancelEdit = () => {
    setEditingPromptId(null)
    setDraft(EMPTY_PROMPT)
    setUpload(null)
    setPromptDirty(false)
  }

  const removePrompt = async (promptId: string) => {
    setError(null)
    setNotice(null)
    try {
      await playApi.deleteWordPullPrompt(packId, promptId)
      if (editingPromptId === promptId) cancelEdit()
      setNotice('Soal dihapus dari paket.')
      await load(true)
    } catch (deleteError: unknown) {
      setError(errorMessage(deleteError))
    }
  }

  const movePrompt = async (index: number, direction: -1 | 1) => {
    const prompts = [...(pack?.prompts ?? [])]
    const target = index + direction
    if (target < 0 || target >= prompts.length) return

    const swapped = [...prompts]
    const current = swapped[index]
    const other = swapped[target]
    if (!current || !other) return
    swapped[index] = other
    swapped[target] = current

    setError(null)
    try {
      const ordered = await playApi.reorderWordPullPrompts(packId, swapped.map((item) => item.public_id))
      if (pack) applyPack({ ...pack, prompts: ordered })
      setNotice('Urutan soal diperbarui.')
    } catch (reorderError: unknown) {
      setError(errorMessage(reorderError))
    }
  }

  const togglePrompt = async (prompt: WordPullPrompt) => {
    setError(null)
    setNotice(null)
    try {
      await playApi.updateWordPullPrompt(packId, prompt.public_id, {
        asset_source: prompt.asset_source,
        preset_key: prompt.asset_source === 'builtin' ? prompt.asset_reference ?? undefined : undefined,
        alt_text: prompt.alt_text,
        canonical_answer: prompt.canonical_answer,
        accepted_aliases: prompt.accepted_aliases,
        category: prompt.category,
        difficulty: prompt.difficulty,
        is_active: !prompt.is_active,
      })
      setNotice(prompt.is_active ? 'Soal dinonaktifkan.' : 'Soal diaktifkan kembali.')
      await load(true)
    } catch (toggleError: unknown) {
      setError(errorMessage(toggleError))
    }
  }

  const runLifecycle = async (action: 'publish' | 'archive' | 'restore') => {
    setError(null)
    setNotice(null)
    try {
      const updated = await playApi.wordPullLifecycle(packId, action)
      applyPack(updated)
      setNotice(action === 'publish'
        ? 'Paket diterbitkan dan siap dipakai di UtiPlay.'
        : action === 'archive'
          ? 'Paket diarsipkan.'
          : 'Paket dipulihkan sebagai draft.')
    } catch (lifecycleError: unknown) {
      setError(errorMessage(lifecycleError))
    }
  }

  const removePack = async () => {
    if (!pack) return
    if (!window.confirm(`Hapus permanen paket "${pack.name}"? Tindakan ini tidak bisa dibatalkan.`)) return

    setError(null)
    try {
      await playApi.deleteWordPullPack(packId)
      onExit()
    } catch (deleteError: unknown) {
      setError(errorMessage(deleteError))
    }
  }

  if (loading && !pack) return <p className="studio-state" role="status">Memuat editor Word Pull…</p>
  if (!pack) return <p className="studio-error" role="alert">{error ?? 'Paket tidak ditemukan.'}</p>

  const prompts = pack.prompts ?? []
  const archived = pack.status === 'archived'
  const ready = pack.readiness.ready

  if (!pack.can_edit) {
    return (
      <section className="studio-editor" aria-label={`Detail paket ${pack.name}`}>
        <div className="studio-editor-head">
          <button type="button" className="studio-button" onClick={onExit}>← Kembali</button>
          <div>
            <span className={`studio-status studio-status-${pack.status}`}>{STATUS_LABEL[pack.status] ?? pack.status}</span>
            <h2>{pack.name}</h2>
            <p className="studio-pack-slug">/{pack.slug} · paket sistem</p>
          </div>
        </div>
        <p className="studio-notice">Mode baca saja. Paket sistem hanya bisa dikelola oleh admin UtiPlay.</p>
        <ol className="studio-prompt-list">
          {prompts.map((item, index) => (
            <li key={item.public_id} className="studio-prompt-card">
              <img className="studio-prompt-thumb" src={item.image_url} alt={item.alt_text} loading="lazy" />
              <div className="studio-prompt-body">
                <span className="studio-prompt-position">{index + 1}</span>
                <p className="studio-prompt-alt">{item.alt_text}</p>
                <p className="studio-pack-meta">{item.asset_source === 'builtin' ? 'Preset' : 'Unggahan'}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  return (
    <section className="studio-editor" aria-label={`Editor paket ${pack.name}`}>
      <div className="studio-editor-head">
        <button type="button" className="studio-button" onClick={exitEditor}>← Kembali</button>
        <div>
          <span className={`studio-status studio-status-${pack.status}`}>{STATUS_LABEL[pack.status] ?? pack.status}</span>
          <h2>{pack.name}</h2>
          <p className="studio-pack-slug">/{pack.slug}</p>
        </div>
        <div className="studio-editor-actions">
          {pack.status === 'draft' && (
            <button type="button" className="studio-button studio-button-primary" disabled={saving}
              onClick={() => void runLifecycle('publish')}>
              Terbitkan
            </button>
          )}
          {pack.status === 'published' && (
            <button type="button" className="studio-button" disabled={saving}
              onClick={() => void runLifecycle('archive')}>
              Arsipkan
            </button>
          )}
          {pack.status === 'archived' && (
            <button type="button" className="studio-button" disabled={saving}
              onClick={() => void runLifecycle('restore')}>
              Pulihkan
            </button>
          )}
          {pack.can_delete && (
            <button type="button" className="studio-button studio-button-danger" disabled={saving}
              onClick={() => void removePack()}>
              Hapus paket
            </button>
          )}
        </div>
      </div>

      {error && <p className="studio-error" role="alert">{error}</p>}
      {notice && <p className="studio-notice" role="status">{notice}</p>}
      {archived && <p className="studio-notice" role="status">Paket diarsipkan. Pulihkan dulu untuk mengedit isinya.</p>}

      <div className={ready ? 'studio-notice' : 'studio-error'} role="status">
        <strong>
          {ready
            ? `Siap terbit: ${pack.active_prompt_count} prompt aktif, ${pack.visual_ready_count} siap visual.`
            : `Belum siap terbit (${pack.readiness.issues.length} masalah).`}
        </strong>
        {!ready && (
          <ul className="studio-issue-list">
            {pack.readiness.issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        )}
      </div>

      <form className="studio-form" onSubmit={saveMetadata}>
        <h3>Metadata</h3>
        <div className="studio-field">
          <label htmlFor="wp-pack-name">Nama paket</label>
          <input id="wp-pack-name" value={meta.name} maxLength={120} disabled={archived || saving}
            onChange={(event) => { setMeta((current) => ({ ...current, name: event.target.value })); setMetaDirty(true) }} />
        </div>
        <div className="studio-field">
          <label htmlFor="wp-pack-description">Deskripsi</label>
          <textarea id="wp-pack-description" value={meta.description} maxLength={500} disabled={archived || saving}
            onChange={(event) => { setMeta((current) => ({ ...current, description: event.target.value })); setMetaDirty(true) }} />
        </div>
        <div className="studio-form-actions">
          <button className="studio-button studio-button-primary" type="submit" disabled={saving || archived}>
            {saving ? 'Menyimpan…' : 'Simpan metadata'}
          </button>
        </div>
      </form>

      <form className="studio-form" onSubmit={submitPrompt}>
        <h3>{editingPromptId ? 'Edit soal' : 'Tambah soal'}</h3>

        <fieldset className="studio-field">
          <legend>Sumber gambar</legend>
          <label>
            <input
              type="radio"
              name="asset-source"
              value="builtin"
              checked={draft.asset_source === 'builtin'}
              disabled={archived || saving}
              onChange={() => { setDraft((current) => ({ ...current, asset_source: 'builtin' })); setPromptDirty(true) }}
            />{' '}
            Preset gambar Word Pull
          </label>
          <label>
            <input
              type="radio"
              name="asset-source"
              value="upload"
              checked={draft.asset_source === 'upload'}
              disabled={archived || saving}
              onChange={() => { setDraft((current) => ({ ...current, asset_source: 'upload' })); setPromptDirty(true) }}
            />{' '}
            Unggah gambar sendiri
          </label>
        </fieldset>

        {draft.asset_source === 'builtin' && (
          <div className="studio-field">
            <span className="studio-field-label">Pilih gambar preset</span>
            <div className="studio-preset-grid" role="listbox" aria-label="Preset gambar Word Pull">
              {presets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  role="option"
                  aria-selected={draft.preset_key === preset.key}
                  className={draft.preset_key === preset.key ? 'studio-preset-option is-selected' : 'studio-preset-option'}
                  disabled={archived || saving}
                  onClick={() => { setDraft((current) => ({ ...current, preset_key: preset.key })); setPromptDirty(true) }}
                >
                  <img src={preset.url} alt={`Preset ${preset.key}`} loading="lazy" />
                  <span>{preset.key}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {draft.asset_source === 'upload' && (
          <div className="studio-field">
            <label htmlFor="wp-prompt-upload">File gambar (jpg/png/webp, maks 3 MB, sisi minimal 320 px)</label>
            <input
              id="wp-prompt-upload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={archived || saving}
              onChange={(event) => { setUpload(event.target.files?.[0] ?? null); setPromptDirty(true) }}
            />
            {upload && <p className="studio-pack-meta">File dipilih: {upload.name}</p>}
          </div>
        )}

        <div className="studio-field">
          <label htmlFor="wp-alt-text">Teks alternatif (untuk aksesibilitas)</label>
          <input id="wp-alt-text" value={draft.alt_text} maxLength={240} disabled={archived || saving}
            placeholder="Contoh: Apel merah di atas meja"
            onChange={(event) => { setDraft((current) => ({ ...current, alt_text: event.target.value })); setPromptDirty(true) }} />
        </div>

        <div className="studio-field-row">
          <div className="studio-field">
            <label htmlFor="wp-canonical-answer">Jawaban utama</label>
            <input id="wp-canonical-answer" value={draft.canonical_answer} maxLength={120} disabled={archived || saving}
              placeholder="Contoh: apel"
              onChange={(event) => { setDraft((current) => ({ ...current, canonical_answer: event.target.value })); setPromptDirty(true) }} />
          </div>
          <div className="studio-field">
            <label htmlFor="wp-aliases">Jawaban lain (pisahkan dengan koma)</label>
            <input id="wp-aliases" value={draft.aliases} maxLength={500} disabled={archived || saving}
              placeholder="Contoh: apel merah, apple"
              onChange={(event) => { setDraft((current) => ({ ...current, aliases: event.target.value })); setPromptDirty(true) }} />
          </div>
        </div>

        <div className="studio-field-row">
          <div className="studio-field">
            <label htmlFor="wp-category">Kategori</label>
            <input id="wp-category" value={draft.category} maxLength={64} disabled={archived || saving}
              placeholder="Contoh: buah"
              onChange={(event) => { setDraft((current) => ({ ...current, category: event.target.value })); setPromptDirty(true) }} />
          </div>
          <div className="studio-field">
            <label htmlFor="wp-difficulty">Tingkat kesulitan</label>
            <select id="wp-difficulty" value={draft.difficulty} disabled={archived || saving}
              onChange={(event) => { setDraft((current) => ({ ...current, difficulty: Number(event.target.value) })); setPromptDirty(true) }}>
              <option value={1}>Mudah</option>
              <option value={2}>Sedang</option>
              <option value={3}>Sulit</option>
            </select>
          </div>
        </div>

        <div className="studio-field">
          <label>
            <input
              type="checkbox"
              checked={draft.is_active}
              disabled={archived || saving}
              onChange={(event) => { setDraft((current) => ({ ...current, is_active: event.target.checked })); setPromptDirty(true) }}
            />{' '}
            Prompt aktif (ikut dipakai saat match)
          </label>
        </div>

        <div className="studio-form-actions">
          <button className="studio-button studio-button-primary" type="submit" disabled={saving || archived}>
            {saving ? 'Menyimpan…' : editingPromptId ? 'Simpan soal' : 'Tambah soal'}
          </button>
          {editingPromptId && (
            <button className="studio-button" type="button" disabled={saving} onClick={cancelEdit}>Batal</button>
          )}
        </div>
      </form>

      <ol className="studio-prompt-list">
        {prompts.map((item, index) => (
          <li key={item.public_id} className="studio-prompt-card">
            <img className="studio-prompt-thumb" src={item.image_url} alt={item.alt_text} loading="lazy" />
            <div className="studio-prompt-body">
              <div className="studio-question-head">
                <span className="studio-question-position">{index + 1}</span>
                <strong>{item.alt_text}</strong>
                {!item.is_active && <span className="studio-status studio-status-archived">Nonaktif</span>}
              </div>
              <p className="studio-pack-meta">
                Jawaban: {item.canonical_answer}
                {item.accepted_aliases.length > 0 ? ` · alternatif: ${item.accepted_aliases.join(', ')}` : ''}
              </p>
              <p className="studio-pack-meta">
                {item.asset_source === 'builtin' ? 'Preset' : 'Unggahan'} · {item.category ?? 'tanpa kategori'} · posisi {item.position ?? index + 1}
              </p>
              <div className="studio-question-actions">
                <button type="button" className="studio-button" disabled={archived || index === 0 || saving}
                  onClick={() => void movePrompt(index, -1)}>Naik</button>
                <button type="button" className="studio-button" disabled={archived || index === prompts.length - 1 || saving}
                  onClick={() => void movePrompt(index, 1)}>Turun</button>
                <button type="button" className="studio-button" disabled={archived || saving}
                  onClick={() => startEdit(item)}>Edit</button>
                <button type="button" className="studio-button" disabled={archived || saving}
                  onClick={() => void togglePrompt(item)}>
                  {item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button type="button" className="studio-button studio-button-danger" disabled={archived || saving}
                  onClick={() => void removePrompt(item.public_id)}>Hapus</button>
              </div>
            </div>
          </li>
        ))}
        {prompts.length === 0 && <p className="studio-state">Belum ada soal pada paket ini.</p>}
      </ol>
    </section>
  )
}
