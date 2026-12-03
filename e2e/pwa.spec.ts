import { gameVisibilityFixture } from './fixtures/game-visibility'
import { chromium, expect, test, type Page } from '@playwright/test'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { tmpdir } from 'node:os'

const API = 'https://api-utiplay.utiverse.app'

async function mockAccount(page: Page) {
  await page.route(`${API}/**`, route => route.fulfill({
    ...(new URL(route.request().url()).pathname === '/api/v1/utiplay/game-visibility'
      ? { status: 200, json: { data: gameVisibilityFixture() } } : { status: 401, json: { message: 'Unauthenticated.' } }),
    headers: { 'Access-Control-Allow-Origin': route.request().headers().origin || 'http://127.0.0.1:4175', 'Access-Control-Allow-Credentials': 'true' },
  }))
}

async function controlled(page: Page, path = '/') {
  await mockAccount(page)
  await page.goto(path)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
}

test('account reads avoid custom preflight headers and recover when connectivity returns', async ({ page }) => {
  let connected = false
  let checks = 0
  await page.route(`${API}/**`, route => {
    expect(route.request().headers()['x-requested-with']).toBeUndefined()
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 403 })
    if (new URL(route.request().url()).pathname === '/api/v1/auth/session') checks++
    return route.fulfill({
      status: connected ? 401 : 503,
      json: { message: connected ? 'Unauthenticated.' : 'Temporarily unavailable.' },
      headers: { 'Access-Control-Allow-Origin': route.request().headers().origin || 'http://127.0.0.1:4175', 'Access-Control-Allow-Credentials': 'true' },
    })
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Layanan akun belum tersedia', exact: true })).toBeVisible()
  expect(checks).toBe(1)
  connected = true
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  expect(checks).toBe(2)
})

test('production manifest and icons meet Chrome installability checks', async ({ page, request, context }) => {
  await controlled(page)
  const response = await request.get('/manifest.webmanifest')
  expect(response.headers()['content-type']).toContain('application/manifest+json')
  const manifest = await response.json()
  expect(manifest).toMatchObject({ id: '/', start_url: '/', scope: '/', display: 'standalone', short_name: 'UtiPlay' })
  for (const icon of manifest.icons) {
    const info = await page.evaluate(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      return { width: image.naturalWidth, height: image.naturalHeight }
    }, icon.src)
    expect(`${info.width}x${info.height}`).toBe(icon.sizes)
  }
  const cdp = await context.newCDPSession(page)
  // Playwright isolates tests in an incognito context, which cannot install apps.
  // Every app-specific installability error must still be absent.
  const errors = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors
  expect(errors.filter((error: { errorId: string }) => error.errorId !== 'in-incognito')).toEqual([])
})

test('a normal Chrome profile reports zero installability errors', async ({ baseURL }) => {
  const profileRoot = resolve(tmpdir())
  const profile = await mkdtemp(join(profileRoot, 'utiplay-pwa-'))
  // Verify the absolute disposable profile stays inside the OS temp directory.
  if (!resolve(profile).startsWith(join(profileRoot, 'utiplay-pwa-'))) throw new Error('Unexpected temporary profile path')
  const context = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true })
  try {
    const page = context.pages()[0]
    await controlled(page, baseURL!)
    const cdp = await context.newCDPSession(page)
    await expect.poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([])
  } finally {
    await context.close()
    await rm(profile, { recursive: true, force: true })
  }
})

