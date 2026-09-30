import { expect, test, type Page } from '@playwright/test'

const API = 'http://127.0.0.1:8010'
const publicSession = {
  id: 'public-user', name: 'Public Player', email: 'player@example.test', status: 'active',
  identities: [{ provider: 'google', issuer: 'https://accounts.google.com', subject: 'google-test-subject', email: 'player@example.test' }],
  memberships: [{ organization: { id: 'public-org', name: 'UtiPlay Public', slug: 'utiplay-public', type: 'community' }, role: 'member', status: 'active' }],
}

async function mockAuth(page: Page, authenticated = false, googleAvailable = true) {
  const requests: string[] = []
  const state = { authenticated }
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
      await route.fulfill({ status: state.authenticated ? 200 : 401, json: state.authenticated ? { data: publicSession } : {} })
      return
    }
    if (path === '/api/v1/auth/providers') { await route.fulfill({ json: { data: { google: googleAvailable, uticlass: true } } }); return }
    if (path.endsWith('/my-packs') || path.endsWith('/library')) { await route.fulfill({ json: { data: [] } }); return }
    await route.fulfill({ status: 404, json: {} })
  })
  return requests
}

test('guest can choose Google registration or UtiClass from landing', async ({ page }) => {
  await mockAuth(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Masuk', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Masuk atau daftar' })).toBeVisible()
  const google = page.getByRole('link', { name: 'Lanjutkan dengan Google' })
  await expect(google).toHaveAttribute('href', `${API}/auth/google/redirect?return_to=%2F`)
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan UtiClass' })).toHaveAttribute('href', `${API}/auth/uticlass/redirect?return_to=%2F`)
  await expect(page.getByText(/Akun member UtiPlay dibuat/)).toBeVisible()
})

test('unconfigured Google is disabled while school login remains available', async ({ page }) => {
  await mockAuth(page, false, false)
  await page.goto('/?view=login')
  await expect(page.getByRole('button', { name: 'Login Google belum tersedia' })).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan UtiClass' })).toBeVisible()
})

test('Google cancel shows a retryable message on mobile without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await mockAuth(page)
  await page.goto('/?view=login&auth_error=google_cancelled')
  await expect(page.getByRole('alert')).toHaveText('Login Google dibatalkan. Kamu bisa mencoba lagi kapan saja.')
  await expect(page.getByRole('link', { name: 'Lanjutkan dengan Google' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/google-login-mobile.png', fullPage: true })
})

test('Google callback opens member Studio without creator controls', async ({ page }) => {
  await mockAuth(page, true)
  await page.goto('/auth/callback?return_to=%2F%3Fview%3Dstudio')
  await expect(page).toHaveURL('http://127.0.0.1:5174/?view=studio')
  await expect(page.getByRole('heading', { name: 'Pilih permainanmu' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Main Pick A Side' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buat paket', exact: true })).toHaveCount(0)
})

test('callback rejects external destination and failed session offers login retry', async ({ page }) => {
  await mockAuth(page)
  await page.goto('/auth/callback?return_to=https%3A%2F%2Fevil.test')
  await expect(page.getByRole('heading', { name: 'Masuk belum berhasil' })).toBeVisible()
  await page.getByRole('link', { name: 'Coba masuk lagi' }).click()
  await expect(page.getByRole('heading', { name: 'Masuk atau daftar' })).toBeVisible()
  expect(new URL(page.url()).origin).toBe('http://127.0.0.1:5174')
})

test('Google member can log out and landing becomes guest again', async ({ page }) => {
  const requests = await mockAuth(page, true)
  await page.goto('/')
  await expect(page.getByText('Public Player', { exact: true })).toBeVisible()
  await expect(page.getByText(/Aktif di UtiPlay · google · member/)).toHaveCount(1)
  await page.getByRole('button', { name: 'Keluar', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  expect(requests).toContain('DELETE /api/v1/auth/session')
})

test('member Word Pull Studio has play action without calling editor APIs', async ({ page }) => {
  const requests = await mockAuth(page, true)
  await page.goto('/?view=studio&game=word-pull')
  await expect(page.getByRole('heading', { name: 'Mainkan Word Pull' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Buka permainan' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buat paket', exact: true })).toHaveCount(0)
  expect(requests.some((request) => request.includes('/word-pull/packs'))).toBe(false)
})
