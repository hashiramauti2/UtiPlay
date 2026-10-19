import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { INITIAL_MATCH_STATE } from '../src/games/word-pull/mock-match'

async function visibleGeometry(page: Page, selector: string) {
  await expect.poll(() => page.locator(selector).evaluateAll((nodes) => nodes.flatMap((node) => {
    const element = node as HTMLElement
    const b = element.getBoundingClientRect()
    if (!b.width || !b.height || getComputedStyle(element).display === 'none') return []
    return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1 ? [`${element.className}: ${b.x},${b.y} ${b.width}x${b.height}, scroll ${element.scrollWidth}x${element.scrollHeight}`] : []
  })), { timeout: 2000 }).toEqual([])
}

for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1366, 650]]) {
  test(`standalone largest word board fits ${width}x${height}`, async ({ page }) => {
    await mockUi(page, 'guest'); await page.setViewportSize({ width, height })
    await page.addInitScript(() => localStorage.setItem('utiplay.word-search.settings.v1', JSON.stringify({ theme: 'nature', difficulty: 'hard', custom: '' })))
    await page.goto('/?game=cari-kata&view=play')
    await page.getByRole('button', { name: 'Mulai mencari', exact: true }).click()
    await expect(page.locator('.solo-play .ws-board')).toBeVisible()
    await visibleGeometry(page, '.solo-play,.solo-play .ws-board,.solo-play .ws-word-panel,.solo-play .ws-board-wrap,.solo-play .ap-paged,.solo-play .ap-page-grid')
    await page.screenshot({ path: `test-results/solo-${width}.png` })
  })
}

for (const [width, height] of [[320, 568], [390, 844], [390, 320], [568, 320], [1366, 650]]) {
  test(`Word Pull active host and controller fit ${width}x${height}`, async ({ page }) => {
    await mockUi(page, 'guest'); await page.setViewportSize({ width, height })
    await page.addInitScript((state) => localStorage.setItem('utiplay:word-pull:mock-state', JSON.stringify({ ...state, phase: 'active' })), INITIAL_MATCH_STATE)
    await page.goto('/?view=controller&team=aurora')
    await expect(page.getByLabel('Jawabanmu', { exact: true })).toBeEnabled()
    await visibleGeometry(page, '.controller-view,.controller-card,.controller-status,.controller-prompt,.answer-form,.answer-row input,.answer-row button')
    await page.screenshot({ path: `test-results/controller-${width}-${height}.png` })
    if (width >= 500 || height > 420) {
      await page.goto('/?view=host')
      await expect(page.locator('canvas')).toBeVisible()
      await visibleGeometry(page, '.host-view,.stage-arena-container,.stage-clue-box,.stage-canvas-wrap,.stage-dock')
      await page.screenshot({ path: `test-results/host-${width}-${height}.png` })
    }
  })
}

for (const [width, height] of [[390, 844], [1024, 600], [1366, 650]]) {
  test(`Pick A Side active phases retain visible controls ${width}x${height}`, async ({ page }) => {
    await mockUi(page, 'guest'); await page.setViewportSize({ width, height })
    await page.goto('/?game=pick-a-side-camera-quiz&view=host')
    await page.getByRole('button', { name: 'Coba mode latihan' }).click()
    await page.getByRole('button', { name: 'Lanjutkan persiapan' }).click()
    await page.getByRole('button', { name: 'Lanjut Tanpa Kamera' }).click()
    await page.getByLabel('A dan B sudah sesuai layar fisik kelas.').check()
    await page.getByLabel('Area gerak aman, cukup terang, dan tidak licin.').check()
    await page.getByRole('button', { name: 'Siap Bermain', exact: true }).click()
    await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()
    for (const action of ['Tampilkan Pilihan (Spasi)', 'Mulai Memilih (Spasi)', 'Kunci Sekarang (Spasi)', 'Buka Jawaban (Spasi)']) {
      await expect(page.getByRole('button', { name: action, exact: true })).toBeInViewport({ ratio: 1 })
      await visibleGeometry(page, '.pick-side-active,.pick-side-play-area,.pick-side-action-buttons')
      await page.getByRole('button', { name: action, exact: true }).click()
    }
    await page.screenshot({ path: `test-results/pick-side-${width}.png` })
  })
}
