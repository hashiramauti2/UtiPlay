import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function MatchQrCode({ matchId, pin }: { matchId: string; pin: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const joinUrl = `${window.location.origin}/?view=controller&online=1&match=${encodeURIComponent(matchId)}&pin=${encodeURIComponent(pin)}`

  useEffect(() => {
    let active = true
    void QRCode.toDataURL(joinUrl, { width: 220, margin: 1, color: { dark: '#171331', light: '#fff8dd' } })
      .then((value) => { if (active) setSrc(value) })
    return () => { active = false }
  }, [joinUrl])

  return <div className="match-qr"><div className="qr-frame">{src ? <img src={src} alt="QR code untuk bergabung ke match UtiPlay" /> : <span>Menyiapkan QR…</span>}</div><p>Scan untuk bergabung</p><code>{joinUrl}</code></div>
}

