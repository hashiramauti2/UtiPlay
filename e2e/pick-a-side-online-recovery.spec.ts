import { gameVisibilityFixture } from './fixtures/game-visibility'
import { expect, test, type Page } from '@playwright/test'
import type { PickASideMatchSnapshot, PickASideReport, PickASideRoundSnapshot } from '../src/services/pick-a-side-api'

const API_BASE_URL = 'http://127.0.0.1:8010'
const MATCH_ID = 'pick-a-side-recovery-fixture'
const HOST_URL = `/?game=pick-a-side-camera-quiz&view=host&match=${MATCH_ID}`

function makeSnapshot(status: PickASideMatchSnapshot['status'] = 'playing'): PickASideMatchSnapshot {
  const rounds: PickASideRoundSnapshot[] = Array.from({ length: 5 }, (_, index) => ({
    sequence: index + 1,
    status: status === 'finished' ? 'revealed' : status !== 'setup' && index === 0 ? 'locked' : 'queued',
    question_text: `Pertanyaan server ronde ${index + 1}`,
    option_a: `Pilihan A ronde ${index + 1}`,
    option_b: `Pilihan B ronde ${index + 1}`,
    ...(status === 'finished' ? { correct_option: 'A' as const, explanation: `Penjelasan server ronde ${index + 1}` } : {}),
  }))
  return {
    protocol_version: 'pick-a-side.v1', public_id: MATCH_ID, status, mode: 'practice',
    question_limit: 5, round_seconds: 8, observation_enabled: false,
    current_round_sequence: status === 'setup' ? 0 : status === 'finished' ? 5 : 1, sequence: 5,
    server_now: new Date().toISOString(), expires_at: new Date(Date.now() + 3_600_000).toISOString(),
    started_at: status === 'setup' ? null : new Date().toISOString(), finished_at: status === 'finished' ? new Date().toISOString() : null,
    pack: { slug: 'e2e-recovery', name: 'Paket fixture recovery', subject: null, grade_level: null },
    current_round: status === 'setup' ? null : rounds[status === 'finished' ? 4 : 0], rounds,
  }
}

function makeReport(state: PickASideMatchSnapshot): PickASideReport {
  return {
    match: {
      id: state.public_id, status: state.status, pack: state.pack.name, mode: state.mode,
      question_limit: 5, round_seconds: 8, setup_seconds: 2, duration_seconds: 50,
      started_at: state.started_at, finished_at: state.finished_at,
    },
    rounds: { total: 5, revealed: 5, skipped: 0 },
    observations: { total_recorded: 0, total_left: 0, total_right: 0, total_survivors: 0 },
    privacy: {
      personal_names_included: false, student_ids_included: false, media_included: false,
      biometric_data_included: false, submitted_answers_included: false, device_identifiers_included: false,
    },
  }
}

