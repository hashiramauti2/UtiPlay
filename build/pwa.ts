import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// Only public, account-independent files belong here. Never cache the SPA HTML.
const precache = [
  '/offline.html', '/pwa/offline.css', '/pwa/offline.js',
  '/assets/brand/pwa-192.png', '/assets/brand/pwa-512.png',
  '/assets/brand/pwa-maskable-512.png', '/assets/fonts/nunito-sans-latin.woff2',
]

export function utiplayPwa(): Plugin {
  let root: string
  return {
    name: 'utiplay-pwa',
    apply: 'build',
    configResolved(config) { root = config.root },
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter(name => /\.(?:js|css)$/.test(name)).sort().map(name => `/${name}`)
      const template = readFileSync(resolve(root, 'src/pwa/service-worker.js'), 'utf8')
      const hash = createHash('sha256').update(template).update(JSON.stringify(assets))
      for (const path of precache) hash.update(readFileSync(resolve(root, 'public', path.slice(1))))
      const source = template
        .replace('__PWA_VERSION__', hash.digest('hex').slice(0, 16))
        .replace('/* __PWA_PRECACHE__ */ []', JSON.stringify(precache))
        .replace('/* __PWA_ASSETS__ */ []', JSON.stringify(assets))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}
