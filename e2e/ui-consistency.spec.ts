import { expect, test, type Page } from '@playwright/test'

const API = 'http://127.0.0.1:8010'
const teacherName = 'Guru UtiPlay dengan Nama Lengkap yang Sangat Panjang'
const session = {
  id: 'ui-teacher', name: teacherName, email: 'teacher@example.test', status: 'active',
  identities: [{ provider: 'uticlass', issuer: 'https://class.example.test', subject: 'ui-teacher', email: 'teacher@example.test' }],
  memberships: [{ organization: { id: 'school', name: 'Sekolah Uji', slug: 'sekolah-uji', type: 'school' }, role: 'teacher', status: 'active' }],
}
const pickPack = {
  id: 'pick-pack', slug: 'paket-kelas', name: 'Paket Kelas', description: 'Materi untuk kelas VIII.',
  subject: 'Bahasa Inggris', grade_level: 'VIII', language: 'id', status: 'draft', visibility: 'private',
  owner: { id: session.id, name: teacherName }, organization: null, questions_count: 0,
  active_questions_count: 0, is_owner: true, can_edit: true, can_publish: true,
  published_at: null, archived_at: null, updated_at: null, questions: [],
}
const wordPack = {
  public_id: 'word-pack', slug: 'kosakata-kelas', name: 'Kosakata Kelas', description: '', status: 'draft',
  is_active: true, source: 'teacher', is_owner: true, can_edit: true, can_delete: true, prompts_count: 0,
  active_prompt_count: 0, visual_ready_count: 0, readiness: { ready: false, active_prompt_count: 0, visual_ready_count: 0, issues: ['Tambahkan soal.'] },
  published_at: null, archived_at: null, updated_at: null, prompts: [],
}

async function mockUi(page: Page, mode: 'teacher' | 'guest' | 'offline' = 'teacher') {
  const requests: string[] = []
  await page.route(`${API}/**`, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push(`${request.method()} ${path}`)
    if (mode === 'offline') { await route.abort('connectionrefused'); return }
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:5174', 'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'X-XSRF-TOKEN, X-Requested-With, Accept, Content-Type',
      } }); return
    }
    if (path === '/sanctum/csrf-cookie') { await route.fulfill({ status: 204 }); return }
    if (path === '/api/v1/auth/session') { await route.fulfill({ status: mode === 'guest' ? 401 : 200, json: { data: session } }); return }
    if (path === '/api/v1/auth/providers') { await route.fulfill({ json: { data: { google: true, uticlass: true } } }); return }
    if (path.endsWith('/my-packs') || path.endsWith('/library')) { await route.fulfill({ json: { data: [pickPack] } }); return }
    if (path === '/api/v1/utiplay/pick-a-side/packs/pick-pack') {
      await route.fulfill({ json: { data: request.method() === 'PUT' ? { ...pickPack, ...request.postDataJSON() } : pickPack } }); return
    }
    if (path === '/api/v1/utiplay/word-pull/presets') { await route.fulfill({ json: { data: [] } }); return }
    if (path === '/api/v1/utiplay/word-pull/packs/word-pack') { await route.fulfill({ json: { data: wordPack } }); return }
    if (path === '/api/v1/utiplay/word-pull/packs') {
      await route.fulfill({ json: { data: [wordPack], summary: { total: 1, draft: 1, published: 0, archived: 0 }, filters: { status: 'all', search: '' }, meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 } } }); return
    }
    await route.fulfill({ status: 404, json: {} })
  })
  return requests
}

test('short-screen login scrolls to both providers, including an error state', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await mockUi(page, 'offline')
  await page.goto('/?view=login&auth_error=google_cancelled')
  const school = page.getByRole('link', { name: 'Lanjutkan dengan UtiClass' })
  await school.scrollIntoViewIfNeeded()
  await expect(school).toBeInViewport({ ratio: 1 })
  const box = await school.boundingBox()
  expect(box!.height).toBeGreaterThanOrEqual(44)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/ui-login-320.png' })
})

