export const ARCADE_COVERS = [
  { id: 'camera', label: 'Kamera', tone: 'pink' },
  { id: 'controller', label: 'Gamepad', tone: 'blue' },
  { id: 'calculator', label: 'Kalkulator', tone: 'amber' },
  { id: 'cards', label: 'Kartu kata', tone: 'mint' },
] as const

export type ArcadeCoverPreset = typeof ARCADE_COVERS[number]['id']
export type ArcadeCover = { preset: ArcadeCoverPreset; image?: string | null }

export function defaultArcadeCover(id: string): ArcadeCover {
  const index = Array.from(id).reduce((total, letter) => total + letter.codePointAt(0)!, 0) % ARCADE_COVERS.length
  return { preset: ARCADE_COVERS[index].id }
}

export function coverStyle(cover?: ArcadeCover | null, index = 0) {
  return ARCADE_COVERS.find((item) => item.id === cover?.preset) ?? ARCADE_COVERS[index % ARCADE_COVERS.length]
}

export function validateArcadeCover(value: unknown): ArcadeCover | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || !('preset' in value) || !ARCADE_COVERS.some((item) => item.id === value.preset)) throw new Error('Pilih ilustrasi cover yang tersedia.')
  const image = 'image' in value ? value.image : undefined
  if (image !== undefined && image !== null) {
    if (typeof image !== 'string' || image.length > 1_050_000 || !(/^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https?:\/\/[^\s]+)$/.test(image))) throw new Error('Pilih cover PNG, JPG, atau WebP maksimal 750 KB.')
    if (!image.startsWith('data:')) {
      const url = new URL(image)
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || (import.meta.env.DEV && url.hostname.endsWith('.test'))
      if (url.username || url.password || (url.protocol !== 'https:' && !local)) throw new Error('Alamat cover tidak valid.')
    }
  }
  return { preset: value.preset as ArcadeCoverPreset, ...(image ? { image } : {}) }
}
