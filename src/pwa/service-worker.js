/* global self, caches, fetch, URL, Response */
const CACHE_PREFIX = 'utiplay-public-'
const CACHE_NAME = `${CACHE_PREFIX}__PWA_VERSION__`
const PRECACHE = /* __PWA_PRECACHE__ */ []
const BUILD_ASSETS = /* __PWA_ASSETS__ */ []
const PUBLIC_FILES = new Set([...PRECACHE, ...BUILD_ASSETS])

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE)))
  // Keep the normal waiting lifecycle: no skipWaiting, claim, or forced reload.
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(names => Promise.all(
    names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map(name => caches.delete(name)),
  )))
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // This allowlist deliberately excludes API, auth, audio, uploads, and query strings.
  if (!url.search && PUBLIC_FILES.has(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        // A full cache must never prevent a successfully downloaded asset from loading.
        event.waitUntil(cache.put(request, response.clone()).catch(() => {}))
      }
      return response
    })())
    return
  }

  // Every app URL goes to the network. On failure preserve the exact URL so retry
  // returns to the same PIN/room. Auth callbacks and non-app URLs never get fallback HTML.
  const isApp = url.pathname === '/' || /^\/join\/?$/.test(url.pathname)
  if (request.mode === 'navigate' && isApp && !url.searchParams.has('handoff')) {
    event.respondWith(fetch(request).catch(async () =>
      (await caches.open(CACHE_NAME)).match('/offline.html').then(response => response ?? Response.error()),
    ))
  }
})
