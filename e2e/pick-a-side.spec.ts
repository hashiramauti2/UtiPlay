import { gameVisibilityFixture } from './fixtures/game-visibility'
import { expect, test, type Page, type Request } from '@playwright/test'

const API_BASE_URL = 'http://127.0.0.1:8010'

type CameraProbe = {
  constraints: MediaStreamConstraints | null
  stream: MediaStream | null
}

declare global {
  interface Window {
    __utiplayCameraProbe?: CameraProbe
    __utiplayCameraRequests?: { stream: MediaStream; resolve: () => void; reject: () => void }[]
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

async function deferCameraRequests(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__utiplayCameraRequests = []
    Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', {
      configurable: true,
      value: async () => ['one', 'two'].map((id) => ({ kind: 'videoinput', deviceId: id, groupId: id, label: `Kamera ${id}` })),
    })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: () => {
        const canvas = document.createElement('canvas')
        const stream = canvas.captureStream()
        return new Promise<MediaStream>((resolve, reject) => {
          window.__utiplayCameraRequests!.push({ stream, resolve: () => resolve(stream), reject: () => reject(new DOMException('Late denial', 'NotAllowedError')) })
        })
      },
    })
  })
}

test('No-Camera cancels a pending camera request and stops its late stream', async ({ page }) => {
  await deferCameraRequests(page)
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera', exact: true }).click()
  await page.getByRole('button', { name: 'Lanjut Tanpa Kamera', exact: true }).click()
  await page.evaluate(() => window.__utiplayCameraRequests![0].resolve())
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraRequests![0].stream.getVideoTracks()[0].readyState)).toBe('ended')
  await completeCalibration(page)
  await expect(page.getByText('● Kamera aktif', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: 'test-results/pick-a-side-cancelled-camera.png' })
})

test('pagehide cancels a pending camera request before its stream arrives', async ({ page }) => {
  await deferCameraRequests(page)
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera', exact: true }).click()
  await page.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'))
    window.__utiplayCameraRequests![0].resolve()
  })
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraRequests![0].stream.getVideoTracks()[0].readyState)).toBe('ended')
  await expect(page.getByRole('heading', { name: 'Kamera tetap lokal', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aktifkan Kamera', exact: true })).toBeEnabled()
})

test('toolbar fallback cancels an in-flight camera switch', async ({ page }) => {
  await deferCameraRequests(page)
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera', exact: true }).click()
  await page.evaluate(() => window.__utiplayCameraRequests![0].resolve())
  await page.getByLabel('Pilih Perangkat Kamera', { exact: true }).selectOption('two')
  await page.getByRole('button', { name: 'Tanpa Kamera', exact: true }).click()
  await page.evaluate(() => window.__utiplayCameraRequests![1].resolve())
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraRequests!.map((request) => request.stream.getVideoTracks()[0].readyState))).toEqual(['ended', 'ended'])
  await completeCalibration(page)
  await expect(page.getByText('● Kamera aktif', { exact: true })).toHaveCount(0)
})

for (const staleFails of [false, true]) test(`latest camera switch survives an older ${staleFails ? 'failure' : 'stream'}`, async ({ page }) => {
  await deferCameraRequests(page)
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Aktifkan Kamera', exact: true }).click()
  await page.evaluate(() => window.__utiplayCameraRequests![0].resolve())
  const selector = page.getByLabel('Pilih Perangkat Kamera', { exact: true })
  await selector.selectOption('two')
  await selector.selectOption('one')
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraRequests!.length)).toBe(3)
  await page.evaluate(() => window.__utiplayCameraRequests![2].resolve())
  await expect(page.getByText('● Kamera aktif', { exact: true })).toBeVisible()
  await page.evaluate((fails) => {
    const previous = window.__utiplayCameraRequests![1]
    if (fails) { previous.stream.getTracks().forEach((track) => track.stop()); previous.reject() }
    else previous.resolve()
  }, staleFails)
  await expect.poll(() => page.evaluate(() => window.__utiplayCameraRequests!.map((request) => request.stream.getVideoTracks()[0].readyState))).toEqual(['ended', 'ended', 'live'])
  await expect(selector).toHaveValue('one')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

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

  const modes = page.getByRole('region', { name: 'Pilih petualanganmu', exact: true })
  await expect(modes.getByRole('heading', { name: 'Classroom Action', exact: true })).toBeVisible()
  const classroomAction = modes.locator('[data-mode="classroom-action"]')
  await expect(classroomAction.getByText('Duel Rasi · Pick A Side · Mystery Board', { exact: true })).toBeVisible()
  await expect(classroomAction.getByRole('link', { name: 'Jelajahi Classroom Action', exact: true })).toHaveAttribute('href', '?game=classroom-action')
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

