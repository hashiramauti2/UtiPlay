import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { PlaySession } from '../src/services/play-api'

const API = 'http://127.0.0.1:8010'
const publicSession: PlaySession = {
  id: 'public-user', name: 'Public Player', email: 'player@example.test', status: 'active',
  capabilities: { studio: false },
  identities: [{ provider: 'google', issuer: 'https://accounts.google.com', subject: 'google-test-subject', email: 'player@example.test' }],
  memberships: [{ organization: { id: 'public-org', name: 'UtiPlay Public', slug: 'utiplay-public', type: 'community' }, role: 'member', status: 'active' }],
}

for (const provider of ['google', 'uticlass'] as const) {
  for (const width of [390, 1440]) {
    test(`${provider} profile photo and management link work at ${width}px`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 844 })
      const { state } = await mockAuth(page, true)
      state.session = {
        ...publicSession, auth_provider: provider, profile_provider: provider, avatar_url: '/api/v1/auth/avatar?v=test-photo',
        identities: [{ ...publicSession.identities[0], provider, issuer: provider === 'uticlass' ? 'https://class.utiverse.app' : 'https://accounts.google.com' }],
      }
      await context.addCookies([{ name: 'utiplay_session', value: 'test-profile-session', url: API }])
      const avatarRequests: string[] = []
      await page.route(`${API}/api/v1/auth/avatar**`, async (route) => {
        avatarRequests.push(route.request().url())
        expect(route.request().headers().cookie).toContain('utiplay_session=test-profile-session')
        await route.fulfill({ contentType: 'image/jpeg', body: readFileSync(new URL('./fixtures/profile-avatar.jpg', import.meta.url)) })
      })

      await page.goto('/')

      const photo = page.locator('.account-menu > summary .account-avatar img')
      await expect(photo).toBeVisible()
      await expect(photo).toHaveAttribute('src', /^blob:/)
      await expect.poll(() => photo.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)
      await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()
      await expect(page.locator('.account-profile .account-avatar img')).toHaveAttribute('src', await photo.getAttribute('src') as string)
      await expect(page.locator('.account-email')).toContainText('player@example.test')
      await expect(page.locator('.account-email')).toContainText(`Masuk dengan ${provider === 'google' ? 'Google' : 'UtiClass'}`)
      await expect(page.locator('.account-avatar-provider')).toHaveCount(2)
      const label = provider === 'uticlass' ? 'UtiClass' : 'Google'
      await expect(page.getByText(`Profil mengikuti ${label}`, { exact: true })).toBeVisible()
      await expect(page.getByRole('link', { name: `Kelola profil di ${label}` })).toHaveAttribute('href',
        provider === 'uticlass' ? 'https://class.utiverse.app/settings?tab=profile' : 'https://myaccount.google.com/personal-info')
      expect(avatarRequests).toContain(`${API}/api/v1/auth/avatar?v=test-photo`)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await page.screenshot({ path: `test-results/profile-${provider}-${width}.png`, fullPage: false })
    })
  }
}

for (const provider of ['google', 'uticlass'] as const) {
  for (const failure of ['missing', 'unreadable'] as const) {
    test(`${provider} ${failure} photo uses a provider-specific game avatar and keeps the menu usable`, async ({ page }) => {
      const { state } = await mockAuth(page, true)
      state.session = { ...publicSession, profile_provider: provider, avatar_url: '/api/v1/auth/avatar?v=failed-photo' }
      await page.route(`${API}/api/v1/auth/avatar**`, (route) => route.fulfill({
        status: failure === 'missing' ? 404 : 200, contentType: 'image/jpeg', body: failure === 'missing' ? '' : 'invalid image',
      }))
      const avatarResponse = page.waitForResponse((response) => response.url().includes('/api/v1/auth/avatar'))

      await page.goto('/')
      await avatarResponse

      const avatar = page.locator('.account-menu > summary .account-avatar')
      await expect(avatar.locator('img')).toHaveAttribute('src', '/assets/brand/utiplay-mark.png')
      await expect(avatar).toHaveClass(/is-game-avatar/)
      await expect(page.locator('.account-menu > summary .account-avatar-provider')).toHaveAttribute('title', provider === 'google' ? 'Google' : 'UtiClass')
      await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeVisible()
    })
  }
}

