import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { mockUi } from './fixtures/studio'
import { closeArcadeCover, openArcadeCover } from './fixtures/arcade-editor'
import type { ArcadeLeaderboard } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const lobby = '/?game=arcade&view=play'
const titles = ['Kenali Dunia Sekitarmu', 'English Quest', 'Misi Berhitung', 'Jelajah Kosakata']
const packs = titles.map((title, index) => ({ id: `pack-${index}`, title, description: ['Kenali gambar, temukan jawaban, dan taklukkan tantangannya.', 'Satu paket seru untuk mengasah kemampuan Bahasa Inggrismu.', 'Ayo uji ketelitian dan kemampuan berhitungmu!', 'Temukan kata, ingat pasangannya, dan rebut rekormu.'][index], subject: ['Pengetahuan Umum', 'Bahasa Inggris', 'Matematika', 'Bahasa Indonesia'][index], version: 1, questions_count: [12, 8, 15, 10][index], types: ['memory', 'multiple-choice'], ruleset: 'arcade.competitive.v2' }))

async function catalog(page: Page, packList: (typeof packs[number] & { short_code?: string })[] = packs, entries: ArcadeLeaderboard['entries'] = []) {
  await mockUi(page, 'guest')
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/leaderboard')) { await route.fulfill({ json: { data: { version: 1, ruleset: 'arcade.competitive.v2', entries, me: null } } }); return }
    if (url.pathname.endsWith('/catalog')) {
      const search = url.searchParams.get('search')?.toLowerCase() ?? ''
      const subject = url.searchParams.get('subject')
      const data = packList.filter((pack) => (!subject || pack.subject === subject) && pack.title.toLowerCase().includes(search))
      await route.fulfill({ json: { data, meta: { page: 1, last_page: 1, total: data.length, subjects: packList.map((pack) => pack.subject) } } }); return
    }
    const requested = url.pathname.split('/').at(-1)
    await route.fulfill({ json: { data: packList.find(pack => pack.id === requested || pack.short_code === requested) } })
  })
}

