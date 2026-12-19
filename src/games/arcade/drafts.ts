import { validateArcadePack } from './engine'
import type { ArcadePackSave } from '../../services/arcade-api'

type SavedDraft = ArcadePackSave & { archived_at?: string }

const key = (owner: string) => `utiplay.arcade.drafts.v1.${owner}`
export function loadArcadeDrafts(owner: string): SavedDraft[] {
  const raw = localStorage.getItem(key(owner))
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data) || data.length > 30) throw new Error()
    return data.map(value => ({
      ...validateArcadePack(value, true),
      ...(typeof value.subject === 'string' ? { subject: value.subject } : {}),
      ...(Array.isArray(value.archived_questions) ? { archived_questions: value.archived_questions } : {}),
      ...(typeof value.archived_at === 'string' ? { archived_at: value.archived_at } : {}),
    }))
  } catch { throw new Error('Draf Arcade di browser ini tidak dapat dibaca. Data lama tidak ditimpa.') }
}
export function saveArcadeDraft(owner: string, input: ArcadePackSave): SavedDraft {
  const pack = validateArcadePack(input, input.archived_questions !== undefined)
  const drafts = loadArcadeDrafts(owner)
  const previous = drafts.find((item) => item.id === pack.id)
  if (previous?.archived_at) throw new Error('Pulihkan draf dari Arsip sebelum mengeditnya.')
  const saved = { ...pack, ...(typeof input.subject === 'string' ? { subject: input.subject } : {}), ...(input.archived_questions?.length ? { archived_questions: input.archived_questions } : {}), revision: previous ? previous.revision + 1 : 1 }
  const next = [saved, ...drafts.filter((item) => item.id !== saved.id)]
  if (next.length > 30) throw new Error('Maksimal 30 draf lokal. Hapus draf yang tidak dipakai terlebih dahulu.')
  try { localStorage.setItem(key(owner), JSON.stringify(next)) }
  catch { throw new Error('Browser belum dapat menyimpan draf. Perubahanmu tetap ada di formulir; periksa ruang penyimpanan browser.') }
  return saved
}
export function setArcadeDraftArchive(owner: string, id: string, archived: boolean): void {
  const drafts = loadArcadeDrafts(owner)
  if (!drafts.some(draft => draft.id === id)) throw new Error('Draf tidak ditemukan di browser ini.')
  localStorage.setItem(key(owner), JSON.stringify(drafts.map(draft => draft.id === id
    ? { ...draft, archived_at: archived ? new Date().toISOString() : undefined }
    : draft)))
}

export function deleteArcadeDraft(owner: string, id: string): void {
  localStorage.setItem(key(owner), JSON.stringify(loadArcadeDrafts(owner).filter((item) => item.id !== id)))
}
