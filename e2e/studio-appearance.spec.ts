import { expect, test, type Locator } from '@playwright/test'
import { mockUi } from './fixtures/studio'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

async function expectReadableButton(button: Locator) {
  await expect(button).toBeInViewport({ ratio: 1 })
  const appearance = await button.evaluate((element) => {
    const style = getComputedStyle(element)
    const luminance = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.slice(0, 3).map((value) => {
        const channel = Number(value) / 255
        return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
      })
      return .2126 * r + .7152 * g + .0722 * b
    }
    const text = luminance(style.color)
    const background = luminance(style.backgroundColor)
    return { contrast: (Math.max(text, background) + .05) / (Math.min(text, background) + .05), radius: parseFloat(style.borderRadius), height: element.getBoundingClientRect().height }
  })
  expect(appearance.contrast).toBeGreaterThanOrEqual(4.5)
  expect(appearance.radius).toBeGreaterThan(0)
  expect(appearance.height).toBeGreaterThanOrEqual(44)
}

for (const width of [390, 1440]) {
  test(`direct Studio login stays readable at ${width}px, including hover`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 740 : 900 })
    await mockUi(page, 'guest')
    await page.goto('/?view=studio')
    const dialog = page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })
    await expect(dialog).toBeVisible()
    const login = dialog.getByRole('link', { name: 'Masuk ke UtiPlay' })
    await expectReadableButton(login)
    await login.hover()
    await expectReadableButton(login)
    await page.screenshot({ path: `test-results/studio-login-direct-${width}.png` })
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL('http://127.0.0.1:5174/')
    await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  })

  for (const entry of ['header', 'hero', 'studio', 'footer'] as const) {
    test(`authorized teacher opens Studio from ${entry} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 740 : 900 })
      await mockUi(page)
      await page.goto('/')
      const link = entry === 'header' ? page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Studio', exact: true })
        : entry === 'footer' ? page.getByRole('navigation', { name: 'Navigasi footer' }).getByRole('link', { name: 'UtiPlay Studio', exact: true })
          : page.locator(entry === 'hero' ? '.arcade-hero' : '.arcade-studio').getByRole('link', { name: 'Buka Studio', exact: false })
      await link.click()
      await expect(page.locator('.studio-layout')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })).toHaveCount(0)
    })
  }
}

test('expanded sidebar uses a slim dark scrollbar and keeps lower navigation reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 620 })
  await mockUi(page)
  await page.goto('/?view=studio&game=word-pull')
  const menu = page.getByRole('navigation', { name: 'Menu Studio', exact: true })
  const accordion = menu.getByRole('button', { name: 'Game', exact: true })
  await accordion.click()
  await expect(accordion).toHaveAttribute('aria-expanded', 'false')
  await accordion.click()
  await expect(accordion).toHaveAttribute('aria-expanded', 'true')
  const sidebar = page.locator('.studio-sidebar')
  // Ordinary laptop height now fits the navigation without a scrollbar.
  await expect(sidebar.getByRole('button', { name: 'Pengaturan', exact: true })).toBeInViewport()
  await page.setViewportSize({ width: 1440, height: 400 })
  const scrollbar = await sidebar.evaluate((element) => ({
    overflow: element.scrollHeight > element.clientHeight,
    width: getComputedStyle(element, '::-webkit-scrollbar').width,
    track: getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor,
    thumb: getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundImage,
    buttons: getComputedStyle(element, '::-webkit-scrollbar-button').display,
  }))
  expect(scrollbar.overflow).toBe(true)
  expect(parseFloat(scrollbar.width)).toBeLessThanOrEqual(6)
  expect(scrollbar.track).not.toBe('rgba(0, 0, 0, 0)')
  expect(scrollbar.track).not.toBe('rgb(255, 255, 255)')
  expect(scrollbar.thumb).toContain('linear-gradient')
  expect(scrollbar.buttons).toBe('none')
  const sidebarBox = (await sidebar.boundingBox())!
  await page.mouse.move(sidebarBox.x + sidebarBox.width - 3, sidebarBox.y + 80)
  await page.screenshot({ path: 'test-results/studio-sidebar-scroll-expanded.png' })
  const guide = sidebar.getByRole('link', { name: 'Panduan bermain' })
  await guide.scrollIntoViewIfNeeded()
  await expect(guide).toBeInViewport()
  expect(await sidebar.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
})

test('short mobile drawer keeps the themed scrollbar and scrolls to its footer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 480 })
  await mockUi(page)
  await page.goto('/?view=studio')
  await page.getByRole('button', { name: 'Menu Studio', exact: true }).click()
  const drawer = page.getByRole('dialog', { name: 'Navigasi Studio', exact: true })
  const guide = drawer.getByRole('link', { name: 'Panduan bermain' })
  await guide.scrollIntoViewIfNeeded()
  await expect(guide).toBeInViewport()
  const scrollbar = await drawer.evaluate((element) => ({ scroll: element.scrollTop, width: getComputedStyle(element, '::-webkit-scrollbar').width, thumb: getComputedStyle(element, '::-webkit-scrollbar-thumb').backgroundImage }))
  expect(scrollbar.scroll).toBeGreaterThan(0)
  expect(parseFloat(scrollbar.width)).toBeLessThanOrEqual(6)
  expect(scrollbar.thumb).toContain('linear-gradient')
  await page.screenshot({ path: 'test-results/studio-drawer-scroll-mobile.png' })
})