for (const viewer of ['guest', 'google'] as const) test(`${viewer} can see the student-only cover and is sent to NISN login to play`, async ({ page }) => {
  const pack = { ...packs[0], short_code: 'nisn123', requires_school_login: true }
  await catalog(page, [pack], [{ rank: 1, name: 'Siswa Juara', score: 250, is_me: false }])
  const schoolEntry = '/?view=login&return_to=%2Fa%2Fnisn123&school=1'
  const requests: string[] = []
  page.on('request', request => {
    if (/\/catalog\/[^/]+\/runs$/.test(new URL(request.url()).pathname)) requests.push(request.url())
  })
  if (viewer === 'google') {
    await page.route(API + '/api/v1/auth/session**', async route => {
      if (route.request().method() === 'OPTIONS') { await route.fallback(); return }
      if (route.request().method() === 'DELETE') {
        expect(new URL(route.request().url()).searchParams.get('return_to')).toBe(schoolEntry)
        await route.fulfill({ status: 204 })
        return
      }
      await route.fulfill({ json: { data: { id: 'google-member', name: 'Akun Google', status: 'active', profile_provider: 'google', auth_provider: 'google', identities: [], memberships: [] } } })
    })
  }

  await page.goto(lobby)
  await expect(page.getByRole('button', { name: `Lihat cover ${pack.title}`, exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Main dengan NISN', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: `Lihat cover ${pack.title}`, exact: true }).click()
  await expect(page.getByRole('heading', { name: pack.title, exact: true, level: 1 })).toBeVisible()

  await page.goto('/a/' + pack.short_code)
  await expect(page.getByRole('heading', { name: pack.title, exact: true, level: 1 })).toBeVisible()
  await expect(page.getByText(pack.description, { exact: true })).toBeVisible()
  await expect(page.getByText('Tantangan ini hanya bisa dimainkan dengan login NISN.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toHaveCount(0)
  const record = page.getByRole('button', { name: 'Lihat rekor tertinggi dan leaderboard', exact: true })
  await expect(record.getByText('Siswa Juara', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Leaderboard', exact: true }).click()
  const ranking = page.getByRole('dialog', { name: 'Leaderboard', exact: true })
  await expect(ranking.getByRole('list', { name: 'Peringkat pemain' })).toContainText('Siswa Juara')
  await page.keyboard.press('Escape')
  await expect(ranking).toBeHidden()
  if (viewer === 'guest') {
    await expect(page.getByRole('link', { name: 'Masuk dengan NISN', exact: true })).toHaveAttribute('href', schoolEntry)
  } else {
    await page.getByRole('button', { name: 'Ganti akun ke NISN', exact: true }).click()
    await expect(page).toHaveURL(url => url.searchParams.get('school') === '1' && url.searchParams.get('return_to') === '/a/nisn123')
  }
  expect(requests).toEqual([])
})

for (const width of [320, 360, 390, 1440]) test(`compact cards keep full details in a focus-restoring popup at ${width}px`, async ({ page }) => {
  const pack = { ...packs[0], title: 'Evaluasi Informatika: Microsoft Excel - Kelas IX', subject: 'Informatika', questions_count: 30,
    description: '30 tantangan pengolahan data, Sort dan Filter, grafik, serta IF, COUNTIF, dan SUMIF. '.repeat(6),
    ruleset: 'arcade.competitive.v6', flow: { mode: 'sprint', seconds: 900, bonusSeconds: 0, bonusCapSeconds: 0 },
    champion: { name: 'Muhammad Rizky Pratama', class_name: 'IX A', score: 12500 } }
  const other = { ...packs[1], title: 'Giving Advice: Saran Sehari-hari - Kelas IX MTs', description: '20 soal tingkat MTs tentang memberi saran. '.repeat(8),
    champion: { name: 'Siti Nurhaliza', class_name: null, score: 9800 } }
  await page.setViewportSize({ width, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await catalog(page, [pack, other])
  const starts: string[] = []
  page.on('request', request => { if (request.method() === 'POST' && /\/catalog\/[^/]+\/runs$/.test(new URL(request.url()).pathname)) starts.push(request.url()) })
  await page.goto(lobby)
  const cards = page.getByRole('list', { name: 'Paket tantangan Arcade' })
  await expect(cards.locator('li')).toHaveCount(2)
  const champion = cards.getByRole('button', { name: `Juara ${pack.title}: Muhammad Rizky Pratama. Lihat leaderboard`, exact: true })
  await expect(champion).toContainText('Muhammad Rizky Pratama')
  await expect(champion).toContainText('12.500')
  await cards.scrollIntoViewIfNeeded()
  expect(await cards.evaluate(root => [root, ...root.querySelectorAll('li, button')].every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true)
  await expect(cards.getByText(pack.description, { exact: true })).toHaveCount(0)
  if (width <= 600) {
    const heights = await cards.locator('li').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height))
    expect(Math.max(...heights)).toBeLessThan(400)
    expect(await cards.locator('button').evaluateAll(nodes => nodes.every(node => {
      const box = node.getBoundingClientRect()
      return box.width >= 44 && box.height >= 44
    }))).toBe(true)
  }
  await page.screenshot({ path: `test-results/arcade-compact-cards-${width}.png` })
  const info = cards.getByRole('button', { name: `Info tantangan ${pack.title}`, exact: true })
  await info.click()
  const scrollBefore = await page.locator('.am-hub-shell').evaluate(root => root.scrollTop)
  const dialog = page.getByRole('dialog', { name: 'Info dan cara main', exact: true })
  await expect(dialog.getByRole('heading', { name: pack.title, exact: true })).toBeVisible()
  await expect(dialog.getByText(pack.description, { exact: true })).toBeVisible()
  await expect(dialog.getByText('Sprint: 15 menit total.', { exact: false })).toContainText('Tanpa bonus waktu.')
  await expect(dialog.getByRole('button', { name: 'Tutup detail' })).toBeFocused()
  expect(await dialog.evaluate(root => root.scrollWidth <= root.clientWidth)).toBe(true)
  expect(starts).toEqual([])
  expect(new URL(page.url()).searchParams.has('pack')).toBe(false)
  await page.screenshot({ path: `test-results/arcade-compact-info-${width}.png` })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(info).toBeFocused()
  expect(await page.locator('.am-hub-shell').evaluate(root => root.scrollTop)).toBe(scrollBefore)
  await cards.locator('.am-play-button').first().click()
  await expect(page).toHaveURL(/pack=pack-0/)
  await expect(page.getByRole('heading', { name: pack.title, exact: true })).toBeVisible()
})

for (const width of [1440, 768, 390, 320]) test(`published pack titles and counts remain readable at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: width > 1000 ? 1100 : 844 })
  await catalog(page)
  await page.goto(lobby)
  await expect(page.getByRole('list', { name: 'Paket tantangan Arcade' }).locator('li')).toHaveCount(4)
  await expect(page.getByRole('heading', { name: titles[0], exact: true })).toBeVisible()
  await expect(page.getByText('12 soal', { exact: false })).toBeVisible()
  const layout = await page.locator('.am-hub-shell').evaluate((shell) => ({
    fits: shell.scrollWidth <= shell.clientWidth,
    columns: getComputedStyle(shell.querySelector('.am-catalog')!).gridTemplateColumns.split(' ').length,
    sprites: Array.from(shell.querySelectorAll<HTMLElement>('.am-challenge-art')).map((art) => {
      const artBox = art.getBoundingClientRect()
      const sprite = art.querySelector<HTMLElement>('.am-cover-sprite')!
      const spriteBox = sprite.getBoundingClientRect()
      return {
        square: Math.abs(spriteBox.width - spriteBox.height) <= 1,
        artHeight: Math.round(artBox.height),
        spriteHeight: Math.round(spriteBox.height),
        centerOffsetX: Math.abs((spriteBox.left + spriteBox.right) / 2 - (artBox.left + artBox.right) / 2),
        centerOffsetY: Math.abs((spriteBox.top + spriteBox.bottom) / 2 - (artBox.top + artBox.bottom) / 2),
      }
    }),
  }))
  expect(layout.fits).toBe(true)
  expect(layout.columns).toBe(width === 1440 ? 4 : width === 320 ? 1 : 2)
  for (const sprite of layout.sprites) {
    expect(sprite.square).toBe(true)
    expect(sprite.spriteHeight).toBeLessThanOrEqual(width <= 600 ? sprite.artHeight : sprite.artHeight + 10)
    expect(sprite.centerOffsetX).toBeLessThanOrEqual(sprite.spriteHeight * 0.08)
    expect(sprite.centerOffsetY).toBeLessThanOrEqual(sprite.spriteHeight * 0.14)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.screenshot({ path: `test-results/arcade-catalog-${width}.png` })
  if (width <= 768) {
    await page.locator('.am-catalog').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/arcade-cards-${width}.png` })
  }
})

test('the champion strip shows the top student and opens that pack leaderboard', async ({ page }) => {
  const pack = { ...packs[0], champion: { name: 'Muhammad Rizky Pratama', class_name: 'IX A', score: 12500 } }
  await catalog(page, [pack], [{ rank: 1, name: 'Muhammad Rizky Pratama', class_name: 'IX A', score: 12500, is_me: false }])
  await page.goto(lobby)
  const strip = page.getByRole('button', { name: `Juara ${pack.title}: Muhammad Rizky Pratama. Lihat leaderboard`, exact: true })
  await expect(strip).toContainText('Muhammad Rizky Pratama')
  await expect(strip).toContainText('Juara 1 · Kelas IX A')
  await expect(strip).toContainText('12.500')
  await strip.click()
  await expect(page).toHaveURL(/pack=pack-0/)
  const ranking = page.getByRole('dialog', { name: 'Leaderboard', exact: true })
  await expect(ranking.getByRole('list', { name: 'Peringkat pemain' })).toContainText('Muhammad Rizky Pratama')
})

test('catalog filters and pack-specific rankings work together', async ({ page }) => {
  await catalog(page)
  await page.goto(lobby)
  await page.evaluate(async () => { await document.fonts.ready })
  await page.getByRole('searchbox', { name: 'Cari tantangan' }).fill('English')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await expect(page.locator('.am-catalog > li')).toHaveClass(/am-challenge-blue/)
  await expect(page.getByRole('button', { name: 'Lihat Papan Peringkat', exact: true })).toHaveCount(0)
  const rankingButton = page.getByRole('button', { name: 'Lihat leaderboard English Quest', exact: true })
  await rankingButton.scrollIntoViewIfNeeded()
  // Measure at activation: browser focus/auto-scroll can move the card before the click.
  await rankingButton.evaluate(button => button.addEventListener('click', () => {
    document.documentElement.dataset.catalogOrigin = String(document.querySelector('.am-hub-shell')?.scrollTop ?? 0)
  }, { once: true }))
  await rankingButton.click()
  const origin = Number(await page.locator('html').getAttribute('data-catalog-origin'))
  await expect(page).toHaveURL(/pack=pack-1/)
  await expect(page.getByRole('heading', { name: 'Leaderboard', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Semua tantangan', exact: true }).click()
  await expect.poll(() => page.locator('.am-hub-shell').evaluate(shell => shell.scrollTop)).toBe(origin)
  await expect(rankingButton).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Main Sekarang', exact: true })).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan' })).toHaveValue('English')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await page.getByRole('searchbox', { name: 'Cari tantangan' }).fill('')
  await page.getByRole('button', { name: 'Matematika', exact: true }).click()
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Misi Berhitung', exact: true })).toBeVisible()
})

for (const width of [1440, 768, 390, 320]) test(`warmup stays in a separate accessible panel at ${width}px`, async ({ page }) => {
  const height = width === 320 ? 740 : 844
  await page.setViewportSize({ width, height })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await catalog(page)
  await page.goto(lobby)
  await expect(page.getByRole('heading', { name: 'Pilih jenis permainan', exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Buka Cari Kata mandiri', exact: true })).toHaveCount(0)
  const explore = page.getByRole('button', { name: 'Jelajahi Tantangan', exact: true })
  await explore.click()
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true })).toBeInViewport()
  const headingBounds = await page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true }).boundingBox()
  const headerBounds = await page.getByRole('banner').boundingBox()
  expect(headingBounds!.y).toBeGreaterThanOrEqual(headerBounds!.y + headerBounds!.height)
  await page.screenshot({ path: `test-results/arcade-challenges-focused-${width}.png` })
  await page.getByRole('searchbox', { name: 'Cari tantangan' }).fill('English')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  const warmup = page.getByRole('button', { name: 'Pemanasan', exact: true })
  await warmup.click()
  const dialog = page.getByRole('dialog', { name: 'Pemanasan dulu?', exact: true })
  const close = dialog.getByRole('button', { name: 'Tutup detail', exact: true })
  await expect(close).toBeFocused()
  await expect(dialog.getByText('Tanpa akun · Tidak masuk leaderboard', { exact: true })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Soal campuran', exact: true })).toBeFocused()
  const bounds = await dialog.boundingBox()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(height)
  if (width <= 600) expect(bounds!.y + bounds!.height).toBeCloseTo(height, 0)
  await page.screenshot({ path: `test-results/arcade-warmup-${width}.png` })
  await dialog.getByRole('button', { name: 'Pilih jenis soal', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Pilih jenis soal', exact: true })).toBeFocused()
  const scrollbar = await dialog.locator('.game-dialog-body').evaluate(body => ({
    width: getComputedStyle(body, '::-webkit-scrollbar').width,
    track: getComputedStyle(body, '::-webkit-scrollbar-track').backgroundColor,
    thumb: getComputedStyle(body, '::-webkit-scrollbar-thumb').backgroundImage,
    arrows: getComputedStyle(body, '::-webkit-scrollbar-button').display,
  }))
  expect(parseFloat(scrollbar.width)).toBeLessThanOrEqual(6)
  expect(scrollbar.track).not.toBe('rgb(255, 255, 255)')
  expect(scrollbar.thumb).toContain('linear-gradient')
  expect(scrollbar.arrows).toBe('none')
  expect(await dialog.evaluate(root => [root, ...Array.from(root.querySelectorAll('button, h3, p'))].every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true)
  await dialog.getByRole('button', { name: 'Latihan Tebak Audio', exact: true }).scrollIntoViewIfNeeded()
  await expect(dialog.getByRole('button', { name: 'Latihan Tebak Audio', exact: true })).toBeInViewport()
  await page.screenshot({ path: `test-results/arcade-warmup-types-${width}.png` })
  await dialog.getByRole('button', { name: 'Pilihan pemanasan', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'Pilih jenis soal', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(warmup).toBeFocused()
  await expect(page.getByRole('searchbox', { name: 'Cari tantangan' })).toHaveValue('English')
  await expect(page.locator('.am-catalog > li')).toHaveCount(1)
  await warmup.click()
  await page.getByRole('button', { name: 'Soal campuran', exact: true }).click()
  await expect(page).toHaveURL(/demo=mixed/)
  await expect(page.getByRole('heading', { name: 'Arcade Campuran', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('an empty catalog opens the same warmup panel', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.route(API + '/api/v1/utiplay/arcade/catalog?**', route => route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1, total: 0, subjects: [] } } }))
  await page.goto(lobby)
  await page.getByRole('button', { name: 'Coba pemanasan', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Pemanasan dulu?', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Coba pemanasan', exact: true })).toBeFocused()
})

test('Arcade leads the landing grid and retains the same launch route', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto('/#games')
  await expect(page.locator('.arcade-game-card[data-mode="arcade"]').getByRole('link', { name: 'Mainkan Arcade', exact: true })).toHaveAttribute('href', '?game=arcade&view=play')
})

test('a card can be shared to WhatsApp and the recipient returns to that pack after login', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await catalog(page)
  await page.addInitScript(() => {
    let text = ''
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value: string) => { text = value },
      readText: async () => text,
    } })
  })
  let signedIn = false
  await page.route(`${API}/api/v1/auth/session`, route => signedIn
    ? route.fulfill({ json: { data: { id: 'player', name: 'Siswa Arcade', status: 'active', memberships: [], identities: [] } } })
    : route.fulfill({ status: 401, json: {} }))

  await page.goto(`${lobby}&search=English`)
  const button = page.getByRole('button', { name: `Bagikan ${titles[1]}`, exact: true })
  await button.click()
  const dialog = page.getByRole('dialog', { name: 'Bagikan tantangan' })
  const destination = `${lobby}&pack=pack-1`
  const sharedUrl = new URL(destination, page.url()).href
  await expect(dialog.getByRole('heading', { name: titles[1] })).toBeVisible()
  await expect(dialog.getByRole('textbox', { name: 'Tautan tantangan' })).toHaveValue(sharedUrl)
  const whatsapp = new URL((await dialog.getByRole('link', { name: 'Bagikan ke WhatsApp' }).getAttribute('href'))!)
  expect(whatsapp.origin).toBe('https://wa.me')
  expect(whatsapp.searchParams.get('text')).toBe(`Ayo main ${titles[1]} di UtiPlay Arcade!\n${sharedUrl}`)
  await dialog.getByRole('button', { name: 'Salin tautan' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Tautan disalin.')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(sharedUrl)
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()

  await page.route(`${API}/auth/uticlass/redirect?**`, async route => {
    const returnTo = new URL(route.request().url()).searchParams.get('return_to')
    expect(returnTo).toBe(destination)
    signedIn = true
    const callback = new URL('/auth/callback', sharedUrl)
    callback.searchParams.set('return_to', returnTo!)
    await route.fulfill({ status: 302, headers: { location: callback.href } })
  })
  await page.goto(sharedUrl)
  await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Masuk & mainkan' }).click()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe(destination)
  await page.getByRole('link', { name: 'Masuk langsung lewat UtiClass', exact: true }).click()
  await expect(page).toHaveURL(sharedUrl)
  await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeEnabled()
})

test('a pack with short_code shares a short /a/ link that opens directly, survives login, and returns to lobby', async ({ page }) => {
  const shortPacks = packs.map((pack, index) => ({ ...pack, short_code: `k7m9x2${index}` }))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockUi(page, 'guest')
  let signedIn = false
  await page.route(`${API}/api/v1/auth/session`, route => signedIn
    ? route.fulfill({ json: { data: { id: 'player', name: 'Siswa Arcade', status: 'active', memberships: [], identities: [] } } })
    : route.fulfill({ status: 401, json: {} }))
  await page.route(API + '/api/v1/utiplay/arcade/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/leaderboard')) { await route.fulfill({ json: { data: { version: 1, ruleset: 'arcade.competitive.v2', entries: [], me: null } } }); return }
    if (url.pathname.endsWith('/catalog')) {
      const search = url.searchParams.get('search')?.toLowerCase() ?? ''
      const data = shortPacks.filter((pack) => pack.title.toLowerCase().includes(search))
      await route.fulfill({ json: { data, meta: { page: 1, last_page: 1, total: data.length, subjects: shortPacks.map((pack) => pack.subject) } } }); return
    }
    const slug = url.pathname.split('/').pop()?.toLowerCase()
    const match = shortPacks.find((pack) => pack.id === slug || pack.short_code === slug)
    await route.fulfill({ status: match ? 200 : 404, json: match ? { data: match } : { message: 'Not found' } })
  })

  await page.goto(`${lobby}&search=English`)
  await page.getByRole('button', { name: `Bagikan ${titles[1]}`, exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Bagikan tantangan' })
  const shortUrl = new URL('/a/k7m9x21', page.url()).href
  await expect(dialog.getByRole('textbox', { name: 'Tautan tantangan' })).toHaveValue(shortUrl)
  const whatsapp = new URL((await dialog.getByRole('link', { name: 'Bagikan ke WhatsApp' }).getAttribute('href'))!)
  expect(whatsapp.searchParams.get('text')).toBe(`Ayo main ${titles[1]} di UtiPlay Arcade!\n${shortUrl}`)

  await page.goto(shortUrl)
  await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  const coverShare = page.getByRole('button', { name: `Bagikan ${titles[1]}`, exact: true })
  await coverShare.click()
  await expect(dialog.getByRole('textbox', { name: 'Tautan tantangan' })).toHaveValue(shortUrl)
  await expect(dialog.getByRole('link', { name: 'Bagikan ke WhatsApp' })).toHaveAttribute('href', whatsapp.href)
  await page.keyboard.press('Escape')
  await expect(coverShare).toBeFocused()
  expect(await page.locator('.am-stage-header').evaluate(header => header.scrollWidth <= header.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Semua tantangan', exact: true }).click()
  await expect(page).toHaveURL(/\/\?game=arcade&view=play$/)
  await expect(page.getByRole('heading', { name: 'Pilih Tantanganmu', exact: true })).toBeVisible()

  await page.route(`${API}/auth/uticlass/redirect?**`, async route => {
    const returnTo = new URL(route.request().url()).searchParams.get('return_to')
    expect(returnTo).toBe('/?game=arcade&view=play&pack=k7m9x21')
    signedIn = true
    const callback = new URL('/auth/callback', shortUrl)
    callback.searchParams.set('return_to', returnTo!)
    await route.fulfill({ status: 302, headers: { location: callback.href } })
  })

  await page.goto(shortUrl)
  await page.getByRole('link', { name: 'Masuk & mainkan' }).click()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe('/a/k7m9x21')
  await page.getByRole('link', { name: 'Masuk langsung lewat UtiClass', exact: true }).click()
  await expect(page).toHaveURL(/\/\?game=arcade&view=play&pack=k7m9x21$/)
  await expect(page.getByRole('heading', { name: titles[1], exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mainkan', exact: true })).toBeEnabled()
})

test('catalog shows a published upload in full and falls back if an image is unavailable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await catalog(page)
  await page.route('**/missing-cover.webp', route => route.fulfill({ status: 404 }))
  await page.route(API + '/api/v1/utiplay/arcade/catalog?**', async (route) => {
    const data = [
      { ...packs[0], cover: { preset: 'cards', image: '/assets/arcade/lobby-hero.webp' } },
      { ...packs[1], cover: { preset: 'camera', image: '/missing-cover.webp' } },
    ]
    await route.fulfill({ json: { data, meta: { page: 1, last_page: 1, total: data.length, subjects: [] } } })
  })
  await page.goto(lobby)
  const cards = page.getByRole('list', { name: 'Paket tantangan Arcade' })
  const uploaded = cards.getByRole('listitem').filter({ hasText: titles[0] })
  const missing = cards.getByRole('listitem').filter({ hasText: titles[1] })
  await cards.scrollIntoViewIfNeeded()
  const image = uploaded.locator('.am-challenge-art img')
  await expect(image).toHaveAttribute('data-cover-loaded', 'true')
  await expect(image).toHaveCSS('object-fit', 'contain')
  const frame = await uploaded.locator('.am-challenge-art').boundingBox()
  expect(frame!.width / frame!.height).toBeCloseTo(16 / 9, 2)
  await expect(missing.locator('img[hidden]')).toHaveCount(1)
  await expect(missing.locator('.am-cover-camera')).toBeVisible()
  await expect(uploaded.getByRole('heading', { name: titles[0], exact: true })).toBeVisible()
  await cards.screenshot({ path: 'test-results/arcade-covers-mobile.png' })
})

test('teacher switches preset, uploads, saves and reopens a cover', async ({ page }) => {
  test.slow(true, 'Processes a large image, then saves and reopens the account draft')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockUi(page)
  let saved: Record<string, unknown> | null = null
  await page.route(API + '/api/v1/utiplay/arcade/packs**', async (route) => {
    if (route.request().method() === 'POST') {
      saved = { ...route.request().postDataJSON(), id: 'cover-pack', revision: 1, status: 'draft', published_version: null, questions_count: 3 }
      await route.fulfill({ json: { data: saved } }); return
    }
    await route.fulfill({ json: { data: saved } })
  })
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await openArcadeCover(page)
  await page.getByRole('radio', { name: 'Kartu kata', exact: true }).check()
  await expect(page.getByRole('radio', { name: 'Kartu kata', exact: true })).toBeChecked()
  const upload = page.getByLabel('Unggah cover sendiri', { exact: true })
  const preview = page.locator('.am-cover-preview img')
  const smallFile = 'public/assets/arcade/lobby-hero.webp'
  await upload.setInputFiles(smallFile)
  await expect(page.getByRole('button', { name: 'Gunakan ilustrasi bawaan', exact: true })).toBeVisible()
  const original = `data:image/webp;base64,${(await readFile(smallFile)).toString('base64')}`
  expect(await preview.getAttribute('src') === original).toBe(true)

  const largePng = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4800
    canvas.height = 2700
    const context = canvas.getContext('2d')!
    const pixels = context.createImageData(800, 400)
    let seed = 23
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      pixels.data[offset] = seed >>> 24
      pixels.data[offset + 1] = (seed >>> 16) & 255
      pixels.data[offset + 2] = (seed >>> 8) & 255
      pixels.data[offset + 3] = 255
    }
    context.putImageData(pixels, 1500, 800)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  const buffer = Buffer.from(largePng, 'base64')
  expect(buffer.length).toBeGreaterThan(750 * 1024)
  await upload.setInputFiles({ name: 'large-cover.png', mimeType: 'image/png', buffer })
  await expect(page.getByRole('button', { name: 'Gunakan ilustrasi bawaan', exact: true })).toBeEnabled()
  const compressed = (await preview.getAttribute('src'))!
  expect(compressed === original).toBe(false)
  expect(Buffer.from(compressed.split(',')[1], 'base64').length).toBeLessThanOrEqual(200 * 1024)
  await page.locator('.am-cover-editor').scrollIntoViewIfNeeded()
  await expect(preview).toHaveAttribute('data-cover-loaded', 'true')
  await expect(page.locator('.am-cover-preview .am-cover-sprite')).toBeHidden()
  const size = await preview.evaluate((img: HTMLImageElement) => ({ width: img.naturalWidth, height: img.naturalHeight }))
  expect(size.width).toBeLessThanOrEqual(1600)
  expect(size.width / size.height).toBeCloseTo(16 / 9, 2)
  await expect(preview).toHaveCSS('object-fit', 'contain')
  await expect(page.locator('.am-cover-preview .am-pack-cover')).toHaveCSS('aspect-ratio', '16 / 9')
  expect(await preview.getAttribute('src') === compressed).toBe(true)
  await page.screenshot({ path: 'test-results/arcade-cover-editor-desktop.png' })
  await closeArcadeCover(page)
  await page.getByRole('button', { name: 'Simpan ke akun', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true })).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Semua perubahan tersimpan di akun.' })).toBeVisible()
  expect(saved).toMatchObject({ cover: { preset: 'cards', image: compressed } })
  await page.setViewportSize({ width: 320, height: 844 })
  await openArcadeCover(page)
  await page.locator('.am-cover-editor').scrollIntoViewIfNeeded()
  expect(await page.locator('.studio-body').evaluate((body) => body.scrollWidth <= body.clientWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/arcade-cover-editor-mobile.png' })
  await page.getByRole('button', { name: 'Gunakan ilustrasi bawaan', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Kartu kata', exact: true })).toBeChecked()
  await expect(page.locator('.am-cover-preview img')).toHaveCount(0)
})

test('invalid upload keeps the current cover and shows a useful error', async ({ page }) => {
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await openArcadeCover(page)
  await page.getByRole('radio', { name: 'Kamera', exact: true }).check()
  const upload = page.getByLabel('Unggah cover sendiri', { exact: true })
  await upload.setInputFiles({ name: 'cover.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
  await expect(page.getByRole('alert')).toHaveText('Pilih cover berformat PNG, JPG, atau WebP.')
  await upload.setInputFiles({ name: 'rusak.png', mimeType: 'image/png', buffer: Buffer.from('gambar rusak') })
  await expect(page.getByRole('alert')).toHaveText('Berkas cover tidak bisa dibaca. Coba pilih gambar lain.')
  await expect(page.getByRole('radio', { name: 'Kamera', exact: true })).toBeChecked()
})
