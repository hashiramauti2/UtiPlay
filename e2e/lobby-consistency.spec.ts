import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const lobbies = [
  { mode: 'arcade', query: '&view=play', title: 'Main. Ulangi. Rebut Rekormu.' },
  { mode: 'classroom-action', query: '', title: 'Kompak Bergerak. Seru Sekelas.' },
  { mode: 'battle', query: '', title: 'Tantang teman. Siap bersama.' },
  { mode: 'live-arena', query: '&view=host', title: 'Belajar bersama. Jawab bersama.' },
  { mode: 'language-lab', query: '', title: 'SpeakQuest' },
]

for (const role of ['guest', 'teacher'] as const) for (const width of [320, 390, 768, 1440]) {
  test(`lobby navigation and header stay consistent for ${role} at ${width}px`, async ({ page }) => {
    test.setTimeout(60000)
    await mockUi(page, role)
    await page.route('**/api/v1/utiplay/arcade/catalog?**', route => route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, subjects: [] } } }))
    await page.route('**/api/v1/utiplay/rooms/packs?**', route => route.fulfill({ json: { data: [] } }))
    await page.route('**/api/v1/utiplay/rooms/battle?**', route => route.fulfill({ json: { data: { challenges: [], active: null } } }))
    await page.route('**/api/v1/utiplay/language-lab/catalog?**', route => route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1 } } }))
    await page.setViewportSize({ width, height: 900 })
    let reference: Record<string, string | number> | undefined
    for (const lobby of lobbies) {
      await page.goto(`/?game=${lobby.mode}${lobby.query}`)
      await expect(page.getByRole('heading', { name: lobby.title, exact: true })).toBeVisible({ timeout: 15000 })
      await expect(page.locator('.app-header .account-loading')).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      const back = page.getByRole('navigation', { name: 'Navigasi utama', exact: true }).getByRole('link', { name: 'Semua game', exact: true })
      await expect(back).toHaveAttribute('href', '/#games')
      await expect(page.getByRole('link', { name: 'Semua game', exact: true })).toHaveCount(1)
      const result = await page.locator('.lobby-shell').evaluate(root => {
        const header = root.querySelector<HTMLElement>('.app-header-inner')!
        const navigation = header.querySelector<HTMLElement>('.app-navigation')!
        const back = navigation.querySelector('a')!
        const hero = root.querySelector<HTMLElement>('.am-hub-hero, .ca-hero, .live-hero, .ll-hero')!
        const title = hero.querySelector('h1')!
        const brand = header.querySelector('.brand-image')!
        const button = getComputedStyle(back)
        return {
          styles: {
            headerHeight: header.clientHeight, headerWidth: header.clientWidth,
            logoWidth: Math.round(brand.getBoundingClientRect().width),
            backBackground: getComputedStyle(back).backgroundImage,
            titleSize: getComputedStyle(title).fontSize,
            backFont: button.fontFamily, backSize: button.fontSize, backColor: button.color,
            backBorder: button.border, backRadius: button.borderRadius,
            backDecoration: button.textDecorationLine,
          },
          heroGap: Math.round(hero.getBoundingClientRect().top - root.querySelector('.app-header')!.getBoundingClientRect().bottom),
          headerFits: Array.from(header.children).every((child, index, children) => child.getBoundingClientRect().right <= (children[index + 1]?.getBoundingClientRect().left ?? header.getBoundingClientRect().right) + 1),
          overflow: [root, header, navigation, title].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className),
        }
      })
      expect(result.heroGap).toBe(0)
      expect(result.headerFits).toBe(true)
      expect(result.overflow).toEqual([])
      expect(result.styles.backDecoration).toBe('none')
      if (reference) expect(result.styles).toEqual(reference)
      else reference = result.styles
      if (width === 390 || width === 1440) await page.screenshot({ path: `test-results/lobby-${lobby.mode}-${role}-${width}.png` })
      await back.click()
      await expect(page).toHaveURL('/#games')
      await expect(page.getByRole('region', { name: 'Pilih petualanganmu', exact: true })).toBeVisible()
    }
  })
}