async function mockOnlineApi(page: Page, initial = makeSnapshot()) {
  const fixture = {
    state: initial,
    commands: [] as Array<{ action: string; command_id: string; expected_sequence: number }>,
    snapshotReads: 0,
    failSnapshots: false,
    failReveal: false,
    conflictRevealOnce: false,
    reportStatus: 200,
    staleSnapshot: null as PickASideMatchSnapshot | null,
    staleReads: 0,
  }
  await page.addInitScript(() => {
    sessionStorage.setItem('utiplay.pick-a-side.no-camera', 'true')
  })
  await page.context().addCookies([{ name: 'XSRF-TOKEN', value: 'e2e-only', domain: '127.0.0.1', path: '/' }])
  await page.route(`${API_BASE_URL}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === '/api/v1/utiplay/game-visibility') {
      await route.fulfill({ json: { data: gameVisibilityFixture() } })
      return
    }
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:5174',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,x-requested-with,x-xsrf-token',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    }
    async function reply(body: unknown, status = 200) {
      await route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) })
    }
    if (request.method() === 'OPTIONS' || path === '/sanctum/csrf-cookie') {
      await route.fulfill({ status: 204, headers })
      return
    }
    if (path === '/api/v1/auth/session') {
      await reply({ data: {
        id: 'e2e-teacher', name: 'Guru fixture', email: null, status: 'active', identities: [],
        memberships: [{ organization: { id: 'e2e-org', name: 'Fixture', slug: 'fixture', type: 'school' }, role: 'teacher', status: 'active' }],
      } })
      return
    }
    if (path === '/api/v1/utiplay/pick-a-side/packs') {
      await reply({ packs: [{ id: 'e2e-pack', ...fixture.state.pack, description: null, language: 'en', pilot_ready: true, questions_count: 5 }] })
      return
    }
    if (path.endsWith('/snapshot')) {
      fixture.state.server_now = new Date().toISOString()
      fixture.snapshotReads += 1
      if (fixture.failSnapshots) {
        await route.abort('internetdisconnected')
      } else if (fixture.staleSnapshot && url.searchParams.has('after_sequence')) {
        fixture.staleReads += 1
        await reply(fixture.staleSnapshot)
      } else if (url.searchParams.get('after_sequence') === String(fixture.state.sequence)) {
        await route.fulfill({ status: 204, headers })
      } else {
        await reply(fixture.state)
      }
      return
    }
    if (path.endsWith('/report')) {
      await reply(fixture.reportStatus === 200 ? makeReport(fixture.state) : { error: { message: 'Laporan sementara belum tersedia.' } }, fixture.reportStatus)
      return
    }
    if (request.method() !== 'POST') {
      await reply({ error: { message: 'Unexpected fixture request' } }, 500)
      return
    }
    const action = path.split('/').pop() ?? ''
    const payload = request.postDataJSON() as { command_id: string; expected_sequence: number }
    fixture.commands.push({ action, ...payload })
    if (action === 'reveal' && fixture.failReveal) {
      fixture.failSnapshots = true
      await route.abort('internetdisconnected')
      return
    }
    if (action === 'reveal' && fixture.conflictRevealOnce) {
      fixture.conflictRevealOnce = false
      fixture.state.rounds[0].status = 'skipped'
      fixture.state.current_round_sequence = 2
      fixture.state.rounds[1].status = 'locked'
      fixture.state.current_round = fixture.state.rounds[1]
      fixture.state.sequence += 2
      await reply({ error: { code: 'UTIPLAY_STATE_CONFLICT', message: 'State fixture sudah berubah.' } }, 409)
      return
    }
    if (payload.expected_sequence !== fixture.state.sequence || !payload.command_id) {
      await reply({ error: { message: 'Invalid fixture command contract' } }, 409)
      return
    }
    if (action === 'show-options') {
      fixture.state.current_round!.status = 'thinking'
    } else if (action === 'begin-choosing') {
      fixture.state.current_round!.status = 'countdown'
      fixture.state.current_round!.expires_at = new Date(Date.now() + 3_000).toISOString()
    } else if (action === 'reveal') {
      const round = fixture.state.current_round!
      round.status = 'revealed'
      round.correct_option = 'A'
      round.explanation = `Penjelasan server ronde ${round.sequence}`
    } else if (action === 'resume') {
      fixture.state.status = 'playing'
    } else if (action === 'rematch') {
      fixture.state = makeSnapshot('setup')
      fixture.state.public_id = 'pick-a-side-rematch-fixture'
      fixture.state.current_round_sequence = 0
      fixture.state.current_round = null
      fixture.state.sequence = 0
    } else {
      await reply({ error: { message: `Unexpected fixture action: ${action}` } }, 500)
      return
    }
    fixture.state.sequence += 1
    fixture.state.server_now = new Date().toISOString()
    await reply(fixture.state)
  })
  return fixture
}

test('reload locked memulihkan match resmi tanpa membocorkan penjelasan', async ({ page }) => {
  const fixture = await mockOnlineApi(page)
  await page.goto(HOST_URL)
  await expect(page.getByRole('heading', { name: 'Pertanyaan server ronde 1' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeEnabled()
  await expect(page.getByText('Penjelasan server ronde 1')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeEnabled()
  await expect(page.getByLabel('Mode panggung grafis tanpa kamera')).toBeVisible()
  expect(new URL(page.url()).searchParams.get('match')).toBe(MATCH_ID)
  expect(fixture.commands).toEqual([])
})

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 320, height: 740 }]) {
  test(`soal panjang pulih di tahap baca dan pikir, kamera tetap luas ${viewport.width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport)
    const initial = makeSnapshot()
    const round = initial.current_round!
    round.status = 'reading'
    round.expires_at = null
    round.question_text = 'Look at the activities happening in the schoolyard right now. Which sentence correctly describes what the students are doing using the present continuous tense? Explain your choice by paying attention to the verb and the time expression in each sentence.'
    round.option_a = 'The students play football together in the schoolyard every afternoon after they finish their lessons.'
    round.option_b = 'The students are playing football together in the schoolyard right now while their teacher is watching.'
    const fixture = await mockOnlineApi(page, initial)
    await page.goto(HOST_URL)
    await expect(page.getByText('BACA SOAL', { exact: true })).toBeVisible()
    await expect(page.getByText(round.option_a, { exact: true })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: 'Tampilkan Pilihan (Spasi)' })).toBeEnabled()
    expect(fixture.commands).toEqual([])
    await page.getByRole('button', { name: 'Tampilkan Pilihan (Spasi)' }).click()
    await expect(page.getByText('PIKIRKAN JAWABANMU', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Mulai Memilih (Spasi)' })).toBeEnabled()
    await expect(page.getByText(round.option_a, { exact: true })).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`thinking-${viewport.width}.png`) })

    await page.getByRole('button', { name: 'Mulai Memilih (Spasi)' }).click()
    await expect(page.locator('.pick-side-reading-panel')).toHaveCount(0)
    await expect(page.getByRole('timer')).toHaveText('3')
    await expect(page.getByText(round.option_a, { exact: true })).toHaveCount(1)
    const stage = await page.locator('.pick-side-stage').boundingBox()
    expect(stage!.height).toBeGreaterThan(viewport.height * (viewport.width > 600 ? 0.6 : 0.45))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`camera-${viewport.width}.png`) })
    expect(fixture.commands).toEqual([
      { action: 'show-options', command_id: expect.any(String), expected_sequence: 5 },
      { action: 'begin-choosing', command_id: expect.any(String), expected_sequence: 6 },
    ])
  })
}

