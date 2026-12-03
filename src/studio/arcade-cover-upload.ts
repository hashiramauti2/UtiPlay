const COVER_FORMATS = ['image/png', 'image/jpeg', 'image/webp']
const COVER_TARGET_BYTES = 200 * 1024
const SERVER_MAX_EDGE = 4096
const COMPRESSED_MAX_EDGE = 1600
const WEBP_QUALITIES = [0.86, 0.74]
const PREPARE_ERROR = 'Cover belum bisa disiapkan di browser ini. Coba pilih gambar lain.'

async function compressCover(image: HTMLImageElement, longestEdge: number, signal: AbortSignal): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error(PREPARE_ERROR)

  for (let edge = Math.min(COMPRESSED_MAX_EDGE, longestEdge); edge >= 1; edge = Math.floor(edge * 0.75)) {
    signal.throwIfAborted()
    const scale = edge / longestEdge
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    for (const quality of WEBP_QUALITIES) {
      signal.throwIfAborted()
      const encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality))
      if (!encoded) throw new Error(PREPARE_ERROR)
      if (encoded.size <= COVER_TARGET_BYTES) return encoded
      // Browsers that cannot encode WebP return PNG, whose size is unaffected by quality.
      if (encoded.type !== 'image/webp') break
    }
  }
  throw new Error(PREPARE_ERROR)
}

export async function prepareArcadeCover(file: File, signal: AbortSignal): Promise<string> {
  if (!COVER_FORMATS.includes(file.type)) throw new Error('Pilih cover berformat PNG, JPG, atau WebP.')

  const source = URL.createObjectURL(file)
  const image = new Image()
  const stopDecoding = () => image.removeAttribute('src')
  signal.addEventListener('abort', stopDecoding, { once: true })
  try {
    signal.throwIfAborted()
    image.src = source
    try { await image.decode() } catch { throw new Error('Berkas cover tidak bisa dibaca. Coba pilih gambar lain.') }
    signal.throwIfAborted()

    const longestEdge = Math.max(image.naturalWidth, image.naturalHeight)
    const prepared = file.size <= COVER_TARGET_BYTES && longestEdge <= SERVER_MAX_EDGE
      ? file
      : await compressCover(image, longestEdge, signal)
    signal.throwIfAborted()

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error(PREPARE_ERROR))
      reader.readAsDataURL(prepared)
    })
  } finally {
    signal.removeEventListener('abort', stopDecoding)
    URL.revokeObjectURL(source)
  }
}
