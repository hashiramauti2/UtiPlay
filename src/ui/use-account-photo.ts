import { useEffect, useState } from 'react'
import { PLAY_API_BASE_URL } from '../services/play-api'

// Fetch once for the header and player card. Provider photos stay behind the API session.
export function useAccountPhoto(avatarUrl?: string | null): string | null {
  const [photo, setPhoto] = useState<{ source: string; url: string } | null>(null)

  useEffect(() => {
    if (!avatarUrl || !/^\/api\/v1\/auth\/avatar(?:\?v=[a-zA-Z0-9-]+)?$/.test(avatarUrl)) return
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)
    let active = true
    let objectUrl: string | null = null

    void fetch(`${PLAY_API_BASE_URL}${avatarUrl}`, {
      credentials: 'include', cache: 'no-store', signal: controller.signal,
      headers: { Accept: 'image/jpeg', 'X-Requested-With': 'XMLHttpRequest' },
    }).then(async (response) => {
      if (!response.ok || response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') return
      const blob = await response.blob()
      if (!active || blob.size === 0 || blob.size > 1048576) return
      objectUrl = URL.createObjectURL(blob)
      setPhoto({ source: avatarUrl, url: objectUrl })
    }).catch(() => { /* The game avatar stays visible when the provider photo is unavailable. */ })
      .finally(() => window.clearTimeout(timeout))

    return () => {
      active = false
      controller.abort()
      window.clearTimeout(timeout)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [avatarUrl])

  return photo?.source === avatarUrl ? photo?.url ?? null : null
}
