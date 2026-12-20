export const SAMPLE_AUDIO_URL = '/assets/audio/arcade/three-notes.wav'
export const MAX_AUDIO_BYTES = 750 * 1024
const audioData = /^data:audio\/(mpeg|wav|ogg|mp4);base64,([A-Za-z0-9+/]+={0,2})$/
export function isStoredAudioPath(value: string): boolean {
  return /^\/api\/v1\/utiplay\/arcade\/audio\/[0-9A-HJKMNP-TV-Z]{26}$/.test(value)
}
export function isRunAudioPath(value: string): boolean {
  return /^\/api\/v1\/utiplay\/(?:arcade\/runs\/[0-9A-HJKMNP-TV-Z]{26}\/audio\/\d{1,2}|rooms\/[0-9A-HJKMNP-TV-Z]{26}\/(?:media\/(?:[0-9]|[1-4][0-9])|audio\?round=(?:[0-9]|[1-4][0-9])))$/.test(value)
}

export function runAudioUrl(path: string): string {
  if (!isRunAudioPath(path) && !isStoredAudioPath(path)) throw new Error('Alamat audio putaran tidak valid.')
  return (import.meta.env.VITE_PLAY_API_BASE_URL || 'http://127.0.0.1:8010').replace(/\/$/, '') + path
}

export function validAudioSource(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (value === SAMPLE_AUDIO_URL) return true
  if (isStoredAudioPath(value)) return true
  if (value.length > 1_025_000) return false
  const match = audioData.exec(value)
  if (!match || match[2].length % 4 !== 0) return false
  const size = match[2].length / 4 * 3 - (match[2].endsWith('==') ? 2 : match[2].endsWith('=') ? 1 : 0)
  return size > 0 && size <= MAX_AUDIO_BYTES
}

export function audioBlob(source: string): Blob {
  if (!validAudioSource(source)) throw new Error('Audio tidak valid.')
  const match = audioData.exec(source)
  if (!match) throw new Error('Sumber ini bukan unggahan audio.')
  const bytes = Uint8Array.from(atob(match[2]), (character) => character.charCodeAt(0))
  return new Blob([bytes], { type: 'audio/' + match[1] })
}

export async function readAudioFile(file: File): Promise<string> {
  const mime = ({ 'audio/mp3': 'audio/mpeg', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/x-m4a': 'audio/mp4' } as Record<string, string>)[file.type] ?? file.type
  if (!['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4'].includes(mime) || file.size === 0 || file.size > MAX_AUDIO_BYTES) throw new Error('Pilih MP3, WAV, OGG, atau M4A maksimal 750 KB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  const source = `data:${mime};base64,${btoa(binary)}`
  const url = URL.createObjectURL(audioBlob(source))
  const probe = new Audio()
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => finish(new Error('Audio belum dapat dibaca. Coba berkas lain.')), 10_000)
      const finish = (error?: Error) => { window.clearTimeout(timeout); probe.onloadedmetadata = null; probe.onerror = null; if (error) reject(error); else resolve() }
      probe.onloadedmetadata = () => finish(Number.isFinite(probe.duration) && probe.duration > 0 ? undefined : new Error('Durasi audio tidak dapat dibaca.'))
      probe.onerror = () => finish(new Error('Berkas tidak dapat diputar oleh browser. Pilih MP3, WAV, OGG, atau M4A yang valid.'))
      probe.preload = 'metadata'
      probe.src = url
    })
    return source
  } finally { probe.pause(); probe.removeAttribute('src'); probe.load(); URL.revokeObjectURL(url) }
}
