import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { WordSearchPack, WordSearchPackInput } from '../src/services/play-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const studioUrl = '/?view=studio&game=word-search'

async function mockSearch(page: Page) {
  const requests = await mockUi(page)
  const packs = new Map<string, WordSearchPack>()
  const state = { failNextSave: false, packs, requests }
  await page.route(`${API}/api/v1/utiplay/word-search/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const id = url.pathname.split('/packs/')[1]
    requests.push(`${request.method()} ${url.pathname}`)
    if (request.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5174', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'X-XSRF-TOKEN, X-Requested-With, Accept, Content-Type' } }); return }
    if (request.method() === 'POST' || request.method() === 'PUT') {
      if (state.failNextSave) { state.failNextSave = false; await route.fulfill({ status: 503, json: { error: { message: 'Penyimpanan sedang tidak tersedia.' } } }); return }
      const input = request.postDataJSON() as WordSearchPackInput
      const saved: WordSearchPack = { ...input, id: id || `search-${packs.size + 1}`, words_count: input.words.length, updated_at: '2026-10-17T01:00:00Z' }
      packs.set(saved.id, saved)
      await route.fulfill({ status: id ? 200 : 201, json: { data: saved } }); return
    }
    if (request.method() === 'DELETE') { packs.delete(id); await route.fulfill({ status: 204 }); return }
    if (id) { await route.fulfill({ status: packs.has(id) ? 200 : 404, json: packs.has(id) ? { data: packs.get(id) } : { error: { message: 'Resource not found.' } } }); return }
    const query = (url.searchParams.get('search') ?? '').toLowerCase()
    const data = [...packs.values()].filter((pack) => `${pack.name} ${pack.subject}`.toLowerCase().includes(query)).map((pack) => ({ ...pack, words: undefined }))
    await route.fulfill({ json: { data, meta: { current_page: 1, last_page: 1, total: data.length } } })
  })
  return state
}

function savedPack(): WordSearchPack {
  return { id: 'search-existing', name: 'English Fruits', description: 'Find the fruits.', subject: 'Bahasa Inggris', grade_level: 'VIII', difficulty: 'easy', words: ['APPLE', 'BANANA', 'ORANGE'], words_count: 3, updated_at: null }
}

async function fillNewPack(page: Page) {
  await page.getByRole('button', { name: 'Buat paket Cari Kata' }).click()
  await page.getByLabel('Nama paket', { exact: true }).fill('English Fruits')
  await page.getByLabel('Kelas', { exact: true }).fill('VIII')
  await page.getByLabel('Daftar kata', { exact: true }).fill('apple\nbanana\norange')
}

test('teacher creates, reloads, and plays the exact saved English vocabulary', async ({ page }) => {
  const api = await mockSearch(page)
  await page.goto(studioUrl)
  await fillNewPack(page)
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page).toHaveURL(/pack=search-1/)
  await expect(page.getByLabel('Daftar kata', { exact: true })).toHaveValue('APPLE\nBANANA\nORANGE')
  expect(api.packs.get('search-1')?.words).toEqual(['APPLE', 'BANANA', 'ORANGE'])
  await page.reload()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('English Fruits')
  await page.getByRole('link', { name: 'Mainkan paket', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'English Fruits', exact: true })).toBeVisible()
  await expect(page.getByLabel('Kata dalam paket')).toHaveText('APPLEBANANAORANGE')
  await page.getByRole('button', { name: 'Mulai mencari' }).click()
  await expect(page.getByRole('list', { name: 'Daftar kata' })).toHaveText('APPLEBelum ditemukanBANANABelum ditemukanORANGEBelum ditemukan')
  expect(await page.evaluate(() => localStorage.getItem('utiplay.word-search.settings.v1'))).toBeNull()
})

test('unsaved changes are protected and failed save preserves the full form', async ({ page }) => {
  const api = await mockSearch(page)
  api.packs.set('search-existing', savedPack())
  await page.goto(`${studioUrl}&pack=search-existing`)
  await page.getByLabel('Nama paket', { exact: true }).fill('English Animals')
  await page.getByLabel('Daftar kata', { exact: true }).fill('CAT,DOG,BIRD')
  await page.getByRole('button', { name: 'Daftar paket', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Perubahan belum disimpan' })
  await dialog.getByRole('button', { name: 'Tetap mengedit' }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('English Animals')
  api.failNextSave = true
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Penyimpanan sedang tidak tersedia.')
  await expect(page.getByLabel('Daftar kata', { exact: true })).toHaveValue('CAT,DOG,BIRD')
  await expect(page.getByRole('link', { name: 'Mainkan paket' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Paket tersimpan ke akunmu')
  expect(api.packs.get('search-existing')?.words).toEqual(['CAT', 'DOG', 'BIRD'])
  await page.getByLabel('Daftar kata', { exact: true }).fill('CAT,DOG,FISH')
  await expect(page.getByText('Paket tersimpan ke akunmu. Siap dimainkan!', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Mainkan paket' })).toHaveCount(0)
})

test('invalid duplicates and words that exceed the board never send a save request', async ({ page }) => {
  const api = await mockSearch(page)
  await page.goto(studioUrl)
  await fillNewPack(page)
  await page.getByLabel('Daftar kata', { exact: true }).fill('APPLE, apple, ORANGE')
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Ada kata yang sama')
  await page.getByLabel('Daftar kata', { exact: true }).fill('ENVIRONMENT, KNOWLEDGE, VOCABULARY')
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('2–8 huruf')
  expect(api.requests.filter((request) => request.startsWith('POST') && request.includes('word-search'))).toHaveLength(0)
  await page.getByLabel('Tingkat kesulitan', { exact: true }).selectOption('hard')
  await page.getByRole('button', { name: 'Simpan paket', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Mainkan paket' })).toBeVisible()
})

test('delete cancellation keeps the saved pack and approval removes only that pack', async ({ page }) => {
  const api = await mockSearch(page)
  api.packs.set('search-existing', savedPack())
  await page.goto(studioUrl)
  await page.getByRole('button', { name: 'Hapus', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Hapus paket Cari Kata?' })
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click()
  expect(api.packs.size).toBe(1)
  await page.getByRole('button', { name: 'Hapus', exact: true }).click()
  await dialog.getByRole('button', { name: 'Hapus paket', exact: true }).click()
  await expect(page.getByText('Belum ada paket Cari Kata.', { exact: false })).toBeVisible()
  expect(api.packs.size).toBe(0)
})

test('guest cannot use the Studio editor and missing private game packs do not fall back silently', async ({ page }) => {
  await mockUi(page, 'guest')
  await page.goto(`${studioUrl}&pack=new`)
  await expect(page.getByRole('dialog', { name: 'Masuk dulu, yuk!' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Editor Cari Kata' })).toHaveCount(0)
  await page.goto('/?game=cari-kata&view=play&pack=missing')
  await expect(page.getByRole('alert')).toContainText('Paket tidak ditemukan')
  await expect(page.getByRole('button', { name: 'Mulai mencari' })).toHaveCount(0)
})

test('member sees a play action without authoring controls or package requests', async ({ page }) => {
  const requests = await mockUi(page)
  await page.route(`${API}/api/v1/auth/session`, (route) => route.fulfill({ json: { data: { id: 'member', name: 'Member', email: null, status: 'active', identities: [], memberships: [] } } }))
  await page.goto(studioUrl)
  await expect(page.getByRole('heading', { name: 'Main Cari Kata', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Main Cari Kata', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buat paket Cari Kata' })).toHaveCount(0)
  expect(requests.filter((request) => request.includes('/word-search/packs'))).toHaveLength(0)
})

for (const width of [320, 390, 1440]) {
  test(`editor, saved list and navigation remain usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const api = await mockSearch(page)
    api.packs.set('search-existing', savedPack())
    await page.goto(studioUrl)
    await expect(page.getByRole('heading', { name: 'English Fruits' })).toBeVisible()
    await page.getByRole('button', { name: 'Buka editor', exact: true }).click()
    await expect(page.getByLabel('Daftar kata', { exact: true })).toHaveValue('APPLE\nBANANA\nORANGE')
    expect(await page.locator('.studio-body').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    await page.getByLabel('Daftar kata', { exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/word-search-editor-${width}.png` })
    await page.getByRole('link', { name: 'Mainkan paket' }).click()
    await expect(page.getByRole('heading', { name: 'English Fruits', exact: true })).toBeVisible()
    expect(await page.locator('.ws-shell').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  })
}
