import { expect, test } from '@playwright/test'
import { mockUi, teacherName } from './fixtures/studio'

const API = 'http://127.0.0.1:8010'

function deferred() {
  let release = () => {}
  const pending = new Promise<void>((resolve) => { release = resolve })
  return { pending, release }
}

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1440, height: 900 }, { width: 844, height: 390 }]) {
  test(`pending Studio overlays the visible page and blocks interaction at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await mockUi(page, 'guest')
    const session = deferred()
    await page.route(`${API}/api/v1/auth/session`, async (route) => {
      await session.pending
      await route.fulfill({ status: 401, json: {} })
    })
    await page.goto('/?view=studio')
    const overlay = page.getByRole('dialog', { name: 'Sebentar, ya…' })
    try {
      await expect(overlay).toBeVisible()
      await expect(overlay.getByRole('status')).toHaveText('Menyiapkan UtiPlay…')
      await expect(page.locator('.arcade-loading-page .arcade-hero')).toBeVisible()
      await expect(page.locator('.arcade-loading-page')).toHaveAttribute('inert', '')
      const box = (await overlay.boundingBox())!
      expect(box.x).toBeGreaterThan(0)
      expect(box.y).toBeGreaterThan(0)
      expect(box.width).toBeLessThan(viewport.width)
      expect(box.height).toBeLessThan(viewport.height)
      expect(await overlay.evaluate((element) => getComputedStyle(element, '::backdrop').backdropFilter)).toBe('blur(7px)')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.keyboard.press('Escape')
      await page.mouse.click(8, 8)
      await expect(overlay).toBeVisible()
      await page.keyboard.press('Tab')
      await expect(page.locator('.arcade-loading-page :focus')).toHaveCount(0)
      await expect.poll(() => page.locator('.arcade-loading-mascot img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
      await page.screenshot({ path: `test-results/loading-overlay-${viewport.width}.png` })
    } finally { session.release() }
    await expect(overlay).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })).toBeVisible()
    await expect(page.locator('.arcade-loading-page')).toHaveCount(0)
    await page.getByRole('button', { name: 'Jelajahi game dulu' }).click()
    await expect(page.getByRole('heading', { name: 'Belajar seru. Main bersama.' })).toBeVisible()
  })
}

test('callback uses the general backdrop without checking providers and releases the failure actions', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const session = deferred()
  const providerRequests: string[] = []
  page.on('request', (request) => { if (request.url().includes('/auth/providers')) providerRequests.push(request.url()) })
  await page.route(`${API}/api/v1/auth/session`, async (route) => {
    await session.pending
    await route.fulfill({ status: 401, json: {} })
  })
  await page.goto('/auth/callback?return_to=%2F%3Fview%3Dstudio')
  const overlay = page.getByRole('dialog', { name: 'Sebentar, ya…' })
  try {
    await expect(overlay).toBeVisible()
    await expect(page.locator('.arcade-loading-page .arcade-hero')).toBeVisible()
    await expect(overlay.getByRole('status')).toHaveText('Menyiapkan UtiPlay…')
    for (const selector of ['.arcade-loading-mascot', '.arcade-loading-tile-quiz', '.arcade-loading-energy span:first-child']) {
      expect(await overlay.locator(selector).evaluate((element) => getComputedStyle(element).animationName)).toBe('none')
    }
    expect(providerRequests).toHaveLength(0)
    await page.screenshot({ path: 'test-results/loading-overlay-callback-reduced-motion.png' })
  } finally { session.release() }
  await expect(overlay).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Masuk belum berhasil' })).toBeVisible()
  await page.getByRole('link', { name: 'Coba masuk lagi' }).click()
  await expect(page.getByRole('heading', { name: 'Masuk atau daftar' })).toBeVisible()
})

for (const game of [
  { module: 'word-search/WordSearchGame', route: '/?game=cari-kata&view=play', ready: '.ws-shell' },
  { module: 'pick-a-side/PickASideHost', route: '/?game=pick-a-side-camera-quiz&view=host', ready: '.pick-side-root' },
]) {
  test(`lazy ${game.module} stays over the page until its module is ready`, async ({ page }) => {
    await mockUi(page, 'guest')
    const module = deferred()
    await page.route(`**/src/games/${game.module}.tsx*`, async (route) => { await module.pending; await route.continue() })
    await page.goto(game.route)
    const overlay = page.getByRole('dialog', { name: 'Sebentar, ya…' })
    try {
      await expect(overlay).toBeVisible()
      await expect(overlay.getByRole('status')).toHaveText('Menyiapkan UtiPlay…')
      await expect(page.locator('.arcade-loading-page .arcade-shell')).toBeVisible()
    } finally { module.release() }
    await expect(overlay).toHaveCount(0)
    await expect(page.locator(game.ready)).toBeVisible()
    await expect(page.locator('.arcade-loading-page')).toHaveCount(0)
  })
}

for (const width of [390, 1440]) {
  test(`callback keeps one uninterrupted loader through Studio preparation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockUi(page)
    const session = deferred()
    const module = deferred()
    const documents: string[] = []
    let sessionRequests = 0
    page.on('request', (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents.push(request.url())
    })
    await page.route(`${API}/api/v1/auth/session`, async (route) => {
      sessionRequests++
      await session.pending
      await route.fallback()
    })
    await page.route('**/src/studio/StudioPage.tsx*', async (route) => {
      await module.pending
      await route.continue()
    })
    const destination = '/?view=studio&game=word-pull'
    const callback = `/auth/callback?return_to=${encodeURIComponent(destination)}`
    await page.goto(callback)
    const overlay = page.getByRole('dialog', { name: 'Sebentar, ya…' })
    try {
      await expect(overlay).toBeVisible()
      const initialDialog = await overlay.elementHandle()
      const initialBackdrop = await page.locator('.arcade-loading-page').elementHandle()
      await overlay.evaluate((dialog) => {
        dialog.addEventListener('close', () => dialog.setAttribute('data-closed-during-loading', 'true'))
      })
      const moduleRequested = page.waitForRequest('**/src/studio/StudioPage.tsx*')
      session.release()
      await moduleRequested

      await expect(page).toHaveURL(`http://127.0.0.1:5174${destination}`)
      await expect(overlay).toBeVisible()
      await expect(overlay.getByRole('status')).toHaveText('Menyiapkan UtiPlay…')
      await expect(page.locator('.arcade-loading[open]')).toHaveCount(1)
      expect(await overlay.evaluate((dialog, original) => dialog === original, initialDialog)).toBe(true)
      expect(await page.locator('.arcade-loading-page').evaluate((backdrop, original) => backdrop === original, initialBackdrop)).toBe(true)
      await expect(overlay).not.toHaveAttribute('data-closed-during-loading')
      expect(sessionRequests).toBe(1)
      expect(documents).toEqual([`http://127.0.0.1:5174${callback}`])
    } finally {
      session.release()
      module.release()
    }

    await expect(page.locator('.studio-layout')).toBeVisible()
    await expect(page.getByRole('button', { name: `Menu akun ${teacherName}`, exact: true })).toBeVisible()
    await expect(overlay).toHaveCount(0)
    await expect(page.locator('.arcade-loading-page')).toHaveCount(0)
    expect(sessionRequests).toBe(1)
    expect(documents).toHaveLength(1)
  })
}