test('baca dan pikir menunggu guru; kamera besar dan jawaban tunggal saat memilih', async ({ page }, testInfo) => {
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Lanjut Tanpa Kamera' }).click()
  await completeCalibration(page)
  await page.clock.install()
  await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()

  await expect(page.getByText('BACA SOAL', { exact: true })).toBeVisible()
  await expect(page.getByText('A — sisi kiri layar', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('timer')).toHaveCount(0)
  await page.clock.runFor(15_000)
  await expect(page.getByRole('button', { name: 'Tampilkan Pilihan (Spasi)' })).toBeEnabled()
  await page.screenshot({ path: testInfo.outputPath('reading.png') })

  await page.keyboard.press('Space')
  await expect(page.getByText('PIKIRKAN JAWABANMU', { exact: true })).toBeVisible()
  await expect(page.getByText('A — sisi kiri layar', { exact: true })).toHaveCount(1)
  await page.clock.runFor(15_000)
  await expect(page.getByRole('timer')).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('thinking.png') })

  await page.keyboard.press('Space')
  await expect(page.getByRole('timer')).toHaveText('3')
  await expect(page.locator('.pick-side-reading-panel')).toHaveCount(0)
  await page.clock.runFor(3_100)
  await expect(page.getByRole('button', { name: 'Kunci Sekarang (Spasi)' })).toBeVisible()
  await expect(page.getByText('A — sisi kiri layar', { exact: true })).toHaveCount(1)
  await expect(page.getByText('B — sisi kanan layar', { exact: true })).toHaveCount(1)
  const stage = await page.locator('.pick-side-stage').boundingBox()
  expect(stage!.height).toBeGreaterThan(page.viewportSize()!.height * 0.6)
  await page.screenshot({ path: testInfo.outputPath('choosing.png') })

  await page.getByRole('button', { name: 'Kunci Sekarang (Spasi)' }).click()
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await page.getByRole('button', { name: 'Selesai Pemanasan (Spasi)' }).click()
  await page.getByRole('button', { name: 'Mulai Game (Spasi)' }).click()
  await expect(page.getByRole('heading', { name: 'Choose the correct sentence.' })).toBeVisible()
  await page.getByRole('button', { name: 'Tampilkan Pilihan (Spasi)' }).click()
  await page.getByRole('button', { name: 'Mulai Memilih (Spasi)' }).click()
  await page.clock.runFor(3_100)
  await page.getByRole('button', { name: 'Kunci Sekarang (Spasi)' }).click()
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await page.getByRole('button', { name: 'Ronde Berikutnya (Spasi)' }).click()
  await page.clock.runFor(2_100)
  await expect(page.getByText('BACA SOAL', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Past form of “go” is …' })).toBeVisible()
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

test('browser Back from local practice returns to setup', async ({ page }) => {
  await openLocalPractice(page)
  await page.getByRole('button', { name: 'Lanjut Tanpa Kamera', exact: true }).click()
  await completeCalibration(page)
  await page.getByRole('button', { name: 'Mulai Pemanasan (Spasi)' }).click()
  await expect(page.getByText('Pemanasan', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Siapkan permainan kelas' })).toBeVisible()
  await expect(page.getByText('Mode latihan', { exact: true })).toBeVisible()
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
