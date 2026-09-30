import { expect, test, type Page, type Request } from '@playwright/test'

const API_BASE_URL = 'http://127.0.0.1:8010'

type CameraProbe = {
  constraints: MediaStreamConstraints | null
  stream: MediaStream | null
}

declare global {
  interface Window {
    __utiplayCameraProbe?: CameraProbe
  }
}

async function mockUnauthenticatedApi(page: Page): Promise<void> {
  await page.route(`${API_BASE_URL}/**`, async (route) => {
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

async function openLocalPractice(page: Page): Promise<void> {
  await mockUnauthenticatedApi(page)
  await page.goto('/?game=pick-a-side-camera-quiz&view=host')
  await expect(page.getByRole('heading', { name: 'Siapkan permainan kelas' })).toBeVisible()
  await page.getByRole('button', { name: 'Coba mode latihan' }).click()
  await expect(page.getByText('Mode latihan', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Lanjutkan persiapan' }).click()
  await expect(page.getByRole('heading', { name: 'Kamera tetap lokal' })).toBeVisible()
}

async function completeCalibration(page: Page): Promise<void> {
  await page.getByLabel('A dan B sudah sesuai layar fisik kelas.').check()
  await page.getByLabel('Area gerak aman, cukup terang, dan tidak licin.').check()
  await page.getByRole('button', { name: 'Siap Bermain' }).click()
  await expect(page.getByRole('heading', { name: 'Coba satu ronde pemanasan' })).toBeVisible()
}

function isMediaUpload(request: Request): boolean {
  if (request.method() === 'GET' || request.method() === 'HEAD' || request.method() === 'OPTIONS') return false

  const contentType = request.headers()['content-type'] ?? ''
  const body = request.postData() ?? ''

  return /(?:image|audio|video)\//i.test(contentType)
    || /(?:data|blob):(image|audio|video)\//i.test(body)
}

test('launcher tetap membuka Pick A Side dan Duel Rasi', async ({ page }) => {
  await mockUnauthenticatedApi(page)
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Pick A Side' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Duel Rasi' })).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
})

test('No-Camera Mode mencapai ronde pemanasan tanpa meminta media', async ({ page }) => {
  let mediaRequestCount = 0
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints: MediaStreamConstraints) => {
        window.__utiplayCameraProbe = { constraints, stream: null }
        return original(constraints)
      },
    })
  })

  page.on('request', (request) => {
    if (request.resourceType() === 'media') mediaRequestCount += 1
  })

  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Lanjut Tanpa Kamera' }).click()
  await expect(page.getByText('Tanpa kamera', { exact: true })).toBeVisible()
  await completeCalibration(page)
  await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()
  await expect(page.getByText('Pemanasan', { exact: true })).toBeVisible()

  expect(mediaRequestCount).toBe(0)
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraProbe ?? null)).toBeNull()
})

test('fake camera meminta video tanpa audio dan track berhenti saat sesi diakhiri', async ({ context, page }) => {
  await context.grantPermissions(['camera'], { origin: 'http://127.0.0.1:5174' })
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    window.__utiplayCameraProbe = { constraints: null, stream: null }
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async (constraints: MediaStreamConstraints) => {
        const stream = await original(constraints)
        window.__utiplayCameraProbe = { constraints, stream }
        return stream
      },
    })
  })

  const unsafeUploads: string[] = []
  page.on('request', (request) => {
    if (isMediaUpload(request)) unsafeUploads.push(request.url())
  })

  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera' }).click()
  await expect(page.getByText('● Kamera aktif', { exact: true })).toBeVisible()

  await expect.poll(() => page.evaluate(() => ({
    audio: window.__utiplayCameraProbe?.constraints?.audio,
    video: Boolean(window.__utiplayCameraProbe?.constraints?.video),
    trackState: window.__utiplayCameraProbe?.stream?.getVideoTracks()[0]?.readyState,
  }))).toEqual({ audio: false, video: true, trackState: 'live' })

  await completeCalibration(page)
  await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()
  await page.getByRole('button', { name: 'Akhiri' }).click()
  await expect(page.getByRole('heading', { name: 'Great choices!' })).toBeVisible()

  await expect.poll(() => page.evaluate(() => (
    window.__utiplayCameraProbe?.stream?.getVideoTracks()[0]?.readyState
  ))).toBe('ended')
  expect(unsafeUploads).toEqual([])
})

test('permission denial menampilkan fallback tanpa dead-end', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => {
        throw new DOMException('Permission denied for test', 'NotAllowedError')
      },
    })
  })

  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera' }).click()

  await expect(page.getByRole('alert')).toContainText('Izin kamera belum diberikan.')
  await expect(page.getByRole('button', { name: 'Lanjut Tanpa Kamera' })).toBeEnabled()
})
