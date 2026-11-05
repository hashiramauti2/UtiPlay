import { useSyncExternalStore } from 'react'

const phoneQuery = '(max-width: 700px), (max-width: 960px) and (max-height: 500px)'
let phoneMedia: MediaQueryList | undefined

function mediaQuery() {
  return phoneMedia ??= window.matchMedia(phoneQuery)
}

function subscribe(onChange: () => void) {
  const media = mediaQuery()
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function usePhoneLayout() {
  return useSyncExternalStore(subscribe, () => mediaQuery().matches)
}