test('external profile photo URL is ignored without requesting a third party', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  state.session = { ...publicSession, avatar_url: 'https://attacker.test/photo' }
  const externalRequests: string[] = []
  await page.route('https://attacker.test/**', async (route) => { externalRequests.push(route.request().url()); await route.abort() })

  await page.goto('/')

  await expect(page.getByRole('button', { name: 'Menu akun Public Player', exact: true })).toBeVisible()
  await expect(page.locator('.account-menu > summary .account-avatar img')).toHaveAttribute('src', '/assets/brand/utiplay-mark.png')
  expect(externalRequests).toEqual([])
})

for (const provider of ['google', 'uticlass'] as const) {
  for (const width of [320, 390, 1366]) {
    test(`${provider} player card shows the active email and distinct fallback at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 1366 ? 617 : 740 })
      const { state } = await mockAuth(page, true)
      const email = `${'nama.pemain.yang.panjang.'.repeat(2)}${provider}@example.test`
      state.session = {
        ...publicSession, name: 'Pemain UtiPlay dengan Nama yang Sangat Panjang', auth_provider: provider, profile_provider: provider, email: 'canonical@example.test',
        identities: [
          { provider: 'google', issuer: 'https://accounts.google.com', subject: 'google', email: provider === 'google' ? email : 'other-google@example.test' },
          { provider: 'uticlass', issuer: 'https://class.utiverse.app', subject: 'school', email: provider === 'uticlass' ? email : 'other-school@example.test' },
        ],
      }
      await page.goto('/')
      const trigger = page.getByRole('button', { name: `Menu akun ${state.session.name}`, exact: true })
      await expect(trigger).toHaveAccessibleDescription(`Masuk dengan ${provider === 'google' ? 'Google' : 'UtiClass'}`)
      await trigger.click()
      const card = page.locator('.account-player-card')
      await expect(card.getByText(email, { exact: true })).toBeVisible()
      await expect(card.getByText('Akun UtiPlay · Member', { exact: true })).toBeVisible()
      await expect(trigger.getByText('Superadmin')).toHaveCount(0)
      await expect(card).not.toContainText('canonical@example.test')
      await expect(card).not.toContainText('other-google@example.test')
      await expect(card).not.toContainText('other-school@example.test')
      await expect(card.locator('.account-avatar-frame')).toHaveClass(new RegExp(`account-avatar-${provider}`))
      await expect(card.locator('.account-avatar-mascot')).toBeVisible()
      await expect(card.locator('.account-avatar-cap')).toHaveCount(provider === 'uticlass' ? 1 : 0)
      await expect(card.getByRole('link', { name: 'Studio saya' })).toHaveCount(0)
      await expect(card.getByRole('button', { name: 'Keluar', exact: true })).toBeInViewport()
      expect(await card.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await page.screenshot({ path: `test-results/player-card-${provider}-${width}.png` })
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      await expect(card).not.toBeVisible()
      await trigger.press('Enter')
      await expect(card).toBeVisible()
      await page.mouse.click(5, 5)
      await expect(card).not.toBeVisible()
    })
  }
}

for (const width of [390, 1440]) {
  test(`Superadmin sees the Utiverse sign-in and Google profile separately at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    const { state } = await mockAuth(page, true)
    state.session = {
      ...publicSession,
      auth_provider: 'utiverse',
      profile_provider: 'google',
      capabilities: { studio: false, superadmin: true },
      identities: [...publicSession.identities, {
        provider: 'utiverse', issuer: 'https://id.utiverse.test', subject: 'utiverse-player', email: 'admin@example.test',
      }],
    }

    await page.goto('/')
    const trigger = page.getByRole('button', { name: 'Menu akun Public Player', exact: true })
    await expect(trigger).toHaveAccessibleDescription('Masuk dengan Utiverse')
    if (width === 1440) await expect(trigger.getByText('Superadmin', { exact: true })).toBeVisible()
    await trigger.click()

    const card = page.locator('.account-player-card')
    await expect(card.getByText('Akun UtiPlay · Superadmin', { exact: true })).toBeVisible()
    await expect(card.getByText('Masuk dengan Utiverse', { exact: true })).toBeVisible()
    await expect(card.getByText('admin@example.test', { exact: true })).toBeVisible()
    await expect(card.getByText('Profil mengikuti Google', { exact: true })).toBeVisible()
    await expect(card.getByText('player@example.test', { exact: true })).toHaveCount(0)
    expect(await card.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  })
}

test('player with a legacy session sees the profile without a guessed sign-in method', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  state.session = { ...publicSession, profile_provider: 'google' }

  await page.goto('/')
  await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()

  const card = page.locator('.account-player-card')
  await expect(card.getByText('Email akun', { exact: true })).toBeVisible()
  await expect(card.getByText('player@example.test', { exact: true })).toBeVisible()
  await expect(card.getByText('Profil mengikuti Google', { exact: true })).toBeVisible()
  await expect(card.getByText('Masuk dengan Google', { exact: true })).toHaveCount(0)
})

