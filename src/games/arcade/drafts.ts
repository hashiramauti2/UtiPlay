import { validateArcadePack, type ArcadePack } from './engine'

const key = (owner: string) => `utiplay.arcade.drafts.v1.${owner}`
export function loadArcadeDrafts(owner: string): ArcadePack[] {
  const raw = localStorage.getItem(key(owner))
  if (!raw) return []
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data) || data.length > 30) throw new Error()
    return data.map(value => validateArcadePack(value))
  } catch { throw new Error('Draf Arcade di browser ini tidak dapat dibaca. Data lama tidak ditimpa.') }
}
export function saveArcadeDraft(owner: string, input: ArcadePack): ArcadePack {
  const pack = validateArcadePack(input)
  const drafts = loadArcadeDrafts(owner)
  const previous = drafts.find((item) => item.id === pack.id)
  const saved = { ...pack, revision: previous ? previous.revision + 1 : 1 }
  const next = [saved, ...drafts.filter((item) => item.id !== saved.id)]
  if (next.length > 30) throw new Error('Maksimal 30 draf lokal. Hapus draf yang tidak dipakai terlebih dahulu.')
  try { localStorage.setItem(key(owner), JSON.stringify(next)) }
  catch { throw new Error('Browser belum dapat menyimpan draf. Perubahanmu tetap ada di formulir; periksa ruang penyimpanan browser.') }
  return saved
}
export function deleteArcadeDraft(owner: string, id: string): void {
  localStorage.setItem(key(owner), JSON.stringify(loadArcadeDrafts(owner).filter((item) => item.id !== id)))
}
