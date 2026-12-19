import { expect, test, type Page } from '@playwright/test'
import { addArcadeQuestion, openArcadeQuestion, setArcadeFlowMode } from './fixtures/arcade-editor'
import { mockUi } from './fixtures/studio'
import { expectArcadeViewport } from './fixtures/viewport'
import { validateArcadePack, type ArcadeQuestion, type HotspotQuestion, type OrderingQuestion } from '../src/games/arcade/engine'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const ordering: OrderingQuestion = { id: 'morning', type: 'ordering', title: 'Urutan pagi', seconds: 40, prompt: 'Urutkan kegiatan pagi dari yang pertama.', items: ['Bangun tidur', 'Mandi', 'Sarapan', 'Berangkat sekolah'] }
const hotspot: HotspotQuestion = { id: 'robot-parts', type: 'hotspot', title: 'Bagian maskot', seconds: 40, prompt: 'Pasang label bagian maskot.', imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: 'Maskot robot biru dengan cincin', spots: [{ id: 'head', label: 'Kepala', x: 50, y: 22 }, { id: 'body', label: 'Badan', x: 50, y: 68 }, { id: 'ring', label: 'Cincin', x: 12, y: 50 }] }

async function freeze(page: Page) { const now = Date.now(); await page.clock.install({ time: now }); await page.clock.pauseAt(now + 1000) }
async function localPack(page: Page, questions: ArcadeQuestion[]) {
  await mockUi(page)
  const pack = validateArcadePack({ id: 'ordering-hotspot-fixture', revision: 1, title: 'Latihan Urutkan dan Diagram', description: '', questions })
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto('/?game=arcade&view=play&draft=' + pack.id)
  await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  await freeze(page)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!', exact: true }).click()
}
async function place(page: Page, item: string) {
  await page.getByRole('group', { name: 'Bank item urutan', exact: true }).getByRole('button', { name: `Tambahkan ${item}`, exact: true }).click()
}
async function label(page: Page, text: string, spot: number) {
  await page.getByRole('group', { name: 'Bank label diagram', exact: true }).getByRole('button', { name: text, exact: true }).click()
  await page.getByRole('button', { name: new RegExp(`^Titik ${spot}\\b`) }).click()
}
async function hotspotImageReady(page: Page) {
  const img = page.locator('.am-hotspot-canvas img')
  await expect(img).toBeVisible()
  await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
}

test('practice ordering and hotspot accept wrong answers, correction, drag and show review', async ({ page }) => {
  await localPack(page, [ordering, hotspot])
  await expect(page.locator('.am-ordering-prompt')).toHaveText(ordering.prompt)
  await expect(page.getByRole('group', { name: 'Bank item urutan', exact: true }).getByRole('button')).toHaveCount(4)
  for (const item of ['Mandi', 'Bangun tidur', 'Sarapan', 'Berangkat sekolah']) await place(page, item)
  await expect(page.getByRole('status')).toContainText('Belum tepat. Posisi yang benar tetap ditandai')
  await expect(page.locator('.am-order-token.is-matched')).toHaveCount(2)
  await expect(page.locator('.am-order-token.is-wrong')).toHaveCount(2)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Kosongkan', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Bank item urutan', exact: true }).getByRole('button')).toHaveCount(4)
  for (const item of ordering.items) await place(page, item)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()

  await expect(page.locator('.am-hotspot-prompt')).toHaveText(hotspot.prompt)
  await hotspotImageReady(page)
  await expect(page.locator('.am-hotspot-spot')).toHaveCount(3)
  await label(page, 'Badan', 1)
  await expect(page.getByRole('button', { name: /^Titik 1: Badan, belum tepat$/ })).toBeVisible()
  await page.getByRole('group', { name: 'Bank label diagram', exact: true }).getByRole('button', { name: 'Kepala', exact: true }).dragTo(page.getByRole('button', { name: /^Titik 1\b/ }))
  await expect(page.getByRole('button', { name: /^Titik 1: Kepala, sudah benar$/ })).toBeVisible()
  await label(page, 'Badan', 2)
  await label(page, 'Cincin', 3)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  await page.getByRole('button', { name: 'Lihat hasil putaran', exact: true }).click()
  const results = page.getByRole('list', { name: 'Hasil setiap soal' })
  await expect(results.locator('li')).toHaveCount(2)
  await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  const review = page.getByRole('list', { name: 'Pembahasan setiap soal' })
  await expect(review.locator('li')).toHaveCount(2)
  await expect(review).toContainText('Bangun tidur → Mandi → Sarapan → Berangkat sekolah')
  await expect(review.locator('.am-review-diagram')).toBeVisible()
  await expect(review.locator('.am-review-spot')).toHaveCount(3)
  await expect(review).toContainText('Kepala (50%, 22%) · Badan (50%, 68%) · Cincin (12%, 50%)')
})

