import { gameVisibilityFixture } from './fixtures/game-visibility'
import { expect, test, type Page } from '@playwright/test'

const API_BASE_URL = 'http://127.0.0.1:8010'

declare global {
  interface Window {
    __pickASideMotionSide?: 'A' | 'B' | null
    __pickASideMotionFrames?: number
  }
}

async function mockUnauthenticatedApi(page: Page): Promise<void> {
  await page.route(`${API_BASE_URL}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === '/api/v1/utiplay/game-visibility') {
      await route.fulfill({ json: { data: gameVisibilityFixture() } })
      return
    }
    await route.fulfill({
      status: 401,
      contentType: 'application/json',
      headers: {
        'access-control-allow-credentials': 'true',
        'access-control-allow-origin': 'http://127.0.0.1:5174',
      },
      body: JSON.stringify({
        error: {
          code: 'unauthenticated',
          message: 'Masuk ke UtiPlay untuk melanjutkan.',
        },
      }),
    })
  })
}

/**
 * Replaces the fake camera with a synthetic local canvas stream. A low
 * amplitude moving noise gives the detector frame-to-frame samples during
 * calibration; the bright block only appears in the requested zone when the
 * test sets window.__pickASideMotionSide.
 */
async function installSyntheticCamera(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__pickASideMotionSide = null
    window.__pickASideMotionFrames = 0
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas 2D tidak tersedia')

    const paint = () => {
      const frame = (window.__pickASideMotionFrames ?? 0) + 1
      window.__pickASideMotionFrames = frame
      context.fillStyle = '#081321'
      context.fillRect(0, 0, 640, 360)
      for (let index = 0; index < 48; index += 1) {
        const x = (index * 97 + frame * 3) % 640
        const y = (index * 53 + frame * 5) % 360
        const shade = 8 + ((frame + index) % 3)
        context.fillStyle = `rgb(${shade},${shade},${shade})`
        context.fillRect(x, y, 4, 4)
      }
      const side = window.__pickASideMotionSide
      if (side) {
        const offset = frame % 48
        // The stage mirrors the video by default: a block on the source right
        // appears in on-screen zone A, and source left appears in zone B.
        const baseX = side === 'A' ? 464 : 24
        context.fillStyle = '#f8fbff'
        context.fillRect(baseX + offset, 40, 120, 280)
      }
      requestAnimationFrame(paint)
    }

    paint()
    const stream = canvas.captureStream(30)
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => stream,
    })
  })
}

async function openCameraPractice(page: Page): Promise<void> {
  await installSyntheticCamera(page)
  await mockUnauthenticatedApi(page)
  await page.goto('/?game=pick-a-side-camera-quiz&view=host')
  await expect(page.getByRole('heading', { name: 'Siapkan permainan kelas' })).toBeVisible({ timeout: 25_000 })
  await page.getByRole('button', { name: 'Coba mode latihan' }).click()
  await expect(page.getByText('Mode latihan', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjutkan persiapan' }).click()
  await expect(page.getByRole('heading', { name: 'Kamera tetap lokal' })).toBeVisible()
  await page.getByRole('button', { name: 'Aktifkan Kamera' }).click()
  await expect(page.getByText('● Kamera aktif', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Deteksi gerak: nonaktif', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Deteksi otomatis')).not.toBeChecked()
  await expect(page.getByLabel('Kunci otomatis')).not.toBeChecked()
}

async function startWarmupUntilAnswering(page: Page): Promise<void> {
  await page.getByLabel('A dan B sudah sesuai layar fisik kelas.').check()
  await page.getByLabel('Area gerak aman, cukup terang, dan tidak licin.').check()
  await page.getByRole('button', { name: 'Siap Bermain' }).click()
  await expect(page.getByRole('heading', { name: 'Coba satu ronde pemanasan' })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()
  await expect(page.getByText('BACA SOAL', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan Pilihan (Spasi)' }).click()
  await expect(page.getByText('PIKIRKAN JAWABANMU', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai Memilih (Spasi)' }).click()
  await expect(page.getByRole('button', { name: 'Kunci Sekarang (Spasi)' })).toBeVisible({ timeout: 8_000 })
}

test('deteksi gerak menyarankan dan mengunci zona A pada 1280x720', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await openCameraPractice(page)
  await page.getByLabel('Deteksi otomatis').check()
  await expect(page.getByText('Deteksi gerak: aktif', { exact: true })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel('Kunci otomatis')).toBeEnabled()

  await startWarmupUntilAnswering(page)
  await page.evaluate(() => { window.__pickASideMotionSide = 'A' })

  const lockA = page.getByRole('button', { name: /^Kunci A · yakin \d+%$/ })
  await expect(lockA).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Sinyal: zona A', { exact: true })).toBeVisible()
  await expect(page.getByRole('meter', { name: 'Gerak zona A' })).toHaveAttribute('aria-valuetext', /gerak terdeteksi/)
  await page.screenshot({ path: 'docs/pick-a-side/evidence/2026-12-20/motion-1280x720.png' })

  await lockA.click()
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeVisible()
  await expect(page.getByText('KUNCI — BERHENTI', { exact: true })).toBeVisible()
})

test('kunci otomatis opsional mengunci zona B pada 1024x600', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 })
  await openCameraPractice(page)
  await page.getByLabel('Deteksi otomatis').check()
  await expect(page.getByText('Deteksi gerak: aktif', { exact: true })).toBeVisible({ timeout: 10_000 })
  await page.getByLabel('Kunci otomatis').check()

  await startWarmupUntilAnswering(page)
  await page.evaluate(() => { window.__pickASideMotionSide = 'B' })

  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText('Sinyal: zona B', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Kunci otomatis')).toBeChecked()
  await page.screenshot({ path: 'docs/pick-a-side/evidence/2026-12-20/motion-1024x600.png' })
})
