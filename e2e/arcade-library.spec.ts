import { expect, test, type Page } from '@playwright/test'
import { SAMPLE_ARCADE_PACK } from '../src/games/arcade/engine'
import type { ArcadeCloudSummary } from '../src/services/arcade-api'
import { mockUi } from './fixtures/studio'
import { closeArcadeAccess, openArcadeAccess } from './fixtures/arcade-editor'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
function fixtures(): ArcadeCloudSummary[] {
  const packs: ArcadeCloudSummary[] = Array.from({ length: 12 }, (_, index) => ({ ...SAMPLE_ARCADE_PACK, id: 'library-' + index, title: `COC Sumpah Pemuda · Sesi ${index + 1}: ${index % 2 ? 'Pengetahuan umum' : 'Dasar'}`, subject: index % 2 ? 'IPA' : 'Umum', status: index === 11 ? 'archived' : index === 10 ? 'draft' : 'published', published_version: index === 10 ? null : 1, questions_count: 20, visibility: 'unlisted', cover: { preset: (['controller', 'camera', 'calculator', 'cards'] as const)[index % 4] } }))
  const assessment = { passing_score: 75, review: 'after_all_windows_close' as const, classrooms: [{ id: 'class-9a', name: 'IX A' }] }
  packs[3] = { ...packs[3], flow: { mode: 'assessment', seconds: 600, bonusSeconds: 0, bonusCapSeconds: 0 }, assessment }
  packs[4] = { ...packs[4], flow: { mode: 'assessment', seconds: 600, bonusSeconds: 0, bonusCapSeconds: 0 }, assessment: { ...assessment, standalone_remedial: true } }
  return packs
}
async function library(page: Page, options: { delayed?: Promise<void>; fail?: () => boolean } = {}) {
  await mockUi(page)
  const packs = fixtures(), batches: string[][] = [], singles: string[] = []
  packs[0].short_code = 'guru123'
  await page.route(API + '/api/v1/utiplay/arcade/packs', route => route.fulfill({ json: { data: packs } }))
  await page.route(API + '/api/v1/utiplay/arcade/packs/archive', async route => {
    const ids = route.request().postDataJSON().ids as string[]; batches.push(ids)
    if (options.delayed) await options.delayed
    if (options.fail?.()) { await route.fulfill({ status: 400, json: { message: 'Arsip sedang terganggu.' } }); return }
    for (const pack of packs) if (ids.includes(pack.id)) pack.status = 'archived'
    await route.fulfill({ json: { data: { archived_ids: ids, changed_count: ids.length } } })
  })
  await page.route(API + '/api/v1/utiplay/arcade/packs/*/access', async route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2)!
    const body = route.request().postDataJSON() as Record<string, unknown>
    const pack = packs.find(item => item.id === id)!
    Object.assign(pack, body, { revision: (pack.revision ?? 1) + 1 })
    await route.fulfill({ json: { data: pack } })
  })
  await page.route(API + '/api/v1/utiplay/arcade/packs/*/archive', async route => {
    const id = new URL(route.request().url()).pathname.split('/').at(-2)!
    singles.push(id)
    const pack = packs.find(pack => pack.id === id)!
    pack.status = 'archived'
    await route.fulfill({ json: { data: pack } })
  })
  await page.goto('/?view=studio&game=arcade')
  await expect(page.getByRole('list', { name: 'Daftar paket akun', exact: true }).locator('.al-card')).toHaveCount(11, { timeout: 20000 })
  return { packs, batches, singles }
}

for (const [width, height, columns] of [[1366, 768, 5], [1920, 1080, 7], [390, 844, 1], [320, 568, 1]]) test(`compact Arcade cards fit at ${width}px with accessible covers and actions`, async ({ page }) => {
  await page.setViewportSize({ width, height })
  await library(page)
  const grid = page.getByRole('list', { name: 'Daftar paket akun', exact: true })
  const count = await grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  expect(count).toBeGreaterThanOrEqual(columns)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(grid.getByRole('button', { name: 'Edit paket akun', exact: true })).toHaveCount(11)
  await expect(grid.locator('.al-card-count').first()).toHaveText('20 soal')
  // Check the actual first view. Scrolling here would conceal oversized chrome.
  expect(await page.locator('.studio-body').evaluate(element => element.scrollTop)).toBe(0)
  await expect(grid.locator('.al-card-cover').first()).toBeInViewport()
  if (width >= 1000) {
    await expect(grid.getByRole('button', { name: 'Edit paket akun', exact: true }).nth(columns - 1)).toBeInViewport({ ratio: 1 })
    const bounds = (await grid.boundingBox())!
    expect(bounds.y).toBeLessThan(height * .4)
    expect(bounds.width / (width - 190)).toBeGreaterThan(.9)
  }
  await page.screenshot({ path: test.info().outputPath(`arcade-cards-${width}.png`), fullPage: true })
})