test('player card remains scrollable on short screens and reports logout failure without losing the account', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  state.session = { ...publicSession, profile_provider: 'uticlass', capabilities: { studio: true }, memberships: [{ ...publicSession.memberships[0], role: 'teacher' }] }
  await page.route(`${API}/api/v1/auth/session`, async (route) => {
    if (route.request().method() === 'DELETE') await route.fulfill({ status: 500, json: {} })
    else await route.fallback()
  })
  await page.setViewportSize({ width: 740, height: 320 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()
  const card = page.locator('.account-player-card')
  const logout = card.getByRole('button', { name: 'Keluar', exact: true })
  await logout.scrollIntoViewIfNeeded()
  await expect(logout).toBeInViewport()
  await logout.click()
  await expect(card.getByRole('alert')).toHaveText('Belum bisa keluar. Coba lagi.')
  await expect(logout).toBeEnabled()
  const bounds = await card.boundingBox()
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(320)
  await page.setViewportSize({ width: 320, height: 568 })
  await logout.scrollIntoViewIfNeeded()
  await expect(logout).toBeInViewport()
  expect(await card.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
})

test('missing provider and email use a neutral game avatar without claiming Google or UtiClass', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  state.session = { ...publicSession, email: null, identities: [] }
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()
  const card = page.locator('.account-player-card')
  await expect(card.getByText('Email akun', { exact: true })).toBeVisible()
  await expect(card.getByText('Email belum tersedia', { exact: true })).toBeVisible()
  await expect(card.locator('.account-avatar-mascot')).toBeVisible()
  await expect(page.locator('.account-avatar-provider')).toHaveCount(0)
  await expect(card.getByText(/^(Masuk dengan|Profil mengikuti)/)).toHaveCount(0)
})

async function mockAuth(page: Page, authenticated = false, utiverseAvailable = true) {
  const requests: string[] = []
  const state = { authenticated, session: publicSession }
  await page.route(`${API}/**`, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push(`${request.method()} ${path}`)
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:5174', 'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'X-XSRF-TOKEN, X-Requested-With, Accept, Content-Type',
      } })
      return
    }
    if (path === '/sanctum/csrf-cookie') { await route.fulfill({ status: 204 }); return }
    if (path === '/api/v1/auth/session' && request.method() === 'DELETE') {
      state.authenticated = false
      await route.fulfill({ status: 204 })
      return
    }
    if (path === '/api/v1/auth/session') {
      await route.fulfill({ status: state.authenticated ? 200 : 401, json: state.authenticated ? { data: state.session } : {} })
      return
    }
    if (path === '/api/v1/auth/utiverse/availability') { await route.fulfill({ json: { data: { available: true } } }); return }
    if (path === '/api/v1/auth/providers') { await route.fulfill({ json: { data: { google: true, uticlass: true, utiverse: utiverseAvailable } } }); return }
    if (path.endsWith('/my-packs') || path.endsWith('/library')) { await route.fulfill({ json: { data: [] } }); return }
    await route.fulfill({ status: 404, json: {} })
  })
  return { requests, state }
}

