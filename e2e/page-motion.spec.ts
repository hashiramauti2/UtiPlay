import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'

for (const width of [1280, 390]) {
  test(`page entrance and scroll reveal stagger and run once at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await mockUi(page)
    await page.goto('/')
    const hero = page.locator('.arcade-hero-copy h1')
    const cards = page.locator('.arcade-game-card')
    await expect(hero).toHaveAttribute('data-page-reveal', 'done')
    await expect(cards.first()).toHaveAttribute('data-page-reveal', 'pending')
    await expect(cards.first()).toHaveCSS('opacity', '0')

    await cards.first().scrollIntoViewIfNeeded()
    await expect(cards.first()).toHaveAttribute('data-page-reveal', 'active')
    const timings = await cards.evaluateAll(elements => elements.flatMap(element => element.getAnimations().map(animation => {
      const effect = animation.effect as KeyframeEffect
      return { delay: Number(effect.getTiming().delay), duration: Number(effect.getTiming().duration), properties: Object.keys(effect.getKeyframes()[0]) }
    })))
    expect(timings.length).toBeGreaterThan(0)
    expect(timings.every(timing => timing.duration <= 600 && timing.delay <= 200)).toBe(true)
    expect(timings.every(timing => !timing.properties.some(property => ['width', 'height', 'top', 'filter', 'boxShadow'].includes(property)))).toBe(true)
    await expect(cards.first()).toHaveAttribute('data-page-reveal', 'done')
    await expect(cards.first()).toHaveCSS('opacity', '1')
    await page.screenshot({ path: testInfo.outputPath(`cards-${width}.png`) })

    await hero.scrollIntoViewIfNeeded()
    await cards.first().scrollIntoViewIfNeeded()
    await expect(cards.first()).toHaveAttribute('data-page-reveal', 'done')
    expect(await cards.first().evaluate(element => element.getAnimations().length)).toBe(0)
    await expect(cards.first()).toHaveCSS('translate', 'none')
    await expect(page.locator('.arcade-game-grid')).toBeVisible()
    expect(await page.locator('.arcade-shell').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  })
}

test('keyboard focus reveals a card immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await mockUi(page)
  await page.goto('/')
  const card = page.locator('.arcade-game-card').first()
  await expect(card).toHaveAttribute('data-page-reveal', 'pending')
  await card.locator('a').focus()
  await expect(card).toHaveAttribute('data-page-reveal', 'done')
  await expect(card).toHaveCSS('opacity', '1')
  await expect(card.locator('a')).toBeFocused()
})

test('reduced motion disables reveals initially and when changed during a session', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockUi(page)
  await page.goto('/')
  const card = page.locator('.arcade-game-card').first()
  await expect(card).toBeVisible()
  await expect(card).toHaveCSS('opacity', '1')
  await expect(card).not.toHaveAttribute('data-page-reveal')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(card).toHaveAttribute('data-page-reveal', 'pending')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(card).toHaveCSS('opacity', '1')
  await expect(card).toHaveAttribute('data-page-reveal', 'done')
  await expect(page.locator('[data-page-reveal="pending"], [data-page-reveal="active"]')).toHaveCount(0)
})

test('content remains visible when IntersectionObserver is unavailable', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'IntersectionObserver', { value: undefined, configurable: true }) })
  await mockUi(page)
  await page.goto('/')
  const card = page.locator('.arcade-game-card').first()
  await expect(card).toHaveCSS('opacity', '1')
  await expect(card).not.toHaveAttribute('data-page-reveal')
})

test('Studio navigation reveals new cards inside its own scroll container', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio')
  const game = page.getByRole('button', { name: 'Kelola paket Pick A Side', exact: true })
  await game.click()
  const pack = page.locator('.studio-pack-card')
  await expect(pack).toHaveCount(1)
  await pack.scrollIntoViewIfNeeded()
  await expect(pack).toHaveAttribute('data-page-reveal', 'done')
  await expect(pack).toHaveCSS('opacity', '1')
  await page.getByRole('button', { name: 'Dashboard', exact: true }).click()
  const firstGame = page.locator('.studio-game-card').first()
  await firstGame.scrollIntoViewIfNeeded()
  await expect(firstGame).toHaveAttribute('data-page-reveal', 'done')
})

test('async catalog cards reveal while dialogs and gameplay keep their own motion', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.route('**/api/v1/utiplay/arcade/catalog?**', route => route.fulfill({ json: {
    data: Array.from({ length: 8 }, (_, index) => ({ id: `motion-${index}`, title: `Tantangan ${index + 1}`, description: 'Paket latihan.', subject: 'IPA', version: 1, questions_count: 10, types: ['multiple-choice'], ruleset: 'arcade.competitive.v4', cover: { preset: 'controller' } })),
    meta: { page: 1, last_page: 1, total: 8, subjects: ['IPA'] },
  } }))
  await page.goto('/?game=arcade')
  const cards = page.locator('.am-challenge-card')
  await expect(cards).toHaveCount(8)
  await cards.last().scrollIntoViewIfNeeded()
  await expect(cards.last()).toHaveAttribute('data-page-reveal', 'done')
  await expect(cards.last()).toHaveCSS('opacity', '1')
  await page.getByRole('button', { name: 'Pemanasan', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('[data-page-reveal]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Soal campuran', exact: true }).click()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()
  await expect(page.locator('.arcade-play [data-page-reveal]')).toHaveCount(0)
})
