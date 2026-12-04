/** One participant entrance for PIN links and host QR codes. */
export function roomJoinPath(pin = '') {
  const normalized = pin.replace(/\s+/g, '').toUpperCase()
  return '/join' + (normalized ? '?pin=' + encodeURIComponent(normalized) : '')
}

export type ScannedRoom = { kind: 'pin'; pin: string } | { kind: 'controller'; path: string }

export function scannedRoom(value: string, origin: string): ScannedRoom | null {
  const raw = value.trim()
  if (/^[BLT]\d{6}$/i.test(raw)) return { kind: 'pin', pin: raw.toUpperCase() }

  let url: URL
  try { url = new URL(raw) } catch { return null }
  if (url.origin !== origin || url.username || url.password) return null

  const pin = url.searchParams.get('pin') ?? ''
  const match = url.searchParams.get('match') ?? ''
  const wordPull = url.pathname === '/' && url.searchParams.get('view') === 'controller' && url.searchParams.get('online') === '1'
  if (wordPull && /^\d{6}$/.test(pin) && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(match)) {
    return { kind: 'controller', path: '/?' + new URLSearchParams({ view: 'controller', online: '1', match, pin }) }
  }
  if (!wordPull && /^(\/join\/?|\/)$/.test(url.pathname) && /^[BLT]\d{6}$/i.test(pin)) {
    return { kind: 'pin', pin: pin.toUpperCase() }
  }
  return null
}
