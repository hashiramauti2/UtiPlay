export const MAX_IMAGE_BYTES = 750 * 1024

export function isStoredImagePath(value: string): boolean {
  return /^\/api\/v1\/utiplay\/arcade\/images\/[0-9A-HJKMNP-TV-Z]{26}$/.test(value)
}

export function isRuntimeImagePath(value: string): boolean {
  return /^\/api\/v1\/utiplay\/(?:arcade\/(?:runs\/[0-9A-HJKMNP-TV-Z]{26}\/image\/\d{1,2}|bank-sources\/image\/[0-9A-HJKMNP-TV-Z]{26})|rooms\/[0-9A-HJKMNP-TV-Z]{26}\/(?:image(?:\?round=\d+)?|media\/(?:[0-9]|[1-4][0-9])))$/.test(value)
}

export function resolveArcadeImageUrl(value?: string): string {
  if (!value) return ''
  if (isStoredImagePath(value) || isRuntimeImagePath(value)) {
    const base = (import.meta.env?.VITE_PLAY_API_BASE_URL || 'http://127.0.0.1:8010').replace(/\/$/, '')
    return base + value
  }
  return value
}

export function arcadeImageAttributes(source: string, retry?: string) {
  const src = resolveArcadeImageUrl(source)
  if (!isStoredImagePath(source) && !isRuntimeImagePath(source)) return { src }
  const separator = src.includes('?') ? '&' : '?'
  // Send the API session cookie and Origin even when the browser omits Referer.
  return {
    crossOrigin: 'use-credentials' as const,
    src: retry ? src + separator + 'retry=' + encodeURIComponent(retry) : src,
  }
}