test('filters assessment and remedial packs apart from regular arcade packs', async ({ page }) => {
  await library(page)
  const grid = page.getByRole('list', { name: 'Daftar paket akun', exact: true })
  const kind = page.getByLabel('Jenis paket', { exact: true })

  await expect(grid.locator('.al-card')).toHaveCount(11)

  await kind.selectOption('assessment')
  await expect(grid.locator('.al-card')).toHaveCount(1)
  await expect(grid.locator('.al-card-badge')).toContainText('Asesmen · Terbit')

  await kind.selectOption('remedial')
  await expect(grid.locator('.al-card')).toHaveCount(1)
  await expect(grid.locator('.al-card-badge')).toContainText('Remedial · Terbit')

  await kind.selectOption('arcade')
  await expect(grid.locator('.al-card')).toHaveCount(9)
  await expect(grid.locator('.al-card-badge').first()).toContainText('Arcade ·')

  await kind.selectOption('all')
  await expect(grid.locator('.al-card')).toHaveCount(11)
})

test('a teacher can copy the published pack link from its Studio card', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const { packs } = await library(page)
  const share = page.getByRole('button', { name: `Bagikan ${packs[0].title}`, exact: true })
  await share.click()
  const dialog = page.getByRole('dialog', { name: 'Bagikan tantangan' })
  const url = new URL('/a/guru123', page.url()).href
  await expect(dialog.getByRole('textbox', { name: 'Tautan tantangan' })).toHaveValue(url)
  await dialog.getByRole('button', { name: 'Salin tautan' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Tautan disalin.')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url)
  await page.keyboard.press('Escape')
  await expect(share).toBeFocused()

  await page.getByLabel('Status paket', { exact: true }).selectOption('all')
  for (const pack of packs.filter(item => item.status !== 'published')) {
    await expect(page.getByRole('button', { name: `Bagikan ${pack.title}`, exact: true })).toHaveCount(0)
  }
})

test('bulk archive confirms the count, preserves a cancelled selection, locks controls and sends one request', async ({ page }) => {
  let release!: () => void
  const delayed = new Promise<void>(resolve => { release = resolve })
  const { packs, batches } = await library(page, { delayed })
  await page.getByRole('checkbox', { name: 'Pilih paket ' + packs[0].title, exact: true }).check()
  await page.getByRole('checkbox', { name: 'Pilih paket ' + packs[1].title, exact: true }).check()
  await page.getByRole('button', { name: 'Arsipkan yang dipilih (2)', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Arsipkan 2 paket?', exact: true })
  await expect(dialog).toContainText('Riwayat dan putaran yang sudah dimulai tetap tersedia.')
  await dialog.getByRole('button', { name: 'Batal', exact: true }).click()
  expect(batches).toHaveLength(0)
  await page.getByRole('button', { name: 'Arsipkan yang dipilih (2)', exact: true }).click()
  await dialog.getByRole('button', { name: 'Arsipkan', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Pilih semua paket yang ditampilkan', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Muat ulang paket akun', exact: true })).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Mengarsipkan paket…' })).toBeVisible()
  expect(batches).toEqual([['library-0', 'library-1']])
  release()
  await expect(page.getByRole('status').filter({ hasText: '2 paket berhasil diarsipkan.' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Daftar paket akun', exact: true }).locator('.al-card')).toHaveCount(9)
  await page.getByLabel('Status paket', { exact: true }).selectOption('archived')
  await expect(page.getByRole('list', { name: 'Daftar paket akun', exact: true }).locator('.al-card')).toHaveCount(3)
  await expect(page.getByRole('checkbox', { name: 'Pilih paket ' + packs[0].title, exact: true })).toHaveCount(0)
  await page.getByLabel('Tindakan untuk ' + packs[0].title, { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Pulihkan', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hapus permanen', exact: true })).toBeVisible()
})

test('select all follows the visible search, shows partial selection and clears when the filter changes', async ({ page }) => {
  const { packs, batches } = await library(page)
  await page.getByLabel('Cari nama paket atau mata pelajaran', { exact: true }).fill('IPA')
  const selectAll = page.getByRole('checkbox', { name: 'Pilih semua paket yang ditampilkan', exact: true })
  await selectAll.check()
  await expect(page.getByRole('button', { name: 'Arsipkan yang dipilih (5)', exact: true })).toBeEnabled()
  await page.getByRole('checkbox', { name: 'Pilih paket ' + packs[1].title, exact: true }).uncheck()
  expect(await selectAll.evaluate(element => (element as HTMLInputElement).indeterminate)).toBe(true)
  await page.getByLabel('Status paket', { exact: true }).selectOption('all')
  await expect(page.getByRole('button', { name: 'Arsipkan yang dipilih', exact: true })).toBeDisabled()
  await selectAll.check()
  await expect(page.getByRole('checkbox', { name: 'Pilih paket ' + packs[11].title, exact: true })).toHaveCount(0)
  expect(batches).toHaveLength(0)
})

test('failed bulk archive keeps choices for retry and the card menu still archives one package', async ({ page }) => {
  let failed = true
  const { packs, batches, singles } = await library(page, { fail: () => failed })
  for (const pack of packs.slice(0, 2)) await page.getByRole('checkbox', { name: 'Pilih paket ' + pack.title, exact: true }).check()
  const submit = async () => {
    await page.getByRole('button', { name: 'Arsipkan yang dipilih (2)', exact: true }).click()
    await page.getByRole('dialog', { name: 'Arsipkan 2 paket?', exact: true }).getByRole('button', { name: 'Arsipkan', exact: true }).click()
  }
  await submit()
  await expect(page.getByRole('alert')).toContainText('Pilihanmu tetap tersimpan')
  await expect(page.getByRole('checkbox', { name: 'Pilih paket ' + packs[0].title, exact: true })).toBeChecked()
  failed = false
  await submit()
  await expect(page.getByRole('status').filter({ hasText: '2 paket berhasil diarsipkan.' })).toBeVisible()
  expect(batches).toHaveLength(2)
  await page.getByLabel('Tindakan untuk ' + packs[2].title, { exact: true }).click()
  const card = page.locator('.al-card').filter({ hasText: packs[2].title })
  await expect(card.getByRole('link', { name: 'Buka tantangan & peringkat', exact: true })).toHaveAttribute('href', /pack=library-2/)
  await card.getByRole('button', { name: 'Arsipkan', exact: true }).click()
  await page.getByRole('dialog', { name: 'Arsipkan 1 paket?', exact: true }).getByRole('button', { name: 'Arsipkan', exact: true }).click()
  await expect.poll(() => singles).toEqual(['library-2'])
})

test('quick lock and unlock button on published card toggles is_locked, badge, and filter', async ({ page }) => {
  const { packs } = await library(page)
  const target = packs[0]
  const card = page.locator('.al-card').filter({ hasText: target.title })
  const lockBtn = card.getByRole('button', { name: 'Kunci akses ' + target.title, exact: true })
  await expect(lockBtn).toHaveAttribute('aria-pressed', 'false')

  await lockBtn.click()
  await expect(page.getByRole('status').filter({ hasText: 'dikunci' })).toBeVisible()
  await expect(card).toHaveClass(/is-locked/)
  await expect(card.locator('.al-card-badge')).toContainText('Dikunci')

  const unlockBtn = card.getByRole('button', { name: 'Buka akses ' + target.title, exact: true })
  await expect(unlockBtn).toHaveAttribute('aria-pressed', 'true')

  await page.getByLabel('Status paket', { exact: true }).selectOption('locked')
  await expect(page.getByRole('list', { name: 'Daftar paket akun', exact: true }).locator('.al-card')).toHaveCount(1)

  await unlockBtn.click()
  await expect(page.getByRole('status').filter({ hasText: 'dibuka kembali' })).toBeVisible()
  await page.getByLabel('Status paket', { exact: true }).selectOption('active')
  await expect(card).not.toHaveClass(/is-locked/)
  await expect(card.getByRole('button', { name: 'Kunci akses ' + target.title, exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('locked pack remains visible in student lobby with clear locked state', async ({ page }) => {
  await mockUi(page)
  const lockedPack = {
    id: 'locked-sumatif',
    title: 'KISI-KISI SUMATIF AKHIR INFORMATIKA',
    description: 'Simulasi terkunci.',
    subject: 'Informatika',
    version: 1,
    questions_count: 50,
    types: ['multiple-choice'],
    ruleset: 'arcade.competitive.v6',
    flow: { mode: 'learn', seconds: 60, bonusSeconds: 0, bonusCapSeconds: 0 },
    is_locked: true,
    schedule_status: 'always',
    my_access: {
      attempt_limit: null,
      extra_attempts: 0,
      max_attempts: null,
      used_attempts: 0,
      finished_attempts: 0,
      abandoned_attempts: 0,
      expired_attempts: 0,
      remaining_attempts: null,
      opens_at: null,
      closes_at: null,
      is_locked: true,
      extended_until: null,
      effective_closes_at: null,
      schedule_status: 'always',
      can_start_new: false,
      can_abandon_and_start: false,
      blocked_reason: 'pack_locked',
      ongoing_run: null,
      ready_run_id: null,
    },
  }
  await page.route(API + '/api/v1/utiplay/arcade/catalog?*', route => route.fulfill({
    json: { data: [lockedPack], meta: { page: 1, last_page: 1, total: 1, subjects: ['Informatika'] } },
  }))
  await page.route(API + '/api/v1/utiplay/arcade/catalog/' + lockedPack.id + '/leaderboard*', route => route.fulfill({
    json: { data: { version: 1, ruleset: 'arcade.competitive.v6', entries: [], me: null } },
  }))

  await page.goto('/?game=arcade&view=play')
  const card = page.locator('[data-arcade-pack="locked-sumatif"]')
  await expect(card.getByText('Dikunci guru')).toHaveCount(0)
  const lockedButton = card.getByRole('button', { name: 'Terkunci: ' + lockedPack.title, exact: true })
  await expect(lockedButton).toBeEnabled()
  await expect(lockedButton).toHaveCSS('background-color', 'rgb(72, 81, 95)')
  await lockedButton.click()

  await expect(page.getByRole('heading', { name: lockedPack.title })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Terkunci', exact: true })).toBeDisabled()
  await expect(page.getByText('Dikunci guru', { exact: true })).toHaveCount(1)
  await expect(page.getByRole('timer')).toHaveCount(0)
})

test('schedule fields open visual calendar and clock picker in Studio editor without typing', async ({ page }) => {
  await mockUi(page)
  const savedPayloads: Array<{ opens_at?: string | null; closes_at?: string | null }> = []
  const pack = {
    ...SAMPLE_ARCADE_PACK,
    id: 'schedule-pack',
    title: 'Uji Jadwal Visual',
    subject: 'Informatika',
    status: 'published',
    visibility: 'unlisted',
    published_version: 1,
    revision: 1,
    attempt_limit: null,
    opens_at: null,
    closes_at: null,
    is_locked: false,
  }
  await page.route(API + '/api/v1/utiplay/arcade/packs/schedule-pack', async (route) => {
    if (route.request().method() === 'PUT') {
      const payload = route.request().postDataJSON() as { opens_at?: string | null; closes_at?: string | null }
      savedPayloads.push(payload)
      Object.assign(pack, payload, { revision: 2 })
      await route.fulfill({ json: { data: pack } })
      return
    }
    await route.fulfill({ json: { data: pack } })
  })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/?view=studio&game=arcade&pack=cloud%3Aschedule-pack')
  await openArcadeAccess(page)

  const opensTrigger = page.getByRole('button', { name: /^Jam mulai buka:/ })
  const closesTrigger = page.getByRole('button', { name: /^Jam berakhir tutup:/ })
  await expect(opensTrigger).toBeVisible({ timeout: 20000 })
  await opensTrigger.click()

  const opensDialog = page.getByRole('dialog', { name: 'Pemilih tanggal dan jam untuk Jam mulai buka', exact: true })
  await expect(opensDialog).toBeVisible()
  await opensDialog.getByRole('button', { name: 'Hari ini', exact: true }).click()
  await opensDialog.getByRole('button', { name: 'Jam 08', exact: true }).click()
  await opensDialog.getByRole('button', { name: 'Menit 30', exact: true }).click()
  await opensDialog.getByRole('button', { name: 'Atur jam berakhir tutup', exact: true }).click()

  const closesDialog = page.getByRole('dialog', { name: 'Pemilih tanggal dan jam untuk Jam berakhir tutup', exact: true })
  await expect(closesDialog).toBeVisible()
  await closesDialog.getByRole('button', { name: 'Besok', exact: true }).click()
  await closesDialog.getByRole('button', { name: '23:59', exact: true }).click()

  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await closesDialog.getByRole('button', { name: 'Selesai', exact: true }).click()
  await expect(opensTrigger).toContainText('08:30')
  await expect(closesTrigger).toContainText('23:59')

  await page.setViewportSize({ width: 1366, height: 768 })
  await closeArcadeAccess(page)
  await page.getByRole('button', { name: 'Simpan perubahan ke akun', exact: true }).click()
  await expect.poll(() => savedPayloads.length).toBe(1)
  expect(savedPayloads[0]?.opens_at).toBeTruthy()
  expect(savedPayloads[0]?.closes_at).toBeTruthy()
})
