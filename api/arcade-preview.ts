import process from 'node:process'

type CatalogPackPreview = {
  id: string
  short_code?: string | null
  title: string
  description?: string | null
  subject?: string | null
  questions_count?: number
  cover?: { preset?: string; image?: string | null } | null
  flow?: { mode?: 'sprint' | 'staged' | 'learn' } | null
}

const DEFAULT_API_BASE = 'https://api-utiplay.utiverse.app'
const DEFAULT_TITLE = 'UtiPlay — Learning Arcade untuk Kelas'
const DEFAULT_DESCRIPTION = 'Belajar seru. Main bersama. Jelajahi UtiPlay Arcade, Duel Rasi: Word Pull, dan Pick A Side untuk kelas yang lebih hidup.'
const SAFE_CODE = /^[a-z0-9_-]{1,64}$/i
const MODE_LABELS: Record<string, string> = {
  sprint: 'Sprint',
  staged: 'Bertahap',
  learn: 'Latihan',
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function resolveOrigin(request: Request): string {
  const url = new URL(request.url)
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || request.headers.get('host')?.trim() || url.host
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwardedProto || url.protocol.replace(/:$/, '') || 'https'
  return `${proto}://${host}`
}

function resolveImage(image: string | null | undefined, origin: string, apiBase: string): string {
  const fallback = `${origin}/assets/brand/pwa-512.png`
  if (!image) return fallback
  try {
    const resolved = image.startsWith('http://') || image.startsWith('https://')
      ? new URL(image)
      : new URL(image, apiBase)
    return resolved.protocol === 'https:' || resolved.protocol === 'http:' ? resolved.href : fallback
  } catch {
    return fallback
  }
}

function buildDescription(pack: CatalogPackPreview): string {
  const parts: string[] = []
  if (pack.subject) parts.push(pack.subject)
  if (typeof pack.questions_count === 'number' && pack.questions_count > 0) parts.push(`${pack.questions_count} soal`)
  parts.push(MODE_LABELS[pack.flow?.mode ?? 'learn'] ?? 'Latihan')
  const meta = parts.join(' · ')
  const summary = pack.description?.trim()
  const combined = summary ? `${meta} — ${summary}` : `${meta} di UtiPlay Arcade.`
  return combined.length > 200 ? `${combined.slice(0, 197).trimEnd()}…` : combined
}

function renderHtml(meta: { title: string; description: string; image: string; url: string; redirectPath: string }): string {
  const title = escapeHtml(meta.title)
  const description = escapeHtml(meta.description)
  const image = escapeHtml(meta.image)
  const url = escapeHtml(meta.url)
  const redirectPath = escapeHtml(meta.redirectPath)

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="UtiPlay" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:url" content="${url}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
    <meta http-equiv="refresh" content="0;url=${redirectPath}" />
  </head>
  <body>
    <p><a href="${redirectPath}">${title}</a></p>
  </body>
</html>`
}

export default {
  async fetch(request: Request): Promise<Response> {
    const requestUrl = new URL(request.url)
    const origin = resolveOrigin(request)
    const apiBase = (process.env.VITE_PLAY_API_BASE_URL || DEFAULT_API_BASE).replace(/\/+$/, '')
    const rawCode = (requestUrl.searchParams.get('code') ?? requestUrl.searchParams.get('pack') ?? '').trim()

    let title = DEFAULT_TITLE
    let description = DEFAULT_DESCRIPTION
    let image = `${origin}/assets/brand/pwa-512.png`
    let path = '/?game=arcade&view=play'

    if (SAFE_CODE.test(rawCode)) {
      const normalized = rawCode.toLowerCase()
      path = rawCode.length <= 16 ? `/a/${encodeURIComponent(normalized)}` : `/?game=arcade&view=play&pack=${encodeURIComponent(rawCode)}`
      try {
        const upstream = await fetch(`${apiBase}/api/v1/utiplay/arcade/catalog/${encodeURIComponent(rawCode)}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(3500),
        })
        if (upstream.ok) {
          const payload = (await upstream.json()) as { data?: CatalogPackPreview }
          const pack = payload.data
          if (pack?.title) {
            const canonicalCode = pack.short_code?.trim().toLowerCase()
            path = canonicalCode ? `/a/${encodeURIComponent(canonicalCode)}` : `/?game=arcade&view=play&pack=${encodeURIComponent(pack.id)}`
            title = `${pack.title} — UtiPlay Arcade`
            description = buildDescription(pack)
            image = resolveImage(pack.cover?.image, origin, apiBase)
          }
        }
      } catch {
        // Keep generic UtiPlay metadata if the upstream catalog is unreachable or times out.
      }
    }

    const html = renderHtml({
      title,
      description,
      image,
      url: `${origin}${path}`,
      redirectPath: path,
    })

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
        Vary: 'User-Agent',
      },
    })
  },
}