for (const width of [320, 390, 1440]) {
  test(`guest navigation keeps Studio and sign-in reachable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 900 : 740 })
    await mockUi(page, 'guest')
    await page.goto('/')
    const navigation = page.getByRole('navigation', { name: 'Navigasi utama' })
    await expect(navigation.getByRole('link', { name: 'Game', exact: true })).toBeInViewport()
    await expect(navigation.getByRole('link', { name: 'Studio', exact: true })).toBeInViewport()
    await expect(page.getByRole('link', { name: 'Masuk', exact: true })).toHaveCount(1)
    await expect(page.locator('.app-header')).toHaveJSProperty('scrollWidth', await page.locator('.app-header').evaluate((el) => el.clientWidth))
    await page.screenshot({ path: `test-results/ui-home-${width}.png` })
    await navigation.getByRole('link', { name: 'Studio', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Studio', exact: true })).toBeVisible()
    await expect(navigation.getByRole('link', { name: 'Studio', exact: true })).toHaveAttribute('aria-current', 'page')
  })
}

test('long-name teacher has the same accessible account menu in Studio on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await mockUi(page)
  await page.goto('/?view=studio')
  await page.getByRole('button', { name: `Menu akun ${teacherName}` }).click()
  await expect(page.getByText('Akun UtiPlay · Guru', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Studio saya' })).toBeVisible()
  await page.screenshot({ path: 'test-results/ui-account-320.png' })
  expect(await page.locator('.studio-shell').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: `Menu akun ${teacherName}` })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Keluar', exact: true })).not.toBeVisible()
  await page.screenshot({ path: 'test-results/ui-studio-320.png' })
})

test('permanent deletion uses the application dialog and cancel sends no delete request', async ({ page }) => {
  const requests = await mockUi(page)
  const nativeDialogs: string[] = []
  page.on('dialog', async (dialog) => { nativeDialogs.push(dialog.type()); await dialog.dismiss() })
  await page.goto('/?view=studio&game=word-pull&pack=word-pack')
  await page.getByRole('button', { name: 'Hapus paket', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Hapus paket permanen?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Kosakata Kelas')
  expect(requests.filter((request) => request.startsWith('DELETE'))).toHaveLength(0)
  expect(nativeDialogs).toHaveLength(0)
})

for (const game of ['pick-a-side', 'word-pull']) {
  test(`${game} editor retains unsaved fields when cancelling game navigation`, async ({ page }) => {
    await mockUi(page)
    await page.goto(`/?view=studio&game=${game}&pack=${game === 'word-pull' ? 'word-pack' : 'pick-pack'}`)
    const name = page.getByLabel('Nama paket', { exact: true })
    await name.fill('Perubahan yang belum disimpan')
    const otherGame = page.getByRole('navigation', { name: 'Pilih permainan' }).getByRole('button', { name: game === 'word-pull' ? 'Pick A Side' : 'Word Pull', exact: true })
    await otherGame.click()
    const dialog = page.getByRole('dialog', { name: 'Perubahan belum disimpan' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Tetap mengedit' })).toBeFocused()
    await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
    await expect(name).toHaveValue('Perubahan yang belum disimpan')
    await expect(page).toHaveURL(new RegExp(`pack=${game === 'word-pull' ? 'word-pack' : 'pick-pack'}`))
    await otherGame.click()
    await dialog.getByRole('button', { name: 'Buang perubahan' }).click()
    await expect(name).toHaveCount(0)
    expect(new URL(page.url()).searchParams.has('pack')).toBe(false)
  })
}

test('scope tabs and main navigation protect unsaved changes, while saving releases the guard', async ({ page }) => {
  const requests = await mockUi(page)
  await page.goto('/?view=studio&pack=pick-pack')
  const name = page.getByLabel('Nama paket', { exact: true })
  await name.fill('Materi diperbarui')
  await page.getByRole('navigation', { name: 'Tab Studio', exact: true }).getByRole('button', { name: 'Publik', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Perubahan belum disimpan' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(name).toHaveValue('Materi diperbarui')
  const gameLink = page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Game', exact: true })
  await gameLink.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
  await page.getByRole('button', { name: 'Simpan detail paket' }).click()
  await expect(page.getByText('Detail paket tersimpan.', { exact: true })).toBeVisible()
  expect(requests).toContain('PUT /api/v1/utiplay/pick-a-side/packs/pick-pack')
  await gameLink.click()
  await expect(page.getByRole('heading', { name: 'Bawa energi bermain ke dalam kelas.' })).toBeVisible()
})

test('backend outage exposes recovery and never claims an active connection', async ({ page }) => {
  await mockUi(page, 'offline')
  await page.goto('/?view=host&online=1')
  await expect(page.getByText('Koneksi bermasalah', { exact: true })).toBeVisible()
  await expect(page.getByText('Tersambung', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Layanan akun belum tersedia' }).click()
  await expect(page.locator('.account-popover').getByRole('button', { name: 'Coba lagi' })).toBeVisible()
})