for (const size of [{ width: 1366, height: 768 }, { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`optional installation dialog fits ${size.width}x${size.height} and restores focus`, async ({ page }) => {
    await mockAccount(page)
    await page.setViewportSize(size)
    await page.goto('/')
    await page.getByRole('button', { name: 'Pasang UtiPlay', exact: true }).scrollIntoViewIfNeeded()
    await expect.poll(() => page.locator('.pwa-install').evaluate(element => getComputedStyle(element).opacity)).toBe('1')
    const homeLayout = await page.locator('.pwa-install').evaluate(element => ({
      right: element.getBoundingClientRect().right,
      bottom: element.getBoundingClientRect().bottom,
      heroBottom: element.closest('section')!.getBoundingClientRect().bottom,
    }))
    expect(homeLayout.right).toBeLessThanOrEqual(size.width)
    expect(homeLayout.bottom).toBeLessThanOrEqual(homeLayout.heroBottom + 1)
    await page.screenshot({ path: test.info().outputPath(`home-${size.width}.png`) })
    await page.getByRole('button', { name: 'Pasang UtiPlay', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Pasang UtiPlay', exact: true })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Permainan live dan akses akun tetap memerlukan internet. Pemasangan bersifat opsional.')).toBeVisible()
    const bounds = await dialog.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(size.width)
    expect(bounds!.height).toBeLessThanOrEqual(size.height)
    expect(await dialog.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    const close = dialog.getByRole('button', { name: 'Lanjut jelajahi game' })
    await close.scrollIntoViewIfNeeded()
    await expect(close).toBeInViewport()
    await page.screenshot({ path: test.info().outputPath(`install-${size.width}.png`) })
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Pasang UtiPlay', exact: true })).toBeFocused()
  })
}

for (const ios of [true, false]) test(`manual installation guidance on ${ios ? 'iPhone' : 'Android'}`, async ({ page }) => {
  await page.addInitScript(isIos => {
    Object.defineProperty(navigator, 'userAgent', { get: () => isIos ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' : 'Mozilla/5.0 (Linux; Android 15)' })
    window.addEventListener('beforeinstallprompt', event => event.stopImmediatePropagation())
  }, ios)
  await mockAccount(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Pasang UtiPlay', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Pasang UtiPlay', exact: true })
  await expect(dialog.getByText(ios ? 'Tambahkan ke Layar Utama' : 'Instal aplikasi', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Pasang sekarang' })).toHaveCount(0)
})

test('installation only prompts on user action, handles dismissal, and hides after installation', async ({ page }) => {
  await mockAccount(page)
  await page.goto('/')
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(event, {
      prompt: async () => { document.documentElement.dataset.prompted = 'yes' },
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    })
    window.dispatchEvent(event)
  })
  expect(await page.locator('html').getAttribute('data-prompted')).toBeNull()
  await page.getByRole('button', { name: 'Pasang UtiPlay', exact: true }).click()
  await page.getByRole('button', { name: 'Pasang sekarang', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Pemasangan belum dilanjutkan')
  await expect(page.locator('html')).toHaveAttribute('data-prompted', 'yes')
  await expect(page.getByRole('button', { name: 'Pasang sekarang', exact: true })).toHaveCount(0)
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pasang UtiPlay', exact: true })).toHaveCount(0)
})

test('installed standalone windows do not promote installation', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await mockAccount(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Belajar seru. Main bersama.' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pasang UtiPlay', exact: true })).toHaveCount(0)
})

test('public assets are cached while private data, authenticated URLs, and writes bypass the worker', async ({ page }) => {
  await controlled(page)
  await page.route('**/api/v1/pwa-probe**', route => route.fulfill({ json: { private: true } }))
  await page.route('**/assets/uploads/pwa-probe.mp3', route => route.fulfill({ body: 'private audio', contentType: 'audio/mpeg' }))
  await page.evaluate(async () => {
    await fetch('/api/v1/pwa-probe')
    await fetch('/api/v1/pwa-probe', { method: 'POST', body: 'answer=secret' })
    await fetch('/assets/uploads/pwa-probe.mp3')
    await fetch('/assets/brand/pwa-192.png?token=private')
    await fetch('/assets/brand/pwa-192.png')
  })
  const entries = await page.evaluate(async () => {
    const names = (await caches.keys()).filter(name => name.startsWith('utiplay-public-'))
    return (await Promise.all(names.map(async name => (await (await caches.open(name)).keys()).map(item => new URL(item.url).pathname + new URL(item.url).search)))).flat()
  })
  expect(entries).toContain('/offline.html')
  expect(entries).toContain('/assets/brand/pwa-192.png')
  expect(entries.some(path => /api\/|token=|uploads|auth|^\/$/.test(path))).toBe(false)
  const script = await page.locator('script[type="module"]').getAttribute('src')
  await page.evaluate(src => fetch(src!), script)
  await expect.poll(() => page.evaluate(async src => !!await caches.match(src!), script)).toBe(true)
})

test('offline navigation preserves a room URL and retries it when the connection returns', async ({ page, context }) => {
  await controlled(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const destination = '/?game=live-tournament&room=pwa-reconnect-test'
  await context.setOffline(true)
  await page.goto(destination)
  await expect(page.getByRole('heading', { name: 'Belum dapat terhubung ke UtiPlay' })).toBeVisible()
  await expect(page).toHaveURL(destination)
  expect(await page.getByRole('img', { name: 'UtiPlay' }).evaluate(image => (image as HTMLImageElement).naturalWidth)).toBe(192)
  await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeInViewport()
  await page.screenshot({ path: test.info().outputPath('offline-phone.png') })
  await context.setOffline(false)
  await expect(page.getByRole('status')).toContainText('Koneksi terdeteksi')
  // A reconnect signal must not navigate automatically.
  await expect(page.getByRole('heading', { name: 'Belum dapat terhubung ke UtiPlay' })).toBeVisible()
  await page.getByRole('button', { name: 'Coba lagi' }).click()
  await expect(page).toHaveURL(destination)
  await expect(page.getByRole('heading', { name: 'Belum dapat terhubung ke UtiPlay' })).toHaveCount(0)
})

test('offline PIN entrance preserves its PIN and never serves cached API or auth HTML', async ({ page, context }) => {
  await controlled(page)
  await context.setOffline(true)
  await page.goto('/join?pin=T123456')
  await expect(page.getByRole('heading', { name: 'Belum dapat terhubung ke UtiPlay' })).toBeVisible()
  await expect(page).toHaveURL('/join?pin=T123456')
  const results = await page.evaluate(async () => {
    const paths = ['/api/v1/auth/session', '/auth/callback?code=private', '/?handoff=private']
    return Promise.all(paths.map(async path => { try { return (await fetch(path)).ok } catch { return false } }))
  })
  expect(results).toEqual([false, false, false])
})

test('a new release waits for all tabs to close and keeps the active PIN form intact', async ({ page, context }) => {
  const dist = resolve('dist')
  let workerSource = await readFile(resolve(dist, 'sw.js'), 'utf8')
  const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/manifest+json', png: 'image/png', woff2: 'font/woff2' }
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url!, 'http://localhost').pathname
    if (pathname === '/sw.js') { response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); response.end(workerSource); return }
    const file = resolve(dist, '.' + decodeURIComponent(pathname))
    if (!file.startsWith(dist + sep) && file !== dist) { response.writeHead(403); response.end(); return }
    try {
      const data = await readFile(file)
      response.setHeader('Content-Type', types[file.split('.').pop()!] || 'application/octet-stream')
      response.end(data)
    } catch {
      response.setHeader('Content-Type', 'text/html')
      response.end(await readFile(resolve(dist, 'index.html')))
    }
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const address = server.address() as { port: number }
  const origin = `http://127.0.0.1:${address.port}`
  try {
    await controlled(page, origin + '/join')
    const second = await context.newPage()
    await second.goto(origin + '/join')
    await expect.poll(() => second.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await second.getByLabel('PIN room', { exact: true }).fill('T654321')
    await second.evaluate(async () => { document.documentElement.dataset.controllerChanges = '0'; navigator.serviceWorker.addEventListener('controllerchange', () => { document.documentElement.dataset.controllerChanges = '1' }); await caches.open('unrelated-test') })
    const oldCaches = await second.evaluate(() => caches.keys())
    // Distinct, valid release with its own public cache; same public files.
    workerSource = workerSource.replace(/(\$\{CACHE_PREFIX\})[a-f0-9]+/, '$1updated-release')
    const nextWorkerReady = context.waitForEvent('serviceworker', { predicate: worker => worker.url() === origin + '/sw.js' })
    await second.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update())
    const nextWorker = await nextWorkerReady
    await expect.poll(() => second.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state)).toBe('installed')
    await expect(second.getByLabel('PIN room', { exact: true })).toHaveValue('T654321')
    await expect(second.locator('html')).toHaveAttribute('data-controller-changes', '0')
    await page.close()
    expect(await second.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true)
    await second.close()
    // Closing a tab is asynchronous from the worker's perspective. Opening a
    // fresh client before activation can keep the previous worker in use.
    await expect.poll(() => nextWorker.evaluate(() => {
      const registration = (globalThis as unknown as { registration: ServiceWorkerRegistration }).registration
      return !registration.waiting && registration.active?.state === 'activated'
    })).toBe(true)
    const fresh = await context.newPage()
    await mockAccount(fresh)
    await fresh.goto(origin)
    await fresh.evaluate(() => navigator.serviceWorker.ready)
    await expect.poll(() => fresh.evaluate(async () => !(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true)
    await expect.poll(() => fresh.evaluate(() => caches.keys())).toContain('utiplay-public-updated-release')
    const remaining = await fresh.evaluate(() => caches.keys())
    expect(remaining).toContain('unrelated-test')
    for (const cache of oldCaches.filter(name => name.startsWith('utiplay-public-'))) expect(remaining).not.toContain(cache)
  } finally {
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()))
  }
})

