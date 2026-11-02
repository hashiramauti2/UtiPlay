export interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const displayMode = window.matchMedia('(display-mode: standalone)')
const subscribers = new Set<() => void>()
let state = {
  prompt: null as InstallPrompt | null,
  installed: displayMode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
}
function notify() { for (const subscriber of subscribers) subscriber() }

// Capture this before React mounts; browsers may announce installability early.
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault()
  state = { ...state, prompt: event as InstallPrompt }
  notify()
})
window.addEventListener('appinstalled', () => {
  state = { prompt: null, installed: true }
  notify()
})
displayMode.addEventListener('change', event => {
  state = { ...state, installed: event.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true }
  notify()
})

export function subscribeInstall(callback: () => void) {
  subscribers.add(callback)
  return () => { subscribers.delete(callback) }
}
export function getInstallState() { return state }
export function takeInstallPrompt() {
  const prompt = state.prompt
  state = { ...state, prompt: null }
  notify()
  return prompt
}