test('refresh paused tidak resume otomatis; tombol Lanjut memakai sequence server', async ({ page }) => {
  const fixture = await mockOnlineApi(page, makeSnapshot('paused'))
  await page.goto(HOST_URL)
  await expect(page.getByRole('button', { name: '▶ Lanjut' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('button', { name: '▶ Lanjut' })).toBeEnabled()
  expect(fixture.commands).toEqual([])
  await page.getByRole('button', { name: '▶ Lanjut' }).click()
  await expect(page.getByRole('button', { name: '⏸ Jeda' })).toBeEnabled()
  expect(fixture.commands).toEqual([{ action: 'resume', command_id: expect.any(String), expected_sequence: 5 }])
})

test('409 Reveal memuat snapshot terbaru tanpa maju optimistis atau replay', async ({ page }) => {
  const fixture = await mockOnlineApi(page)
  fixture.conflictRevealOnce = true
  await page.goto(HOST_URL)
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await expect(page.getByText('State berubah di server. Tampilan sudah diselaraskan; periksa fase lalu coba lagi.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pertanyaan server ronde 2' })).toBeVisible()
  await expect(page.getByText('Penjelasan server ronde 2')).toHaveCount(0)
  expect(fixture.commands).toHaveLength(1)
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await expect(page.getByText('Penjelasan server ronde 2')).toBeVisible()
  expect(fixture.commands[1].expected_sequence).toBe(7)
  expect(fixture.commands[1].command_id).not.toBe(fixture.commands[0].command_id)
})

test('network failure mempertahankan locked dan retry memakai command id yang sama', async ({ page }) => {
  const fixture = await mockOnlineApi(page)
  fixture.failReveal = true
  await page.goto(HOST_URL)
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await expect(page.getByText('Koneksi UtiPlay terputus sementara. Kamera tetap lokal; kontrol game dikunci sampai tersambung.')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeDisabled()
  await expect(page.getByText('Penjelasan server ronde 1')).toHaveCount(0)
  fixture.failSnapshots = false
  fixture.failReveal = false
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toBeEnabled()
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await expect(page.getByText('Penjelasan server ronde 1')).toBeVisible()
  expect(fixture.commands.length).toBeGreaterThanOrEqual(2)
  for (const command of fixture.commands) expect(command).toEqual(fixture.commands[0])
})

test('snapshot basi setelah Reveal tidak mengembalikan UI ke locked', async ({ page }) => {
  const fixture = await mockOnlineApi(page)
  const stale = structuredClone(fixture.state)
  await page.goto(HOST_URL)
  await page.getByRole('button', { name: 'Buka Jawaban (Spasi)' }).click()
  await expect(page.getByText('Penjelasan server ronde 1')).toBeVisible()
  fixture.staleSnapshot = stale
  await expect.poll(() => fixture.staleReads).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: 'Ronde Berikutnya (Spasi)' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Buka Jawaban (Spasi)' })).toHaveCount(0)
})

test('refresh finished memuat report resmi; rematch mengganti ID tanpa report lama', async ({ page }) => {
  const fixture = await mockOnlineApi(page, makeSnapshot('finished'))
  await page.goto(HOST_URL)
  await expect(page.getByText('✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).')).toBeVisible()
  await page.reload()
  await expect(page.getByText('✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).')).toBeVisible()
  expect(fixture.commands).toEqual([])
  await page.getByRole('button', { name: 'Main Lagi (Rematch)' }).click()
  await expect(page.getByRole('button', { name: 'Siap Bermain' })).toBeVisible()
  expect(new URL(page.url()).searchParams.get('match')).toBe('pick-a-side-rematch-fixture')
  await expect(page.getByText('✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).')).toHaveCount(0)
  expect(fixture.commands).toEqual([{ action: 'rematch', command_id: expect.any(String), expected_sequence: 5 }])
})

test('report gagal setelah restore tidak menghapus match dari URL', async ({ page }) => {
  const fixture = await mockOnlineApi(page, makeSnapshot('finished'))
  fixture.reportStatus = 503
  await page.goto(HOST_URL)
  await expect(page.getByRole('heading', { name: 'Great choices!' })).toBeVisible()
  await expect(page.getByText('✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).')).toHaveCount(0)
  await expect(page.getByText('Laporan sementara belum tersedia.')).toBeVisible()
  expect(new URL(page.url()).searchParams.get('match')).toBe(MATCH_ID)
  fixture.reportStatus = 200
  await page.reload()
  await expect(page.getByText('✓ Laporan tersimpan resmi di UtiPlay. Privasi aman (kamera tidak direkam).')).toBeVisible()
  expect(new URL(page.url()).searchParams.get('match')).toBe(MATCH_ID)
})