test('ordering and hotspot award partial score on timeout', async ({ page }) => {
  await localPack(page, [ordering, hotspot])
  await place(page, 'Bangun tidur')
  await place(page, 'Mandi')
  await expect(page.getByRole('status')).toContainText('Ada yang sudah tepat')
  await page.clock.fastForward(40_000)
  await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
  await hotspotImageReady(page)
  await label(page, 'Kepala', 1)
  await expect(page.getByRole('status')).toContainText('Ada yang sudah tepat')
  await page.clock.fastForward(40_000)
  await page.getByRole('button', { name: 'Lihat hasil putaran', exact: true }).click()
  const results = page.getByRole('list', { name: 'Hasil setiap soal' })
  await expect(results.locator('li')).toHaveCount(2)
  await expect(results.locator('li').nth(0)).toContainText('2/4 posisi')
  await expect(results.locator('li').nth(0)).toContainText('+50')
  await expect(results.locator('li').nth(1)).toContainText('1/3 titik')
  await expect(results.locator('li').nth(1)).toContainText('+33')
})

for (const [width, height] of [[1366, 650], [390, 844], [320, 568], [568, 320]] as const) {
  test(`ordering and hotspot fit ${width}x${height} without horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await localPack(page, [ordering, hotspot])
    await expectArcadeViewport(page)
    expect(await page.locator('.arcade-play').evaluate((arena) => {
      const errors: string[] = []
      for (const node of Array.from(arena.querySelectorAll<HTMLElement>('.am-ordering,.am-ordering-prompt,.am-order-zone,.am-ordering .am-token-bank'))) {
        const box = node.getBoundingClientRect()
        if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1 || node.scrollWidth > node.clientWidth + 1) errors.push(node.className + ':' + [box.x, box.y, box.width, box.height, node.scrollWidth, node.clientWidth].map(Math.round).join(','))
      }
      if (arena.querySelectorAll('.am-order-zone').length !== 1) errors.push('missing order zone')
      return errors
    })).toEqual([])
    if (width === 390 || width === 1366) await page.screenshot({ path: `test-results/arcade-ordering-${width}.png`, animations: 'disabled' })
    for (const item of ordering.items) {
      const button = page.getByRole('group', { name: 'Bank item urutan', exact: true }).getByRole('button', { name: `Tambahkan ${item}`, exact: true })
      await button.scrollIntoViewIfNeeded(); await button.click()
    }
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).click()
    await hotspotImageReady(page)
    await expectArcadeViewport(page)
    expect(await page.locator('.arcade-play').evaluate((arena) => {
      const errors: string[] = []
      const frame = arena.querySelector<HTMLElement>('.am-hotspot-frame')!
      const canvas = arena.querySelector<HTMLElement>('.am-hotspot-canvas')!
      const image = canvas.querySelector<HTMLImageElement>('img')!
      const frameBox = frame.getBoundingClientRect(), box = canvas.getBoundingClientRect()
      if (image.naturalWidth <= 0) errors.push('hotspot image not decoded')
      if (box.left < frameBox.left - 1 || box.right > frameBox.right + 1 || box.top < frameBox.top - 1 || box.bottom > frameBox.bottom + 1) errors.push('canvas outside frame')
      if (box.width < 60 || box.height < 60) errors.push('canvas too small ' + box.width + 'x' + box.height)
      if (Math.abs(box.width / box.height - image.naturalWidth / image.naturalHeight) > 0.06) errors.push('canvas aspect ' + box.width / box.height)
      for (const spot of Array.from(canvas.querySelectorAll<HTMLElement>('.am-hotspot-spot'))) {
        const pin = spot.getBoundingClientRect()
        if (pin.width < 38 || pin.height < 38) errors.push('pin below touch target')
        if (pin.left < box.left - 30 || pin.right > box.right + 30) errors.push('pin far outside canvas')
      }
      const head = canvas.parentElement!.parentElement!.querySelector<HTMLElement>('.am-hotspot-head')!
      if (head.scrollWidth > head.clientWidth + 1) errors.push('head overflow')
      return errors
    })).toEqual([])
    if (width === 390 || width === 1366) await page.screenshot({ path: `test-results/arcade-hotspot-${width}.png`, animations: 'disabled' })
    for (const [text, spot] of [['Kepala', 1], ['Badan', 2], ['Cincin', 3]] as const) {
      const bankButton = page.getByRole('group', { name: 'Bank label diagram', exact: true }).getByRole('button', { name: text, exact: true })
      await bankButton.scrollIntoViewIfNeeded(); await bankButton.click()
      const point = page.getByRole('button', { name: new RegExp(`^Titik ${spot}\\b`) })
      await point.scrollIntoViewIfNeeded(); await point.click()
    }
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  })
}

test.describe('mobile touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  test('ordering and hotspot accept touch placement and return to the bank', async ({ page }) => {
    await localPack(page, [ordering, hotspot])
    const bank = page.getByRole('group', { name: 'Bank item urutan', exact: true })
    await bank.getByRole('button', { name: 'Tambahkan Mandi', exact: true }).tap()
    await page.getByRole('button', { name: /^Urutan 1: Mandi/ }).tap()
    await expect(bank.getByRole('button', { name: 'Tambahkan Mandi', exact: true })).toBeVisible()
    for (const item of ordering.items) await bank.getByRole('button', { name: `Tambahkan ${item}`, exact: true }).tap()
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    await page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true }).tap()
    await hotspotImageReady(page)
    await label(page, 'Kepala', 1)
    await page.getByRole('button', { name: /^Titik 1: Kepala, sudah benar$/ }).tap()
    await label(page, 'Kepala', 1)
    await label(page, 'Badan', 2)
    await label(page, 'Cincin', 3)
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  })
})

test('teacher authors ordering and hotspot with image upload, pin drag, save and preview', async ({ page }) => {
  test.setTimeout(90_000)
  await mockUi(page)
  await page.goto('/?view=studio&game=arcade&pack=new')
  await expect(page.getByLabel('Deskripsi', { exact: true })).toHaveValue('', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Lanjut ke soal', exact: true }).click()
  await addArcadeQuestion(page, ordering)
  await page.getByRole('button', { name: 'Tambah item', exact: true }).click()
  const orderRows = page.locator('.arcade-ordering-builder .studio-builder-row')
  await expect(orderRows).toHaveCount(5)
  await orderRows.nth(4).locator('input').fill('Belajar')
  await page.getByRole('button', { name: 'Naikkan item 5', exact: true }).click()
  await expect(orderRows.nth(3).locator('input')).toHaveValue('Belajar')
  await page.getByRole('button', { name: 'Turunkan item 4', exact: true }).click()
  await expect(orderRows.nth(4).locator('input')).toHaveValue('Belajar')
  await page.getByRole('button', { name: 'Hapus item 5', exact: true }).click()
  await expect(orderRows).toHaveCount(4)

  await page.getByRole('button', { name: 'Tambah soal', exact: true }).click()
  await page.getByRole('dialog', { name: 'Tambah soal', exact: true }).getByRole('button', { name: 'Tambah soal Hotspot / Label Diagram', exact: true }).click()
  await page.getByLabel('Pertanyaan soal 2', { exact: true }).fill(hotspot.prompt)
  await expect(page.locator('.studio-hotspot-empty')).toBeVisible()
  await expect(page.getByLabel('URL gambar soal 2', { exact: true })).toHaveAttribute('required', '')
  await page.getByLabel('Unggah gambar soal 2', { exact: true }).setInputFiles('public/assets/brand/utiplay-icon.png')
  await expect(page.locator('.arcade-image-stage .am-upload-preview')).toHaveAttribute('src', /^data:image\/png/)
  await expect(page.getByLabel('Deskripsi gambar soal 2', { exact: true })).toHaveValue('utiplay icon')
  await page.getByLabel('Deskripsi gambar soal 2', { exact: true }).fill(hotspot.imageAlt)
  const canvas = page.locator('.studio-hotspot-canvas')
  await expect(canvas.locator('img')).toBeVisible()
  await expect.poll(() => canvas.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByText('Tambahkan minimal 2 titik lagi', { exact: false })).toBeVisible()
  for (const spot of hotspot.spots) {
    const box = (await canvas.boundingBox())!
    await canvas.click({ position: { x: box.width * spot.x / 100, y: box.height * spot.y / 100 } })
  }
  const pins = canvas.locator('.studio-hotspot-spot')
  await expect(pins).toHaveCount(3)
  const spotRows = page.locator('.studio-hotspot-rows .studio-builder-row')
  for (const [index, spot] of hotspot.spots.entries()) await spotRows.nth(index).locator('input').fill(spot.label)
  const coords = page.locator('.arcade-hotspot-coords')
  const initial = (await coords.nth(2).textContent())!.match(/([\d.]+)% · ([\d.]+)%/)!
  expect(Math.abs(parseFloat(initial[1]) - 12)).toBeLessThan(1)
  expect(Math.abs(parseFloat(initial[2]) - 50)).toBeLessThan(1)
  const box = (await canvas.boundingBox())!
  const pinBox = (await pins.nth(2).boundingBox())!
  await page.mouse.move(pinBox.x + pinBox.width / 2, pinBox.y + pinBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.62, { steps: 6 })
  await page.mouse.up()
  await expect(coords.nth(2)).not.toHaveText(`${initial[1]}% · ${initial[2]}%`)
  const moved = (await coords.nth(2).textContent())!.match(/([\d.]+)% · ([\d.]+)%/)!
  expect(parseFloat(moved[1])).toBeGreaterThan(33)
  expect(parseFloat(moved[1])).toBeLessThan(37)
  expect(parseFloat(moved[2])).toBeGreaterThan(60)
  expect(parseFloat(moved[2])).toBeLessThan(64)
  await page.screenshot({ path: 'test-results/arcade-hotspot-studio-desktop.png', fullPage: true })
  expect(await page.locator('.studio-body').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)

  await page.getByRole('button', { name: 'Simpan draf latihan', exact: true }).click()
  await expect(page).not.toHaveURL(/pack=new$/)
  await expect(page.getByRole('status').filter({ hasText: 'Draf tersimpan di browser ini.' })).toBeVisible()
  await page.reload()
  await openArcadeQuestion(page, 1)
  await expect(page.getByLabel('Pertanyaan soal 1', { exact: true })).toHaveValue(ordering.prompt)
  await expect(page.locator('.arcade-ordering-builder .studio-builder-row').nth(3).locator('input')).toHaveValue('Berangkat sekolah')
  await openArcadeQuestion(page, 2)
  await expect(page.getByLabel('Pertanyaan soal 2', { exact: true })).toHaveValue(hotspot.prompt)
  await expect(page.locator('.arcade-image-stage .am-upload-preview')).toHaveAttribute('src', /^data:image\/png/)
  await expect(page.locator('.studio-hotspot-spot')).toHaveCount(3)
  for (const [index, spot] of hotspot.spots.entries()) await expect(page.locator('.studio-hotspot-rows .studio-builder-row').nth(index).locator('input')).toHaveValue(spot.label)
  await expect(page.locator('.arcade-hotspot-coords').nth(2)).toHaveText(`${moved[1]}% · ${moved[2]}%`)

  await page.getByRole('button', { name: 'Pratinjau putaran', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Mulai putaran', exact: true })).toBeVisible()
  await page.clock.install()
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.locator('.arcade-play')).toBeVisible()
  for (const item of ordering.items) await place(page, item)
  await expect(page.locator('.am-hotspot-prompt')).toHaveText(hotspot.prompt)
  await hotspotImageReady(page)
  for (const [text, spot] of [['Kepala', 1], ['Badan', 2], ['Cincin', 3]] as const) await label(page, text, spot)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
})

test.describe('mobile studio', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('ordering and hotspot editors fit on a phone', async ({ page }) => {
    await mockUi(page)
    await page.goto('/?view=studio&game=arcade&pack=new-mixed')
    await setArcadeFlowMode(page, 'learn')
    await openArcadeQuestion(page, 11)
    await expect(page.locator('.arcade-ordering-builder .studio-builder-row').first()).toBeVisible()
    expect(await page.locator('.studio-body').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    await page.screenshot({ path: 'test-results/arcade-ordering-studio-mobile.png', fullPage: true })
    await openArcadeQuestion(page, 12)
    await expect(page.locator('.studio-hotspot-canvas img')).toBeVisible()
    await expect(page.locator('.studio-hotspot-spot')).toHaveCount(3)
    expect(await page.locator('.studio-body').evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
    const box = (await page.locator('.studio-hotspot-canvas').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    await page.screenshot({ path: 'test-results/arcade-hotspot-studio-mobile.png', fullPage: true })
  })
})

test('online ordering sends shuffled-token indexes and hotspot uses presentation labels', async ({ page }) => {
  await mockUi(page)
  const now = Date.now()
  let orderingSnapshot: ArcadeSnapshot = { id: 'order-online', pack_id: 'order-pack', title: 'Urutan daring', version: 1, ruleset: 'arcade.competitive.v7', sequence: 1, index: 0, count: 1, phase: 'playing', server_now: now, deadline: now + 40_000, remaining_ms: 40_000, score: 0, results: [], feedback: 'start', question: { ...ordering, items: ['Tiga', 'Satu', 'Dua'] }, units: 3, puzzle: null, deck: [], order: [0, 1, 2], presentation: {}, found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false, streak: 0, charges: 0, powerUpsUsed: 0, roundPowerUpsUsed: 0 }
  let hotspotSnapshot: ArcadeSnapshot = { id: 'spot-online', pack_id: 'spot-pack', title: 'Diagram daring', version: 1, ruleset: 'arcade.competitive.v7', sequence: 1, index: 0, count: 1, phase: 'playing', server_now: now, deadline: now + 40_000, remaining_ms: 40_000, score: 0, results: [], feedback: 'start', question: { ...hotspot, spots: hotspot.spots.map(({ id, x, y }) => ({ id, label: '', x, y })) }, units: 3, puzzle: null, deck: [], order: [0, 1, 2], presentation: { hotspotLabels: ['Badan', 'Cincin', 'Kepala'] }, found: [], opened: [], revealUntil: null, arrangement: [], fill: [null, null, null], hintUsed: false, streak: 0, charges: 0, powerUpsUsed: 0, roundPowerUpsUsed: 0 }
  const orderCommands: unknown[] = []
  const spotCommands: unknown[] = []
  await page.route(`${API}/api/v1/utiplay/arcade/runs/order-online`, (route) => route.fulfill({ json: { data: orderingSnapshot } }))
  await page.route(`${API}/api/v1/utiplay/arcade/runs/order-online/commands`, async (route) => {
    const command = route.request().postDataJSON().command as { kind: 'arrange'; order: number[] }
    orderCommands.push(command)
    if (command.order.length < 3) {
      orderingSnapshot = { ...orderingSnapshot, sequence: orderCommands.length + 1, arrangement: command.order, feedback: 'arrange' }
    } else {
      orderingSnapshot = { ...orderingSnapshot, sequence: orderCommands.length + 1, phase: 'round-result', arrangement: [1, 2, 0], found: ['pos-0', 'pos-1', 'pos-2'], feedback: 'complete', results: [{ questionId: ordering.id, questionType: 'ordering', title: ordering.title, status: 'complete', found: 3, total: 3, score: 400, remainingMs: 40_000, submitted: 'Satu → Dua → Tiga' }] }
    }
    await route.fulfill({ json: { data: orderingSnapshot } })
  })
  await page.route(`${API}/api/v1/utiplay/arcade/runs/spot-online`, (route) => route.fulfill({ json: { data: hotspotSnapshot } }))
  await page.route(`${API}/api/v1/utiplay/arcade/runs/spot-online/commands`, async (route) => {
    const command = route.request().postDataJSON().command as { kind: 'label'; values: (number | null)[] }
    spotCommands.push(command)
    if (spotCommands.length <= 2) {
      hotspotSnapshot = { ...hotspotSnapshot, sequence: spotCommands.length + 1, fill: command.values, found: (['head', 'body', 'ring'] as const).filter((_, index) => command.values[index] !== null), feedback: 'label' }
    } else {
      hotspotSnapshot = { ...hotspotSnapshot, sequence: 4, phase: 'round-result', fill: [2, 0, 1], found: ['head', 'body', 'ring'], feedback: 'complete', results: [{ questionId: hotspot.id, questionType: 'hotspot', title: hotspot.title, status: 'complete', found: 3, total: 3, score: 400, remainingMs: 40_000, submitted: 'Kepala · Badan · Cincin' }] }
    }
    await route.fulfill({ json: { data: hotspotSnapshot } })
  })

  await page.goto('/?game=arcade&view=play&run=order-online')
  for (const item of ['Satu', 'Dua', 'Tiga']) await place(page, item)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  expect(orderCommands).toEqual([{ kind: 'arrange', order: [1] }, { kind: 'arrange', order: [1, 2] }, { kind: 'arrange', order: [1, 2, 0] }])

  await page.goto('/?game=arcade&view=play&run=spot-online')
  await hotspotImageReady(page)
  const bank = page.getByRole('group', { name: 'Bank label diagram', exact: true })
  await expect(bank.getByRole('button')).toHaveCount(3)
  await expect(bank.getByRole('button', { name: 'Kepala', exact: true })).toHaveCount(1)
  await label(page, 'Kepala', 1)
  await expect.poll(() => spotCommands.length).toBe(1)
  await label(page, 'Badan', 2)
  await label(page, 'Cincin', 3)
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
  expect(spotCommands).toEqual([{ kind: 'label', values: [2, null, null] }, { kind: 'label', values: [2, 0, null] }, { kind: 'label', values: [2, 0, 1] }])
})

test('online hotspot uses presentation labels for review and bank without revealing spot labels', async ({ page }) => {
  await mockUi(page)
  const now = Date.now()
  const snapshot: ArcadeSnapshot = { id: 'spot-finished', pack_id: 'spot-pack', title: 'Diagram daring', version: 1, ruleset: 'arcade.competitive.v7', sequence: 1, index: 0, count: 1, phase: 'finished', server_now: now, deadline: null, remaining_ms: 0, score: 400, results: [{ questionId: hotspot.id, questionType: 'hotspot', title: hotspot.title, status: 'complete', found: 3, total: 3, score: 400, remainingMs: 12_000, submitted: 'Kepala · Badan · Cincin' }], feedback: 'finish', question: { ...hotspot, spots: hotspot.spots.map(({ id, x, y }) => ({ id, label: '', x, y })) }, units: 3, puzzle: null, deck: [], order: [0, 1, 2], presentation: { hotspotLabels: ['Badan', 'Cincin', 'Kepala'] }, found: ['head', 'body', 'ring'], opened: [], revealUntil: null, arrangement: [], fill: [2, 0, 1], hintUsed: false, solution: hotspot, review: [hotspot], review_available: true }
  await page.route(`${API}/api/v1/utiplay/arcade/runs/spot-finished`, (route) => route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=arcade&view=play&run=spot-finished')
  await expect(page.getByRole('heading', { name: 'Rekormu sudah tercatat!' })).toBeVisible()
  await page.getByRole('button', { name: 'Lihat pembahasan', exact: true }).click()
  const review = page.getByRole('dialog').filter({ hasText: 'Pembahasan' }).or(page.locator('.am-review-list')).first()
  await expect(review).toContainText('Kepala · Badan · Cincin')
  await expect(review.locator('.am-review-diagram')).toBeVisible()
  await expect(review.locator('.am-review-spot')).toHaveCount(3)
})
