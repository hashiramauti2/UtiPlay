import { expect, test } from '@playwright/test'
import { mockUi, teacherName } from './fixtures/studio'

const API = 'http://127.0.0.1:8010'
const student = {
  id: 'student', name: 'Siswa UtiClass', email: null, status: 'active', capabilities: { studio: false },
  identities: [{ provider: 'uticlass', issuer: 'https://class.example.test', subject: 'student', email: null }],
  memberships: [{ organization: { id: 'school', name: 'Sekolah Uji', slug: 'uticlass-school', type: 'school' }, role: 'student', status: 'active' }],
}

for (const width of [320, 1440]) {
  test(`student sees games and no Studio entry in navigation or profile at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await mockUi(page)
    await page.route(`${API}/api/v1/auth/session`, (route) => route.fulfill({ json: { data: student } }))
    await page.goto('/')
    await page.getByRole('button', { name: `Menu akun ${student.name}`, exact: true }).click()
    await expect(page.getByText('Akun UtiPlay · Siswa', { exact: true })).toBeVisible()
    await expect(page.locator('a[href*="view=studio"]')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Game', exact: true })).toBeVisible()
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
    expect(requests.some((request) => request.includes('/utiplay/'))).toBe(false)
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
