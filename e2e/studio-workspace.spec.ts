import { expect, test } from '@playwright/test'
import { mockUi, teacherName } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'

test('dashboard opens first, sidebar selects each game, and stays visible while scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await mockUi(page)
  await page.goto('/?view=studio')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
  await expect(page.getByText('Paket Pick A Side dan Cari Kata milikmu, serta paket Word Pull yang tersedia.', { exact: true })).toBeVisible()
  await expect(page.locator('.studio-stat-total strong')).toHaveText('2')
  const side = page.getByRole('navigation', { name: 'Menu Studio', exact: true })
  await expect(side.getByRole('button', { name: 'Dashboard', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.getByRole('heading', { name: 'Mau siapkan game apa?' }).scrollIntoViewIfNeeded()
  await expect(side.getByRole('button', { name: 'Pengaturan', exact: true })).toBeInViewport()
  await page.screenshot({ path: 'test-results/studio-dashboard-desktop.png' })
  const games = page.getByRole('navigation', { name: 'Pilih permainan', exact: true })
  await games.getByRole('button', { name: 'Word Pull', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
  await expect(page.getByText('Kosakata Kelas', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buat paket baru' })).toBeVisible()
  await expect(games.getByRole('button', { name: 'Word Pull', exact: true })).toHaveAttribute('aria-current', 'page')
  await page.screenshot({ path: 'test-results/studio-word-pull-desktop.png' })
  await games.getByRole('button', { name: 'Pick A Side', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pick A Side', exact: true })).toBeVisible()
  await expect(page.getByText('Paket Kelas', { exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Tab Studio', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
})

for (const width of [320, 390, 768]) {
  test(`Studio navigation and settings work at ${width}px without overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await mockUi(page)
    await page.goto('/?view=studio')
    await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
    const checkOverflow = async () => expect(await page.locator('.studio-body').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    await checkOverflow()
    await page.screenshot({ path: `test-results/studio-dashboard-${width}.png` })
    const mobile = width <= 760
    if (mobile) {
      await page.getByRole('button', { name: 'Menu Studio', exact: true }).click()
      const drawer = page.getByRole('dialog', { name: 'Navigasi Studio', exact: true })
      await expect(drawer).toBeVisible()
      await page.screenshot({ path: `test-results/studio-sidebar-${width}.png` })
      await drawer.getByRole('button', { name: 'Word Pull', exact: true }).click()
      await expect(drawer).not.toBeVisible()
    } else await page.getByRole('navigation', { name: 'Pilih permainan', exact: true }).getByRole('button', { name: 'Word Pull', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
    await checkOverflow()
    await page.screenshot({ path: `test-results/studio-word-pull-${width}.png` })
    if (mobile) await page.getByRole('button', { name: 'Menu Studio', exact: true }).click()
    const menu = page.getByRole('navigation', { name: mobile ? 'Menu Studio seluler' : 'Menu Studio', exact: true })
    await menu.getByRole('button', { name: 'Pengaturan', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Pengaturan', exact: true })).toBeVisible()
    await expect(page.locator('.studio-account-details')).toContainText(teacherName)
    await expect(page.getByRole('radio', { name: 'Ringkas', exact: false })).toBeChecked()
    await page.getByRole('radio', { name: 'Nyaman', exact: false }).check()
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Nyaman', exact: false })).toBeChecked()
    await page.getByRole('radio', { name: 'Ringkas', exact: false }).check()
    await expect(page.getByText('Pilihan tampilan tersimpan di browser ini.', { exact: true })).toBeVisible()
    await checkOverflow()
    await page.screenshot({ path: `test-results/studio-settings-${width}.png` })
    await page.reload()
    await expect(page.getByRole('radio', { name: 'Ringkas', exact: false })).toBeChecked()
    await expect(page.locator('.studio-shell')).toHaveClass(/studio-is-compact/)
  })
}

test('mobile sidebar traps focus, closes with Escape, and restores the menu button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await mockUi(page)
  await page.goto('/?view=studio')
  const trigger = page.getByRole('button', { name: 'Menu Studio', exact: true })
  await trigger.click()
  await expect(page.getByRole('dialog', { name: 'Navigasi Studio', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Navigasi Studio', exact: true })).not.toBeVisible()
  await expect(trigger).toBeFocused()
})

for (const destination of ['/?view=studio', '/?view=studio&game=word-pull&pack=word-pack', '/?view=studio&section=settings', '/?view=studio&game=pick-a-side&pack=pick-pack']) {
  test(`guest direct link is gated before any Studio data loads: ${destination}`, async ({ page }) => {
    const requests = await mockUi(page, 'guest')
    await page.goto(destination)
    const dialog = page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })
    await expect(dialog).toBeVisible()
    await expect(page.locator('.studio-layout')).toHaveCount(0)
    expect(requests.some((request) => request.includes('/utiplay/') && !request.endsWith('/game-visibility'))).toBe(false)
    await dialog.getByRole('link', { name: 'Masuk ke UtiPlay' }).click()
    await expect(page.getByRole('heading', { name: 'Pilih akun' })).toBeVisible()
    expect(new URL(page.url()).searchParams.get('return_to')).toBe(destination)
    await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toHaveAttribute('href', `${API}/auth/uticlass/redirect?return_to=${encodeURIComponent(destination)}`)
  })
}

test('guests see no Studio entry points on landing or Arcade', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  const requests = await mockUi(page, 'guest')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await page.screenshot({ path: 'test-results/studio-guest-landing-390.png' })
  expect(requests.some((request) => request.includes('/utiplay/') && !request.endsWith('/game-visibility'))).toBe(false)
  await page.goto('/?game=arcade&view=play')
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pemanasan', exact: true })).toBeVisible()
})

test('session outage fails closed and retry can recover into authenticated Studio', async ({ page }) => {
  await mockUi(page)
  let outage = true
  await page.route(API + '/api/v1/auth/session', (route) => outage ? route.abort('connectionrefused') : route.fallback())
  await page.goto('/?view=studio&game=word-pull')
  const dialog = page.getByRole('dialog', { name: 'Akun belum bisa diperiksa' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('.studio-layout')).toHaveCount(0)
  outage = false
  await dialog.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
})

test('slow session checks never reveal Studio or start loading its data', async ({ page }) => {
  const requests = await mockUi(page, 'guest')
  let release: () => void = () => {}
  const pending = new Promise<void>((resolve) => { release = resolve })
  await page.route(API + '/api/v1/auth/session', async (route) => {
    await pending
    await route.fulfill({ status: 401, json: {} })
  })
  try {
    await page.goto('/')
    await expect(page.getByRole('status', { name: 'Memeriksa akun', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Belajar seru. Main bersama.' })).toBeVisible()
    await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
    await expect(page.locator('.studio-layout')).toHaveCount(0)
    expect(requests.some((request) => request.includes('/utiplay/') && !request.endsWith('/game-visibility'))).toBe(false)
  } finally { release() }
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
})

test('browser Back protects unsaved editor changes and Forward restores the game route', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio')
  await page.getByRole('navigation', { name: 'Pilih permainan', exact: true }).getByRole('button', { name: 'Word Pull', exact: true }).click()
  await page.getByRole('button', { name: 'Buka editor', exact: true }).click()
  await page.getByLabel('Nama paket', { exact: true }).fill('Jangan buang materi ini')
  await page.goBack()
  const dialog = page.getByRole('dialog', { name: 'Perubahan belum disimpan' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Jangan buang materi ini')
  expect(new URL(page.url()).searchParams.get('pack')).toBe('word-pack')
  await page.goBack()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Buang perubahan' }).click()
  await expect(page.getByRole('heading', { name: 'Word Pull', exact: true })).toBeVisible()
  await page.goForward()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Kosakata Kelas')
})

for (const section of ['Dashboard', 'Pengaturan']) {
  test(`sidebar ${section} preserves edits when navigation is cancelled`, async ({ page }) => {
    await mockUi(page)
    await page.goto('/?view=studio&game=word-pull&pack=word-pack')
    await page.getByLabel('Nama paket', { exact: true }).fill('Materi belum disimpan')
    await page.getByRole('navigation', { name: 'Menu Studio', exact: true }).getByRole('button', { name: section, exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Perubahan belum disimpan' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
    await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Materi belum disimpan')
    await page.getByRole('navigation', { name: 'Menu Studio', exact: true }).getByRole('button', { name: section, exact: true }).click()
    await dialog.getByRole('button', { name: 'Buang perubahan' }).click()
    await expect(page.getByRole('heading', { name: section, exact: true })).toBeVisible()
    expect(new URL(page.url()).searchParams.has('pack')).toBe(false)
  })
}
