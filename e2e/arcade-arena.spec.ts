import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const lobby = '/?game=arcade&view=play'
const packs = [
  { id: 'sprint-ipa', title: 'Planet Sprint', subject: 'IPA', mode: 'sprint' },
  { id: 'staged-ipa', title: 'Jelajah Planet', subject: 'IPA', mode: 'staged' },
  { id: 'learn-ipa', title: 'Pahami Planet', subject: 'IPA', mode: 'learn' },
  { id: 'sprint-bahasa', title: 'English Sprint', subject: 'Bahasa Inggris', mode: 'sprint' },
  { id: 'legacy', title: 'Pemanasan Lama', subject: 'IPA', mode: undefined },
].map(pack => ({ ...pack, version: 1, ruleset: 'arcade.competitive.v4', questions_count: 10, description: '', types: ['memory', 'multiple-choice'], cover: { preset: 'controller' },
  ...(pack.mode ? { flow: { mode: pack.mode, seconds: 180, bonusSeconds: 10, bonusCapSeconds: 60 } } : {}) }))
async function setup(page: Page) {
  await mockUi(page, 'guest')
  await page.route(API + '/api/v1/utiplay/arcade/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/leaderboard')) return route.fulfill({ json: { data: { version: 1, ruleset: 'arcade.competitive.v4', entries: [], me: null } } })
    if (!url.pathname.endsWith('/catalog')) return route.fulfill({ json: { data: packs.find(pack => url.pathname.endsWith('/' + pack.id)) } })
    const mode = url.searchParams.get('mode'), subject = url.searchParams.get('subject'), search = url.searchParams.get('search')?.toLowerCase() ?? ''
    const data = packs.filter(pack => (!mode || (pack.mode ?? 'learn') === mode) && (!subject || pack.subject === subject) && pack.title.toLowerCase().includes(search))
    return route.fulfill({ json: { data, meta: { total: data.length, page: 1, last_page: 1, subjects: ['IPA', 'Bahasa Inggris'] } } })
  })
}

for (const width of [1440, 768, 390, 320]) test(`arena selection keeps labels visible and fits ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 })
  await setup(page)
  await page.goto(lobby)
  const arena = page.getByRole('group', { name: 'Pilih arena permainan', exact: true })
  await expect(arena.getByRole('button')).toHaveCount(4)
  await arena.scrollIntoViewIfNeeded()
  const sprint = arena.getByRole('button', { name: 'Sprint', exact: true })
  await sprint.click()
  await expect(sprint).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.am-catalog > li')).toHaveCount(2)
  await expect.poll(() => page.locator('.am-hub-shell').evaluate(shell => shell.scrollWidth <= shell.clientWidth)).toBe(true)
  await expect.poll(() => arena.evaluate(root => {
    return Array.from(root.querySelectorAll<HTMLElement>('.am-arena-copy')).every(copy => copy.scrollWidth <= copy.clientWidth)
  })).toBe(true)
  await expect(page.locator('[data-arcade-pack="sprint-ipa"] .am-mode-badge')).toContainText('Sprint')
  await expect(page.locator('[data-arcade-pack="sprint-ipa"] .am-card-duration')).toHaveText('3 menit total')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.screenshot({ path: `test-results/arcade-arena-${width}.png` })
})

test('mode combines with mapel and search, then survives opening a pack, returning, and reloading', async ({ page }) => {
  await setup(page)
  await page.goto(lobby)
  await page.getByRole('button', { name: 'Sprint', exact: true }).click()
  await page.getByRole('button', { name: 'IPA', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Cari tantangan', exact: true }).fill('Planet')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await page.getByRole('button', { name: 'Main Sekarang', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Planet Sprint', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Semua tantangan', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sprint', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'IPA', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan', exact: true })).toHaveValue('Planet')
  expect(new URL(page.url()).searchParams.get('mode')).toBe('sprint')
  await page.reload()
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Sprint', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan', exact: true })).toHaveValue('Planet')
})

test('empty combinations can reset filters and legacy packs appear under Belajar', async ({ page }) => {
  await setup(page)
  await page.goto(lobby + '&mode=learn')
  await expect(page.locator('.am-catalog > li')).toHaveCount(2)
  await expect(page.locator('[data-arcade-pack="legacy"] .am-mode-badge')).toHaveText('Belajar')
  await page.getByRole('button', { name: 'Bahasa Inggris', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tantangannya belum ketemu', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Reset filter', exact: true }).click()
  await expect(page.locator('.am-catalog > li')).toHaveCount(5)
  await expect(page.getByRole('button', { name: 'Semua Arena', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(new URL(page.url()).searchParams.has('mode')).toBe(false)
})

test('keyboard selection works and reduced motion disables arena effects', async ({ page }) => {
  await setup(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(lobby)
  const staged = page.getByRole('button', { name: 'Per Babak', exact: true })
  await staged.focus()
  await page.keyboard.press('Enter')
  await expect(staged).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  expect(await staged.locator('.am-arena-icon').evaluate(icon => getComputedStyle(icon).animationName)).toBe('none')
  expect(await staged.locator('.am-arena-flash').evaluate(flash => getComputedStyle(flash).display)).toBe('none')
})
