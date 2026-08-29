import { useState } from 'react'

const FALLBACKS = ['🍎', '📚', '🦋', '☀️', '🚀', '🐈', '🐘', '🚲', '☂️', '🍌', '🪑', '🕒', '🐟', '🌸', '🎸', '🏠', '🌙', '✏️', '👟', '🌳']

export function OnlinePromptImage({ assetId, src, alt }: { assetId: string; src: string; alt: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const position = Number.parseInt(assetId.match(/(\d+)$/)?.[1] || '1', 10)
  const fallback = FALLBACKS[(position - 1) % FALLBACKS.length] || '✦'

  if (failedSrc === src) return <span className="online-prompt-fallback" role="img" aria-label={alt}>{fallback}</span>

  return <img className="online-prompt-image" src={src} alt={alt} onError={() => setFailedSrc(src)} />
}