test('guest can choose Utiverse registration or UtiClass from landing', async ({ page }) => {
  await mockAuth(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Masuk', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pilih akun' })).toBeVisible()
  const google = page.getByRole('link', { name: 'Lanjutkan dengan Utiverse' })
  await expect(google).toHaveAttribute('href', `${API}/auth/utiverse/redirect?return_to=%2F`)
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan UtiClass' })).toHaveAttribute('href', `${API}/auth/uticlass/redirect?return_to=%2F`)
  await expect(page.getByText(/Google tersedia melalui Utiverse/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan Google' })).toHaveCount(0)
})

for (const launch of ['homepage', 'account portal'] as const) {
  test(`Utiverse opens a player session from the ${launch} without another click`, async ({ page }) => {
    const { state } = await mockAuth(page)
    const frontend = 'http://127.0.0.1:5174'
    const probe = 'https://id.utiverse.test/sso/ready'
    const cors = { 'Access-Control-Allow-Origin': frontend, 'Access-Control-Allow-Credentials': 'true' }
    let probeCount = 0
    await page.route(`${API}/api/v1/auth/providers`, (route) =>
      route.fulfill({ headers: cors, json: { data: { google: true, uticlass: true, utiverse: true, utiverse_probe: probe } } }),
    )
    await page.route(probe, (route) => {
      probeCount++
      return route.fulfill({ headers: cors, json: { ready: true } })
    })
    await page.route(`${API}/auth/utiverse/redirect?**`, (route) => {
      expect(new URL(route.request().url()).searchParams.get('mode')).toBe(launch === 'homepage' ? 'silent' : null)
      state.authenticated = true
      return route.fulfill({ status: 302, headers: { Location: `${frontend}/auth/callback?return_to=%2F` } })
    })

    await page.goto(launch === 'homepage' ? '/' : '/?sso=1')
    await expect(page.getByRole('button', { name: 'Menu akun Public Player', exact: true })).toBeVisible()
    await expect(page).toHaveURL(`${frontend}/`)
    expect(probeCount).toBe(launch === 'homepage' ? 1 : 0)
  })
}

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720], [1920, 880]]) {
  test(`icon login stays side by side and fits at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await mockAuth(page)
    await page.goto('/?view=login&return_to=%2Fjoin%3Fpin%3DT123456')
    const choices = page.getByRole('group', { name: 'Pilih akun untuk masuk' })
    await expect(choices.getByRole('link')).toHaveCount(2)
    for (const provider of ['Utiverse', 'UtiClass']) {
      const choice = choices.getByRole('link', { name: `Lanjutkan dengan ${provider}` })
      await expect(choice).toBeVisible()
      await expect(choice).toHaveAttribute('href', new RegExp('/auth/'+provider.toLowerCase()+'/redirect\\?return_to='))
      expect(new URL((await choice.getAttribute('href'))!).searchParams.get('return_to')).toBe('/?pin=T123456&view=join')
    }
    const layout = await choices.evaluate((group) => {
      const links = Array.from(group.querySelectorAll('a'))
      return {
        rects: links.map(link => { const r = link.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }),
        loaded: Array.from(group.querySelectorAll('img')).every(img => img.complete && img.naturalWidth > 0),
        text: links.map(link => link.childNodes[0].nodeName),
      }
    })
    expect(layout.loaded).toBe(true)
    expect(layout.rects[0].y).toBe(layout.rects[1].y)
    expect(layout.rects[1].x).toBeGreaterThan(layout.rects[0].x)
    expect(layout.rects.every(rect => rect.width >= 44 && rect.height >= 44)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: `test-results/utiverse-chooser-${width}x${height}.png`, fullPage: true })
  })
}

test('unconfigured Utiverse is disabled while school login remains available', async ({ page }) => {
  await mockAuth(page, false, false)
  await page.goto('/?view=login')
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toBeVisible()
})

for (const width of [390, 1440]) {
  test(`account outage keeps sign-in reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await mockAuth(page)
    await page.route(`${API}/api/v1/auth/session`, (route) => route.abort('connectionrefused'))
    await page.goto('/')
    await page.getByRole('button', { name: 'Layanan akun belum tersedia' }).click()
    const login = page.getByRole('link', { name: 'Masuk ke UtiPlay', exact: true })
    await expect(login).toBeInViewport()
    await expect(login).toHaveAttribute('href', '/?view=login&return_to=%2F')
    await login.click()
    await expect(page.getByRole('heading', { name: 'Pilih akun' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Lanjutkan dengan Utiverse' })).toBeVisible()
  })
}

test('Studio session outage still offers login and preserves the destination', async ({ page }) => {
  const { requests } = await mockAuth(page)
  const destination = '/?view=studio&game=word-pull'
  await page.route(`${API}/api/v1/auth/session`, (route) => route.abort('connectionrefused'))
  await page.goto(destination)
  const dialog = page.getByRole('dialog', { name: 'Akun belum bisa diperiksa' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('.studio-layout')).toHaveCount(0)
  expect(requests.some((request) => request.includes('/utiplay/') && !request.endsWith('/game-visibility'))).toBe(false)
  await dialog.getByRole('link', { name: 'Masuk ke UtiPlay' }).click()
  await expect(page.getByRole('heading', { name: 'Pilih akun' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe(destination)
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan Utiverse' })).toHaveAttribute('href', `${API}/auth/utiverse/redirect?return_to=${encodeURIComponent(destination)}`)
})

test('provider status failure still lets Utiverse login start with its destination', async ({ page }) => {
  await mockAuth(page)
  const destination = '/?view=studio&section=settings'
  await page.route(`${API}/api/v1/auth/providers`, (route) => route.abort('connectionrefused'))
  await page.route(`${API}/auth/utiverse/redirect**`, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Utiverse login started</h1>' }))
  await page.goto(`/?view=login&return_to=${encodeURIComponent(destination)}`)
  await expect(page.getByRole('alert')).toContainText('Utiverse belum bisa dibuka')
  const google = page.getByRole('link', { name: 'Coba lagi lewat Utiverse' })
  await expect(google).toBeVisible()
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toBeVisible()
  await google.click()
  await expect(page.getByRole('heading', { name: 'Utiverse login started' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe(destination)
})

test('Login does not show provider choices while checking status and respects an explicit disable', async ({ page }) => {
  await mockAuth(page)
  let release: () => void = () => {}
  const pending = new Promise<void>((resolve) => { release = resolve })
  await page.route(`${API}/api/v1/auth/providers`, async (route) => {
    await pending
    await route.fulfill({ json: { data: { google: true, uticlass: true, utiverse: false } } })
  })
  await page.goto('/?view=login')
  try {
    await expect(page.getByRole('status')).toHaveText('Membuka halaman Utiverse…')
    await expect(page.getByRole('link', { name: /Lanjutkan dengan/ })).toHaveCount(0)
  } finally { release() }
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toBeVisible()
})

test('Login after logout opens Utiverse without another selection', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const testStart = Date.now()
  await page.clock.install({ time: testStart })
  await page.clock.pauseAt(testStart + 1000)
  await mockAuth(page)
  await page.route(`${API}/api/v1/auth/providers`, (route) => route.fulfill({
    json: { data: { utiverse: true, uticlass: true, school_login: true } },
  }))
  await page.route(`${API}/auth/utiverse/redirect**`, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Login Utiverse</h1>' }))

  await page.goto('/?view=login&return_to=%2F%3Flogged_out%3D1')
  const loading = page.getByRole('dialog', { name: 'Menghubungkan akun' })
  await expect(loading).toHaveAttribute('data-utiverse-handoff', 'traveling')
  const backdrop = loading.locator('.arcade-loading-sky')
  const logo = loading.locator('.arcade-loading-orbit')
  await expect(logo).toHaveJSProperty('naturalWidth', 528)
  await expect(backdrop).toHaveCSS('opacity', '0')
  await page.clock.runFor(435)
  await expect(loading.locator('.arcade-loading-tile-letter')).toHaveCSS('rotate', /[1-9].*deg$/)
  await page.clock.runFor(720)
  await expect(backdrop).toHaveCSS('opacity', '1')
  await expect(loading.locator('.arcade-loading-scene')).toHaveCSS('opacity', '0')
  const finalLogo = await logo.boundingBox()
  const arrivalSlot = await loading.locator('.arcade-loading-arrival-slot').boundingBox()
  expect(finalLogo?.width).toBeCloseTo(132)
  expect(finalLogo?.x).toBeCloseTo(arrivalSlot?.x ?? 0)
  expect(finalLogo?.y).toBeCloseTo(arrivalSlot?.y ?? 0)
  expect(await loading.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.clock.runFor(150)
  await expect(page.getByRole('heading', { name: 'Login Utiverse' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('return_to')).toBe('/?logged_out=1')

  await page.goto('/?view=login&auth_error=utiverse_cancelled')
  await expect(page.getByRole('alert')).toContainText('Login Utiverse dibatalkan')
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toBeVisible()
})

for (const sessionChanged of [false, true]) {
  test(`Login offers the active Utiverse session ${sessionChanged ? 'after a session conflict' : 'before starting SSO'}`, async ({ page }) => {
    const { requests, state } = await mockAuth(page, true)
    state.session = { ...publicSession, auth_provider: 'utiverse' }
    await page.route(`${API}/api/v1/auth/providers`, (route) => route.fulfill({
      json: { data: { utiverse: true, uticlass: true, school_login: true } },
    }))
    const destination = '/?entry=utiverse'
    const error = sessionChanged ? '&auth_error=utiverse_session_changed' : ''
    await page.goto(`/?view=login&return_to=${encodeURIComponent(destination)}${error}`)

    await expect(page.getByText('Kamu sudah masuk sebagai Public Player.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Coba lagi lewat Utiverse' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Lanjut dengan akun ini' }).click()
    await expect(page).toHaveURL(destination)
    await expect(page.getByRole('button', { name: 'Menu akun Public Player', exact: true })).toBeVisible()
    expect(requests).not.toContain('GET /auth/utiverse/redirect')
    expect(requests).not.toContain('DELETE /api/v1/auth/session')
  })
}

test('Changing accounts ends the current session before reopening school login', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  const destination = '/?game=arcade&view=assessments'
  const loginPage = `/?view=login&return_to=${encodeURIComponent(destination)}&school=1`
  await page.route(`${API}/api/v1/auth/providers`, (route) => route.fulfill({
    json: { data: { utiverse: true, uticlass: true, school_login: true } },
  }))
  await page.route(`${API}/auth/utiverse/redirect**`, (route) => {
    expect(state.authenticated).toBe(false)
    return route.fulfill({ contentType: 'text/html', body: '<h1>Login Utiverse</h1>' })
  })
  await page.goto(`${loginPage}&auth_error=utiverse_session_changed`)

  await expect(page.getByText('Masuk dengan akun siswa UtiClass untuk membuka halaman ini.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lanjut dengan akun ini' })).toHaveCount(0)
  const logout = page.waitForRequest((request) => request.method() === 'DELETE' && request.url().startsWith(`${API}/api/v1/auth/session?`))
  await page.getByRole('button', { name: 'Ganti akun' }).click()
  expect(new URL((await logout).url()).searchParams.get('return_to')).toBe(loginPage)
  await expect(page.getByRole('heading', { name: 'Login Utiverse' })).toBeVisible()
  const authorization = new URL(page.url()).searchParams
  expect(authorization.get('mode')).toBe('school')
  expect(authorization.get('return_to')).toBe(destination)
})

test('A verified student signed in through Utiverse can continue to assessments', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  state.session = {
    ...publicSession, auth_provider: 'utiverse', school_session: true,
    school_student: { id: 'student-1', name: 'Alya', class_id: 'class-1', class_name: 'IX A' },
  }
  await page.goto('/siswa')

  await expect(page.getByRole('link', { name: 'Lanjut dengan akun ini' })).toHaveAttribute('href', '/?game=arcade&view=assessments')
})

test('Changing accounts from MABA keeps its expected Utiverse account and destination', async ({ page }) => {
  const { state } = await mockAuth(page, true)
  const subject = 'f1751c41-ea9b-40b1-8edf-1a2cec9ac198'
  const destination = '/?view=join&pin=T123456'
  await page.route(`${API}/auth/utiverse/redirect**`, (route) => {
    expect(state.authenticated).toBe(false)
    return route.fulfill({ contentType: 'text/html', body: '<h1>Login Utiverse</h1>' })
  })
  await page.goto(`/?view=login&auth_error=utiverse_session_changed&sso_subject=${subject}&return_to=${encodeURIComponent(destination)}`)

  await expect(page.getByRole('link', { name: 'Lanjut dengan akun ini' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Keluar dari UtiPlay dan lanjutkan akun MABA' }).click()
  await expect(page.getByRole('heading', { name: 'Login Utiverse' })).toBeVisible()
  const authorization = new URL(page.url()).searchParams
  expect(authorization.get('expected_subject')).toBe(subject)
  expect(authorization.get('return_to')).toBe(destination)
})

test('A failed Utiverse health check offers school login and preserves the destination', async ({ page }) => {
  await mockAuth(page)
  await page.route(`${API}/api/v1/auth/providers`, (route) => route.fulfill({
    json: { data: { utiverse: true, uticlass: true, school_login: true } },
  }))
  await page.route(`${API}/api/v1/auth/utiverse/availability`, (route) => route.fulfill({ json: { data: { available: false } } }))

  const destination = '/?game=arcade&view=assessments'
  await page.goto(`/?view=login&school=1&return_to=${encodeURIComponent(destination)}`)
  await expect(page.getByRole('alert')).toContainText('Utiverse belum bisa dibuka')
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass' })).toHaveAttribute(
    'href', `${API}/auth/uticlass/redirect?return_to=${encodeURIComponent(destination)}`,
  )
})

test('Google cancel shows a retryable message on mobile without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockAuth(page)
  await page.goto('/?view=login&auth_error=google_cancelled')
  await expect(page.getByRole('alert')).toHaveText('Login Google dibatalkan. Kamu bisa mencoba lagi kapan saja.')
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan Utiverse' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/utiverse-login-mobile.png', fullPage: true })
})

test('Google callback sends members to Game when Studio was requested', async ({ page }) => {
  await mockAuth(page, true)
  await page.goto('/auth/callback?return_to=%2F%3Fview%3Dstudio')
  await expect(page).toHaveURL('http://127.0.0.1:5174/')
  await expect(page.locator('.studio-layout')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Studio', exact: true })).toHaveCount(0)
})

test('callback rejects external destination and failed session offers login retry', async ({ page }) => {
  await mockAuth(page)
  await page.goto('/auth/callback?return_to=https%3A%2F%2Fevil.test')
  await expect(page.getByRole('heading', { name: 'Masuk belum berhasil' })).toBeVisible()
  await page.getByRole('link', { name: 'Coba masuk lagi' }).click()
  await expect(page.getByRole('heading', { name: 'Pilih akun' })).toBeVisible()
  expect(new URL(page.url()).origin).toBe('http://127.0.0.1:5174')
})

test('Google member can log out and landing becomes guest again', async ({ page }) => {
  const { requests } = await mockAuth(page, true)
  await page.goto('/')
  await page.getByRole('button', { name: 'Menu akun Public Player', exact: true }).click()
  await expect(page.getByText('Akun UtiPlay · Member', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Keluar', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  expect(requests).toContain('DELETE /api/v1/auth/session')
})

test('member direct Word Pull Studio URL returns to Game without editor requests', async ({ page }) => {
  const { requests } = await mockAuth(page, true)
  await page.goto('/?view=studio&game=word-pull')
  await expect(page).toHaveURL('http://127.0.0.1:5174/')
  await expect(page.locator('.studio-layout')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Buat paket', exact: true })).toHaveCount(0)
  expect(requests.some((request) => request.includes('/word-pull/packs'))).toBe(false)
})

test('UtiClass launcher does not bootstrap a guest session while the first login redirect is pending', async ({ page, context }) => {
  const { requests, state } = await mockAuth(page)
  expect(await context.cookies(API)).toEqual([])
  const guestSessionRequests: string[] = []
  const preRedirectApiRequests: string[] = []
  page.on('request', (request) => {
    if (!state.authenticated && request.url().startsWith(`${API}/api/`)) {
      preRedirectApiRequests.push(new URL(request.url()).pathname)
    }
  })
  await page.route(`${API}/api/v1/auth/session`, async (route) => {
    if (!state.authenticated) guestSessionRequests.push(route.request().url())
    await route.fallback()
  })
  await page.route(`${API}/auth/uticlass/redirect**`, async (route) => {
    // Keep the original document alive during a slow OAuth redirect.
    await new Promise((resolve) => setTimeout(resolve, 300))
    state.authenticated = true
    state.session = {
      ...publicSession, id: 'school-user', name: 'Guru UtiClass', capabilities: { studio: true },
      identities: [{ provider: 'uticlass', issuer: 'https://class.utiverse.app', subject: 'school-subject', email: 'teacher@example.test' }],
      memberships: [{ ...publicSession.memberships[0], role: 'teacher' }],
    }
    await route.fulfill({ status: 302, headers: {
      Location: 'http://127.0.0.1:5174/auth/callback?return_to=%2F',
      'Set-Cookie': 'utiplay_session=school-session; Path=/; HttpOnly; SameSite=Lax',
    } })
  })
  await page.goto('/?handoff=first-visit-token')
  await expect(page.getByRole('button', { name: 'Menu akun Guru UtiClass', exact: true })).toBeVisible()
  await expect(page).toHaveURL('http://127.0.0.1:5174/')
  expect(guestSessionRequests).toEqual([])
  expect(preRedirectApiRequests).toEqual([])
  expect(requests.filter((request) => request === 'GET /api/v1/auth/session')).toHaveLength(1)
  expect((await context.cookies(API)).find((cookie) => cookie.name === 'utiplay_session')?.value).toBe('school-session')
})

for (const alreadyLoggedIn of [false, true]) {
  test(`UtiClass launcher automatically signs in with the school account when Google session is ${alreadyLoggedIn ? 'active' : 'absent'}`, async ({ page }) => {
    const { requests, state } = await mockAuth(page, alreadyLoggedIn)
    const loginRequests: string[] = []
    const handoff = 'legacy-school-handoff-token'
    await page.route(`${API}/auth/uticlass/redirect**`, async (route) => {
      const request = route.request()
      loginRequests.push(request.url())
      expect(request.url()).not.toContain(handoff)
      expect(request.headers().referer || '').not.toContain(handoff)
      expect(new URL(request.url()).searchParams.get('return_to')).toBe('/')
      state.authenticated = true
      state.session = {
        ...publicSession, id: 'school-user', name: 'Guru UtiClass', capabilities: { studio: true },
        identities: [{ provider: 'uticlass', issuer: 'https://class.utiverse.app', subject: 'school-subject', email: 'teacher@example.test' }],
        memberships: [{ ...publicSession.memberships[0], role: 'teacher' }],
      }
      await route.fulfill({ status: 302, headers: { Location: 'http://127.0.0.1:5174/auth/callback?return_to=%2F' } })
    })

    await page.goto(`/?handoff=${handoff}`)

    await page.getByRole('button', { name: 'Menu akun Guru UtiClass', exact: true }).click()
    await expect(page.locator('.account-profile').getByText('Guru UtiClass', { exact: true })).toBeVisible()
    await expect(page).toHaveURL('http://127.0.0.1:5174/')
    await expect(page.getByText('Akun UtiPlay · Guru', { exact: true })).toBeVisible()
    expect(loginRequests).toHaveLength(1)
    expect(requests.some((request) => request.includes('/session/exchange'))).toBe(false)
  })
}

for (const destination of [
  '/?view=studio',
  '/?view=host&game=pick-a-side-camera-quiz',
  '/?view=controller&online=1&match=test-match&team=aurora&pin=123456',
]) {
  test(`UtiClass launcher preserves destination ${destination} without forwarding the legacy token`, async ({ page }) => {
    await mockAuth(page)
    await page.route(`${API}/auth/uticlass/redirect**`, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>UtiClass login started</h1>' }))
    const loginRequest = page.waitForRequest((request) => request.url().startsWith(`${API}/auth/uticlass/redirect`))

    await page.goto(`${destination}&handoff=legacy-token&handoff=duplicate-token`)

    const request = await loginRequest
    expect(new URL(request.url()).searchParams.get('return_to')).toBe(destination)
    expect(request.url()).not.toContain('legacy-token')
    expect(request.url()).not.toContain('duplicate-token')
    await expect(page.getByRole('heading', { name: 'UtiClass login started' })).toBeVisible()
  })
}