test('transient navigation failure retries once and avoids flashing the offline page', async ({ page }) => {
  const dist = resolve('dist')
  const types: Record<string, string> = { js: 'text/javascript', css: 'text/css', html: 'text/html', webmanifest: 'application/manifest+json', png: 'image/png', woff2: 'font/woff2' }
  let navigationAttempts = 0
  let dropNextNavigation = false
  const server = createServer(async (request, response) => {
    const reqUrl = new URL(request.url!, 'http://localhost')
    const pathname = reqUrl.pathname
    if (pathname === '/sw.js') {
      response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' })
      response.end(await readFile(resolve(dist, 'sw.js')))
      return
    }
    if (pathname === '/' && reqUrl.searchParams.get('game') === 'mystery-board') {
      navigationAttempts += 1
      if (dropNextNavigation && navigationAttempts === 1) {
        request.socket.destroy()
        return
      }
    }
    const file = resolve(dist, '.' + decodeURIComponent(pathname))
    if (!file.startsWith(dist + sep) && file !== dist) { response.writeHead(403); response.end(); return }
    try {
      const data = await readFile(file)
      response.setHeader('Content-Type', types[file.split('.').pop()!] || 'application/octet-stream')
      response.end(data)
    } catch {
      response.setHeader('Content-Type', 'text/html')
      response.end(await readFile(resolve(dist, 'index.html')))
    }
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const address = server.address() as { port: number }
  const origin = `http://127.0.0.1:${address.port}`
  try {
    await controlled(page, origin + '/')
    dropNextNavigation = true
    navigationAttempts = 0
    await page.goto(origin + '/?game=mystery-board')
    await expect(page.getByRole('heading', { name: 'Mystery Board' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Belum dapat terhubung ke UtiPlay' })).toHaveCount(0)
    expect(navigationAttempts).toBe(2)
  } finally {
    await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()))
  }
})
