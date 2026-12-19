import { expect, test, type Locator } from '@playwright/test'
import { mockUi } from './fixtures/studio'

async function expectCardLayout(grid: Locator, columns: number, count: number) {
  await expect(grid.locator(':scope > *')).toHaveCount(count)
  await grid.scrollIntoViewIfNeeded()
  const layout = await grid.evaluate(element => {
    const bounds = element.getBoundingClientRect()
    const cards = Array.from(element.children)
    return {
      columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
      fits: bounds.left >= 0 && bounds.right <= innerWidth && element.scrollWidth <= element.clientWidth,
      clipped: cards.flatMap(card => {
        const box = card.getBoundingClientRect()
        return Array.from(card.querySelectorAll<HTMLElement>('h3,h4,p,button,.arcade-card-action,.ca-play')).filter(child => {
          const rect = child.getBoundingClientRect()
          return rect.left < box.left || rect.right > box.right + 1 || child.scrollWidth > child.clientWidth + 1
        }).map(child => child.textContent)
      }),
      // Moving cards can yield 43.999999px for a 44px target; normalize DOMRect rounding.
      targets: cards.flatMap(card => (card.matches('button') ? [card] : Array.from(card.querySelectorAll('button,.arcade-card-action,.ca-play'))).map(button => Math.round(button.getBoundingClientRect().height * 100) / 100)),
    }
  })
  expect(layout.columns).toBe(columns)
  expect(layout.fits).toBe(true)
  expect(layout.clipped).toEqual([])
  expect(layout.targets.every(height => height >= 44)).toBe(true)
}

for (const width of [320, 360, 390, 430]) {
  test(`mobile game cards fit and retain navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockUi(page)
    await page.goto('/')
    const columns = width < 360 ? 1 : 2
    await expectCardLayout(page.locator('.arcade-game-grid'), columns, 6)
    await page.getByRole('link', { name: 'Jelajahi Classroom Action', exact: true }).click()
    await expectCardLayout(page.locator('.ca-game-grid'), columns, 3)
    await expect(page.getByRole('link', { name: 'Mainkan Pick A Side', exact: true })).toHaveAttribute('href', '?game=pick-a-side-camera-quiz&view=host')
    await page.goto('/?view=studio')
    await expectCardLayout(page.locator('.studio-game-grid'), columns, 6)
    await page.getByRole('button', { name: 'Kelola paket Pick A Side', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Pick A Side', exact: true })).toBeVisible()
    await expect(page.getByText('Paket Kelas', { exact: true })).toBeVisible()
  })
}

for (const width of [320, 360, 390]) {
  test(`compact warmup choices stay readable and launch audio practice at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 })
    await mockUi(page, 'guest')
    await page.route('**/api/v1/utiplay/arcade/catalog?**', route => route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, subjects: [] } } }))
    await page.goto('/?game=arcade&view=play')
    await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
    await expectCardLayout(page.locator('.am-warmup-choices'), 2, 2)
    await page.getByRole('button', { name: 'Pilih jenis soal', exact: true }).click()
    await expectCardLayout(page.locator('.am-warmup-types'), 2, 12)
    await page.getByRole('button', { name: 'Latihan Tebak Audio', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  })
}

for (const width of [320, 360, 430]) {
  test(`public Battle cards keep challenge details and usable actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockUi(page)
    await page.route('**/api/v1/utiplay/rooms/packs?**', route => route.fulfill({ json: { data: [] } }))
    await page.route('**/api/v1/utiplay/rooms/battle?**', route => route.fulfill({ json: { data: {
      challenges: Array.from({ length: 4 }, (_, index) => ({ id: `room-${index}`, title: index === 0 ? 'Tantangan Pengetahuan Alam dan Lingkungan Sekitar' : `Tantangan ${index}`, creator: 'Guru dengan nama yang panjang', subject: 'Pengetahuan Alam', count: 12, seconds: 300, types: ['multiple-choice', 'true-false'], version: 1, is_mine: false })), active: null,
    } } }))
    await page.goto('/?game=battle')
    await page.getByRole('button', { name: 'Cari lawan publik', exact: true }).click()
    await expectCardLayout(page.locator('.battle-challenges'), width < 360 ? 1 : 2, 4)
    await expect(page.getByRole('button', { name: 'Terima tantangan', exact: true })).toHaveCount(4)
    await expect(page.getByRole('button', { name: 'Terima tantangan', exact: true }).first()).toBeEnabled()
  })
}

for (const width of [320, 390]) {
  test(`Pick A Side setup keeps paired settings and touch targets at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockUi(page, 'guest')
    await page.goto('/?game=pick-a-side-camera-quiz&view=host')
    await page.getByRole('button', { name: 'Coba mode latihan', exact: true }).click()
    await expectCardLayout(page.locator('.pick-side-config'), 2, 4)
    const limit = page.getByRole('combobox', { name: 'Pilih jumlah soal untuk match ini', exact: true })
    await limit.selectOption('10')
    await expect(limit).toHaveValue('10')
    expect((await limit.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const next = page.getByRole('button', { name: 'Lanjutkan persiapan', exact: true })
    expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await next.click()
    await expect(page.getByRole('button', { name: 'Lanjut Tanpa Kamera', exact: true })).toBeVisible()
  })
}
