import { expect, test } from '@playwright/test'
import { mockUi, teacherName } from './fixtures/studio'

const API = 'http://127.0.0.1:8010'
const student = {
  id: 'student', name: 'Siswa UtiClass', email: null, status: 'active', capabilities: { studio: false },
  identities: [{ provider: 'uticlass', issuer: 'https://class.example.test', subject: 'student', email: null }],
  memberships: [{ organization: { id: 'school', name: 'Sekolah Uji', slug: 'uticlass-school', type: 'school' }, role: 'student', status: 'active' }],
}

for (const width of [390, 1440]) test(`guest and Google member see the same Studio-free navigation at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 })
  await mockUi(page, 'guest')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await expect(page.locator('a[href*="view=assessments"]')).toHaveCount(0)
  const member = {
    ...student, id: 'google-member', name: 'Pemain Google', profile_provider: 'google',
    identities: [{ provider: 'google', issuer: 'https://accounts.google.com', subject: 'google-member', email: 'player@example.test' }],
    memberships: [{ ...student.memberships[0], role: 'member' }],
  }
  await page.route(`${API}/api/v1/auth/session`, route => route.fulfill({ json: { data: member } }))
  await page.reload()
  await page.getByRole('button', { name: 'Menu akun Pemain Google', exact: true }).click()
  await expect(page.getByText('Akun UtiPlay · Member', { exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await expect(page.locator('a[href*="view=assessments"]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.screenshot({ path: `test-results/studio-google-member-${width}.png` })
  await page.goto('/?game=arcade&view=play')
  await expect(page.getByRole('button', { name: 'Menu akun Pemain Google', exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Pemanasan', exact: true })).toBeVisible()
})

test('Studio entries appear only after a delayed teacher permission is confirmed', async ({ page }) => {
  await mockUi(page)
  let release: () => void = () => {}
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route(`${API}/api/v1/auth/session`, async route => { await pending; await route.fallback() })
  try {
    await page.goto('/')
    await expect(page.getByRole('status', { name: 'Memeriksa akun', exact: true })).toBeVisible()
    await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  } finally { release() }
  await expect(page.getByRole('button', { name: `Menu akun ${teacherName}`, exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Studio', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Buka Studio', exact: false })).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'UtiPlay Studio', exact: true })).toBeVisible()
  await page.goto('/?game=arcade&view=play')
  await expect(page.getByRole('button', { name: `Menu akun ${teacherName}`, exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Studio', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Buat paket di Studio Arcade', exact: true })).toBeVisible()
})

test('authorized admins see Studio and inactive accounts do not', async ({ page }) => {
  await mockUi(page)
  let status = 'active'
  const admin = { ...student, name: 'Admin UtiClass', capabilities: { studio: true }, memberships: [{ ...student.memberships[0], role: 'admin' }] }
  await page.route(`${API}/api/v1/auth/session`, route => route.fulfill({ json: { data: { ...admin, status } } }))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Menu akun Admin UtiClass', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Studio', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Buka Studio', exact: false })).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'UtiPlay Studio', exact: true })).toBeVisible()
  status = 'inactive'
  await page.reload()
  await page.getByRole('button', { name: 'Menu akun Admin UtiClass', exact: true }).click()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
})

test('an unavailable account hides Studio while keeping direct sign-in available', async ({ page }) => {
  await mockUi(page, 'offline')
  await page.goto('/')
  await page.getByRole('button', { name: 'Layanan akun belum tersedia', exact: true }).click()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Masuk ke UtiPlay', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Masuk ke UtiPlay', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Masuk ke UtiPlay', exact: true })).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('link', { name: 'Masuk langsung lewat UtiClass', exact: true })).toBeVisible()
})

for (const width of [320, 1440]) {
  test(`student sees games and no Studio entry in navigation or profile at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const requests = await mockUi(page)
    await page.route(`${API}/api/v1/auth/session`, (route) => route.fulfill({ json: { data: student } }))
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Asesmen Saya', exact: true })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Asesmen', exact: true })).toBeVisible()
    await page.getByRole('button', { name: `Menu akun ${student.name}`, exact: true }).click()
    await expect(page.getByText('Akun UtiPlay · Siswa', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Asesmen saya', exact: true })).toBeVisible()
    await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Game', exact: true })).toBeVisible()
    expect(requests.some((request) => request.includes('/assessments'))).toBe(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: `test-results/student-game-access-${width}.png` })
  })
}

for (const destination of [
  '/?view=studio',
  '/?view=studio&section=settings',
  '/?view=studio&game=word-pull&pack=new',
  '/?view=studio&game=pick-a-side&pack=private',
  '/?view=studio&game=cari-kata&pack=new',
]) {
  test(`student direct URL ${destination} returns to Game without editor API calls`, async ({ page }) => {
    const requests = await mockUi(page)
    await page.route(`${API}/api/v1/auth/session`, (route) => route.fulfill({ json: { data: student } }))
    await page.goto(destination)
    await expect(page).toHaveURL('http://127.0.0.1:5174/')
    await expect(page.getByRole('button', { name: `Menu akun ${student.name}`, exact: true })).toBeVisible()
    await expect(page.locator('.studio-layout')).toHaveCount(0)
    expect(requests.some((request) => request.includes('/utiplay/') && !request.endsWith('/game-visibility') && !request.endsWith('/rooms/my-race'))).toBe(false)
  })
}

test('teacher callback preserves the requested editor and exposes Studio in the profile', async ({ page }) => {
  await mockUi(page)
  const destination = '/?view=studio&game=word-pull'
  await page.goto(`/auth/callback?return_to=${encodeURIComponent(destination)}`)
  await expect(page).toHaveURL(`http://127.0.0.1:5174${destination}`)
  await expect(page.locator('.studio-layout')).toBeVisible()
  await page.getByRole('button', { name: `Menu akun ${teacherName}`, exact: true }).click()
  await expect(page.getByRole('link', { name: 'Studio saya', exact: true })).toBeVisible()
})

test('missing server permission cannot be replaced by a teacher membership in the browser', async ({ page }) => {
  await mockUi(page)
  const session = { ...student, capabilities: undefined, memberships: [{ ...student.memberships[0], role: 'teacher' }] }
  await page.route(`${API}/api/v1/auth/session`, (route) => route.fulfill({ json: { data: session } }))
  await page.goto('/?view=studio&pack=new')
  await expect(page).toHaveURL('http://127.0.0.1:5174/')
  await expect(page.getByRole('button', { name: `Menu akun ${student.name}`, exact: true })).toBeVisible()
  await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
})
