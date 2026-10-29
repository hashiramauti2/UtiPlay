/** One participant entrance for PIN links and host QR codes. */
export function roomJoinPath(pin = '') {
  const normalized = pin.replace(/\s+/g, '').toUpperCase()
  return '/join' + (normalized ? '?pin=' + encodeURIComponent(normalized) : '')
}
