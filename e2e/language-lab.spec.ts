import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import type { LabAttempt, LabCatalog, LabKind, LabPack, LabRun, LabSource } from '../src/services/language-lab-api'

const API = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
const base = API + '/api/v1/utiplay/language-lab'
const catalog: LabCatalog = { id: 'commands-prohibitions', title: 'Commands & Prohibitions', description: '5 level, 30 latihan.', levels: Array.from({ length: 5 }, (_, i) => ({ number: i + 1, title: (i + 1) + ' · ' + ['Classroom words', 'Simple commands', 'Rules and prohibitions', 'Listen and repeat', 'Short conversations'][i], count: 6, unlocked: i === 0, mastered: false, best_score: null, resume: null })) }
const starterCatalog: LabCatalog[] = [
  { ...catalog, id: 'greetings-introductions', title: 'Greetings & Introductions', description: 'Berani menyapa dan memperkenalkan diri.', difficulty: 'dasar', starter: true },
  { ...catalog, starter: true, difficulty: 'dasar' },
  { ...catalog, id: 'daily-activities', title: 'Daily Activities', description: 'Ceritakan rutinitasmu sehari-hari.', difficulty: 'dasar', starter: true },
  { ...catalog, id: 'asking-directions', title: 'Asking & Giving Directions', description: 'Tanyakan lokasi dan tunjukkan arah.', difficulty: 'menengah', starter: true },
]
function sample(kind: LabKind = 'speak-read'): LabRun {
  return { id: 'lab-run', pack_id: catalog.id, title: catalog.title, level: 1, level_title: '1 · Classroom words', phase: 'playing', count: 1, answered: 0, score: 0, mastered: false, skills: {}, created_at: '2026-10-27T00:00:00Z', finished_at: null, sequence: 0, index: 0, expires_at: '2026-11-03T00:00:00Z', task: { kind, prompt: kind === 'speak-response' ? 'Guru: “Please close the door.” Jawab dengan “All right, Miss” atau “Okay, Miss”.' : kind === 'listen-order' ? 'Dengarkan, lalu susun kata sesuai instruksi.' : 'Ucapkan kalimat ini dalam bahasa Inggris.', speech_text: 'Open your book', text: kind === 'speak-read' ? 'Open your book' : null, choices: ['Open', 'Close', 'Clean'], words: ['book', 'Open', 'your'] }, attempts: [], review: null }
}
async function speechMock(page: Page, mode: 'available' | 'unsupported' | 'denied' = 'available') {
  await page.addInitScript(({ mode }) => {
    let recognizer: { onresult: ((e: unknown) => void) | null; onerror: ((e: unknown) => void) | null; onend: (() => void) | null } | null = null
    class FakeRecognition {
      lang = ''; continuous = false; interimResults = true
      onresult: ((e: unknown) => void) | null = null; onerror: ((e: unknown) => void) | null = null; onend: (() => void) | null = null
      start() { recognizer = { onresult: event => this.onresult?.(event), onerror: event => this.onerror?.(event), onend: () => this.onend?.() }; if (mode === 'denied') setTimeout(() => { this.onerror?.({ error: 'not-allowed' }); this.onend?.() }, 10) }
      stop() { this.onend?.() }
      abort() { this.onend?.() }
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: mode === 'unsupported' ? undefined : FakeRecognition })
    Object.defineProperty(window, 'webkitSpeechRecognition', { configurable: true, value: undefined })
    Object.defineProperty(window, '__labRecognize', { value: (text: string) => { recognizer?.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text } }] }); recognizer?.onend?.() } })
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, getVoices: () => [], speak(utterance: { onend?: () => void }) { setTimeout(() => utterance.onend?.(), 10) } } })
  }, { mode })
}
async function fixture(page: Page, options: { kind?: LabKind; guest?: boolean; speech?: 'available' | 'unsupported' | 'denied'; failAnswer?: boolean; finished?: boolean; audioClip?: boolean; audioUrl?: string; packs?: LabCatalog[]; continuing?: LabRun | null; readingText?: string } = {}) {
  await mockUi(page, options.guest ? 'guest' : 'teacher')
  await speechMock(page, options.speech)
  let run = sample(options.kind)
  if (options.readingText) { run.task!.prompt = options.readingText; run.task!.text = options.readingText }
  if (options.audioClip) run.task!.audio_url = '/assets/language-lab/english-4.mp3'
  if (options.audioUrl) run.task!.audio_url = options.audioUrl
  const commands: { command_id: string; action: string; source: LabSource; answer: string; sequence: number }[] = []
  let failed = false
  const apply = (body: typeof commands[number]) => {
    if (body.sequence < run.sequence) return
    if (body.action === 'answer') {
      const correct = body.answer === 'Open your book' || body.answer === 'Open' || body.answer === 'Okay Miss'
      const speaking = run.task!.kind.startsWith('speak-')
      const skill = speaking ? body.source === 'microphone' ? 'speaking' : 'typing' : body.source === 'reading' ? 'reading' : 'listening'
      const attempt: LabAttempt = { index: 0, kind: run.task!.kind, source: body.source, skill, answer: body.answer, at: '2026-10-27T00:00:01Z', correct, score: correct ? 100 : 20, target: 'Open your book', explanation: 'Command dimulai dengan kata kerja dasar.' }
      run = { ...run, sequence: run.sequence + 1, answered: 1, attempts: [...run.attempts, attempt], skills: { ...run.skills, [skill]: (run.skills[skill] ?? 0) + 1 } }
    } else run = { ...run, phase: 'finished', sequence: run.sequence + 1, score: 100, mastered: true, finished_at: '2026-10-27T00:05:00Z', task: null, review: [{ kind: run.task!.kind, prompt: run.task!.prompt, target: 'Open your book', explanation: 'Command dimulai dengan kata kerja dasar.', attempts: run.attempts }] }
  }
  if (options.finished) {
    apply({ command_id: 'setup', action: 'answer', source: 'microphone', answer: 'Open your book', sequence: 0 })
    apply({ command_id: 'setup2', action: 'next', source: 'microphone', answer: '', sequence: 1 })
  }
  await page.route(base + '/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/catalog')) {
      const packId = new URL(route.request().url()).searchParams.get('pack')
      const packs = options.packs ?? [catalog]
      return route.fulfill({ json: { data: packId ? packs.filter(pack => pack.id === packId) : packs, meta: { page: 1, last_page: 1 }, continue: options.continuing ?? null } })
    }
    if (path.endsWith('/commands')) {
      const body = route.request().postDataJSON(); commands.push(body); apply(body)
      if (options.failAnswer && !failed && body.action === 'answer') { failed = true; return route.abort('failed') }
      return route.fulfill({ json: { data: run } })
    }
    if (path.endsWith('/runs') && route.request().method() === 'POST') return route.fulfill({ json: { data: run } })
    if (path.endsWith('/runs')) {
      if (options.guest) return route.fulfill({ status: 401, json: { error: { message: 'Masuk terlebih dahulu.' } } })
      return route.fulfill({ json: { data: [run], meta: { page: 1, last_page: 1 } } })
    }
    if (path.endsWith('/runs/lab-run')) return route.fulfill({ json: { data: run } })
    return route.fallback()
  })
  return { commands }
}

test('long speaking instructions and reading text wrap on the phone', async ({ page }) => {
  const text = 'Read the full sentence and say it clearly. '.repeat(10).trim()
  await page.setViewportSize({ width: 320, height: 568 })
  await fixture(page, { readingText: text })
  await page.goto('/?game=language-lab&run=lab-run')
  for (const selector of ['.ll-task-intro h1', '.ll-target']) {
    await expect(page.locator(selector)).toHaveText(text)
    await expect(page.locator(selector)).toHaveCSS('font-size', '12px')
  }
  await expect(page.getByRole('button', { name: /Buka instruksi lengkap|Buka teks bacaan/ })).toHaveCount(0)
})

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 320, height: 568 }]) {
  test('speaking fits one viewport and saves a microphone transcript ' + viewport.width, async ({ page }) => {
    await page.setViewportSize(viewport); const state = await fixture(page)
    await page.goto('/?game=language-lab&run=lab-run')
    await expect(page.getByRole('heading', { name: 'Ucapkan kalimat ini dalam bahasa Inggris.' })).toBeVisible()
    await page.getByRole('button', { name: 'Mulai bicara' }).click()
    await page.evaluate(() => (window as unknown as { __labRecognize: (text: string) => void }).__labRecognize('Open your book'))
    await expect(page.locator('.ll-transcript')).toHaveText('Open your book')
    await page.getByRole('button', { name: 'Kirim jawaban' }).click()
    await expect(page.getByText('Tepat! · 100/100')).toBeVisible()
    expect(state.commands[0].source).toBe('microphone')
    const bounds = await page.locator('.ll-play-shell').evaluate(el => ({ scroll: el.scrollHeight, height: el.clientHeight, width: el.scrollWidth, clientWidth: el.clientWidth }))
    expect(bounds.scroll).toBeLessThanOrEqual(bounds.height + 1); expect(bounds.width).toBeLessThanOrEqual(bounds.clientWidth + 1)
    await page.screenshot({ path: 'test-results/language-lab/speaking-' + viewport.width + '.png' })
    await page.getByRole('button', { name: 'Lihat pembahasan' }).click()
    await expect(page.getByRole('dialog')).toContainText('Command dimulai')
    await page.getByRole('button', { name: 'Tutup detail' }).click()
    await page.getByRole('button', { name: 'Lihat hasil level' }).click()
    await expect(page.getByRole('heading', { name: 'Pembahasan & percobaan' })).toBeVisible()
    await page.reload()
    await page.getByText('1. Baca & ucapkan').click()
    await expect(page.locator('.ll-attempt')).toContainText('Speaking')
    await expect(page.locator('.ll-attempt')).toContainText('Open your book')
  })
}

test('catalog locks later levels and guest sees a sign-in action', async ({ page }) => {
  await fixture(page, { guest: true }); await page.goto('/?game=language-lab')
  await expect(page.getByRole('link', { name: 'Masuk untuk berlatih' })).toBeVisible()
  await page.getByRole('button', { name: 'Mulai Commands & Prohibitions', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Terkunci' })).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'Mulai level' })).toBeDisabled()
  await page.getByRole('button', { name: 'Riwayat latihan' }).click()
  await expect(page.getByText('Masuk untuk melihat riwayat akunmu.')).toBeVisible()
})

test('unsupported speech falls back to typing with a distinct source', async ({ page }) => {
  const state = await fixture(page, { speech: 'unsupported' }); await page.goto('/?game=language-lab&run=lab-run')
  await expect(page.getByRole('button', { name: 'Mulai bicara' })).toBeDisabled()
  await page.getByRole('button', { name: 'Gunakan latihan ketik' }).click()
  await page.getByRole('textbox').fill('Open your book')
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()
  await expect(page.getByText('Tepat! · 100/100')).toBeVisible()
  expect(state.commands[0].source).toBe('typing')
  await page.getByRole('button', { name: 'Lihat hasil level' }).click()
  await page.getByText('1. Baca & ucapkan').click()
  await expect(page.locator('.ll-attempt')).toContainText('Latihan ketik')
})

test('permission denial does not spend an attempt', async ({ page }) => {
  const state = await fixture(page, { speech: 'denied' }); await page.goto('/?game=language-lab&run=lab-run')
  await page.getByRole('button', { name: 'Mulai bicara' }).click()
  await expect(page.getByRole('alert')).toContainText('Izin mikrofon belum diberikan')
  await expect(page.getByRole('button', { name: 'Kirim jawaban' })).toBeDisabled()
  expect(state.commands).toHaveLength(0)
})

test('lost response retries the same command without a duplicate attempt', async ({ page }) => {
  const state = await fixture(page, { failAnswer: true, speech: 'unsupported' })
  await page.goto('/?game=language-lab&run=lab-run')
  await page.getByRole('button', { name: 'Gunakan latihan ketik' }).click()
  await page.getByRole('textbox').fill('Open your book')
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()
  await page.getByRole('button', { name: 'Kirim ulang jawaban' }).click()
  await expect(page.getByText('Percobaan 1/3')).toBeVisible()
  expect(state.commands[0].command_id).toBe(state.commands[1].command_id)
})

test('listening word order uses a rearrangeable bank and records text assistance', async ({ page }) => {
  const state = await fixture(page, { kind: 'listen-order' }); await page.goto('/?game=language-lab&run=lab-run')
  await page.getByRole('button', { name: 'Teks bantuan' }).click()
  for (const word of ['Open', 'your', 'book']) await page.locator('.ll-word-bank').getByRole('button', { name: word, exact: true }).click()
  await page.getByRole('button', { name: 'Kirim jawaban' }).click()
  await expect(page.getByText('Tepat! · 100/100')).toBeVisible()
  expect(state.commands[0].answer).toBe('Open your book'); expect(state.commands[0].source).toBe('reading')
})

test('saved results are reachable from history and remain available after refresh', async ({ page }) => {
  await fixture(page, { finished: true }); await page.goto('/?game=language-lab&history=1')
  await page.getByRole('button', { name: 'Lihat pembahasan' }).click()
  await expect(page).toHaveURL(/run=lab-run/)
  await page.reload(); await page.getByText('1. Baca & ucapkan').click()
  await expect(page.locator('.ll-attempt')).toContainText('Open your book')
})

test('teacher edits and publishes a copied lesson in Studio', async ({ page }) => {
  await fixture(page)
  const pack: LabPack = { id: 'commands-prohibitions', title: 'Commands & Prohibitions', description: '', visibility: 'public', revision: 1, levels: [{ title: 'Level 1', tasks: [{ kind: 'speak-read', prompt: 'Ucapkan kalimat ini.', target: 'Open your book', explanation: 'Buka bukumu.', choices: [], alternatives: [] }] }] }
  const saved: unknown[] = []
  await page.route(url => url.href === base + '/packs' || url.href.startsWith(base + '/packs?'), async route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON(); saved.push(body)
      return route.fulfill({ status: 201, json: { data: { ...body, id: 'teacher-pack', revision: 1 } } })
    }
    return route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1 } } })
  })
  await page.route(base + '/packs/commands-prohibitions', route => route.fulfill({ json: { data: pack } }))
  await page.goto('/?view=studio&game=language-lab')
  await page.getByRole('button', { name: 'Salin paket contoh' }).click()
  await page.getByRole('textbox', { name: 'Judul paket' }).fill('Commands kelas 8')
  await page.getByRole('button', { name: 'Simpan & terbitkan' }).click()
  await expect(page.getByRole('status')).toContainText('Materi terbit')
  expect(saved).toHaveLength(1)
  await expect(page.getByRole('link', { name: 'Tautan latihan siswa' })).toHaveAttribute('href', '/?game=language-lab&pack=teacher-pack')
  await page.screenshot({ path: 'test-results/language-lab/studio.png' })
})


for (const kind of ['listen-choice', 'listen-type', 'speak-shadow', 'speak-response'] as const) {
  test('supports ' + kind + ' on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    const state = await fixture(page, { kind })
    await page.goto('/?game=language-lab&run=lab-run')
    if (kind === 'listen-choice') await page.getByRole('button', { name: 'Open', exact: true }).click()
    else if (kind === 'listen-type') await page.getByRole('textbox').fill('Open your book')
    else {
      if (kind === 'speak-shadow') await expect(page.getByText('Open your book', { exact: true })).toHaveCount(0)
      await page.getByRole('button', { name: 'Mulai bicara' }).click()
      await page.evaluate(text => (window as unknown as { __labRecognize: (text: string) => void }).__labRecognize(text), kind === 'speak-response' ? 'Okay Miss' : 'Open your book')
    }
    await page.getByRole('button', { name: 'Kirim jawaban' }).click()
    await expect(page.getByText('Tepat! · 100/100')).toBeVisible()
    expect(state.commands[0].source).toBe(kind === 'listen-choice' ? 'choice' : kind === 'listen-type' ? 'typing' : 'microphone')
    await expect(page.getByRole('button', { name: 'Lihat hasil level' })).toBeInViewport()
    await page.getByRole('button', { name: 'Lihat hasil level' }).click()
    await expect(page.getByRole('heading', { name: 'Pembahasan & percobaan' })).toBeVisible()
  })
}
for (const width of [320, 390, 768, 1440]) {
  test('catalog remains readable at ' + width, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 900 })
    await fixture(page)
    const cover = page.waitForResponse(response => response.url().endsWith('/assets/language-lab/lobby-hero-v1.webp'))
    await page.goto('/#games')
    expect((await cover).ok()).toBeTruthy()
    await expect(page.getByRole('heading', { name: 'SpeakQuest', exact: true })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await page.locator('[data-mode="language-lab"]').scrollIntoViewIfNeeded()
    await expect(page.getByRole('link', { name: 'Jelajahi SpeakQuest', exact: true })).toBeInViewport()
    await page.screenshot({ path: 'test-results/language-lab/landing-' + width + '.png' })
    await page.getByRole('link', { name: 'Jelajahi SpeakQuest', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'SpeakQuest' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mulai Commands & Prohibitions', exact: true })).toBeVisible()
    const overflow = await page.locator('.ll-shell').evaluate(el => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'test-results/language-lab/catalog-' + width + '.png', fullPage: true })
    await page.getByRole('button', { name: 'Mulai Commands & Prohibitions', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Terkunci' })).toHaveCount(4)
    await expect(page.getByRole('heading', { name: 'Commands & Prohibitions', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Classroom words', exact: true })).toBeVisible()
    expect(await page.getByRole('heading', { name: 'Classroom words', exact: true }).evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(150)
    expect(await page.locator('.ll-shell').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'test-results/language-lab/journey-' + width + '.png', fullPage: true })
  })
}


test('prepared audio plays in the browser and returns to its idle state', async ({ page }) => {
  await fixture(page, { audioClip: true })
  await page.goto('/?game=language-lab&run=lab-run')
  const audio = page.waitForResponse(response => response.url().endsWith('/assets/language-lab/english-4.mp3'))
  await page.getByRole('button', { name: 'Dengarkan contoh' }).click()
  expect((await audio).ok()).toBeTruthy()
  await expect(page.getByRole('button', { name: 'Hentikan contoh' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dengarkan contoh' })).toBeVisible({ timeout: 10_000 })
})

for (const width of [320, 390, 768, 1440]) {
  test('topic lobby and journey navigation fit at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await fixture(page, { packs: starterCatalog })
    await page.goto('/?game=language-lab')
    await expect(page.locator('.ll-material')).toHaveCount(4)
    await expect(page.getByRole('region', { name: 'Rekomendasi latihan' })).toContainText('Greetings & Introductions')
    await expect(page.getByRole('button', { name: 'Terkunci' })).toHaveCount(0)
    expect(await page.locator('.ll-shell').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'test-results/language-lab/topics-' + width + '.png', fullPage: true })
    await page.getByRole('button', { name: 'Mulai Asking & Giving Directions', exact: true }).click()
    await expect(page).toHaveURL(/pack=asking-directions/)
    await expect(page.getByRole('heading', { name: 'Asking & Giving Directions', exact: true })).toBeVisible()
    await expect(page.locator('.ll-journey-levels li')).toHaveCount(5)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Asking & Giving Directions', exact: true })).toBeVisible()
    await page.goBack()
    await expect(page.locator('.ll-material')).toHaveCount(4)
  })
}

test('continue opens the saved run and completed material offers practice again', async ({ page }) => {
  await fixture(page, { packs: starterCatalog, continuing: sample() })
  await page.goto('/?game=language-lab')
  await page.getByRole('button', { name: 'Lanjutkan latihan', exact: true }).click()
  await expect(page).toHaveURL(/run=lab-run/)
  await expect(page.getByRole('heading', { name: 'Ucapkan kalimat ini dalam bahasa Inggris.' })).toBeVisible()
})

test('completed topic can be practiced again and the next topic is recommended', async ({ page }) => {
  const completed = { ...starterCatalog[0], levels: catalog.levels.map(level => ({ ...level, mastered: true, unlocked: true, best_score: 100 })) }
  await fixture(page, { packs: [completed, ...starterCatalog.slice(1)] })
  await page.goto('/?game=language-lab')
  await expect(page.getByRole('region', { name: 'Rekomendasi latihan' })).toContainText('Commands & Prohibitions')
  await page.getByRole('button', { name: 'Latih lagi Greetings & Introductions', exact: true }).click()
  await expect(page.getByText('Semua level tuntas! Kamu bisa melatihnya lagi atau menjelajahi materi berikutnya.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ulangi level' })).toHaveCount(5)
})

test('teacher copies another starter and saves its difficulty in Studio', async ({ page }) => {
  await fixture(page, { packs: starterCatalog })
  const template: LabPack = { id: 'daily-activities', title: 'Daily Activities', description: 'Rutinitas harian.', difficulty: 'dasar', starter: true, can_edit: false, edit_id: null, visibility: 'public', revision: 1, levels: [{ title: 'Daily routines', tasks: [{ kind: 'speak-read', prompt: 'Ucapkan kalimat ini.', target: 'I wake up at five', explanation: 'Saya bangun pukul lima.', choices: [], alternatives: [] }] }] }
  let saved: LabPack | null = null
  await page.route(base + '/packs/daily-activities', route => route.fulfill({ json: { data: template } }))
  await page.route(url => url.href === base + '/packs' || url.href.startsWith(base + '/packs?'), route => {
    if (route.request().method() === 'POST') {
      saved = route.request().postDataJSON()
      return route.fulfill({ status: 201, json: { data: { ...saved, id: 'my-daily-activities', starter: false, revision: 1 } } })
    }
    return route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1 } } })
  })
  await page.goto('/?view=studio&game=language-lab')
  await page.getByRole('button', { name: 'Salin Daily Activities', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Judul paket' })).toHaveValue('Daily Activities · kelas saya')
  await page.getByRole('combobox', { name: 'Tingkat kesulitan' }).selectOption('menengah')
  await page.getByRole('button', { name: 'Simpan & terbitkan' }).click()
  await expect(page.getByRole('status')).toContainText('Materi terbit')
  expect(saved).toMatchObject({ id: '', starter: false, difficulty: 'menengah', visibility: 'public' })
  await expect(page.getByRole('link', { name: 'Tautan latihan siswa' })).toHaveAttribute('href', '/?game=language-lab&pack=my-daily-activities')
})

test('new starter audio decodes and plays from a prepared clip', async ({ page }) => {
  const { createHash } = await import('node:crypto')
  const audioUrl = '/assets/language-lab/starter-' + createHash('sha256').update('Hello').digest('hex').slice(0, 16) + '.mp3'
  await fixture(page, { audioUrl })
  await page.goto('/?game=language-lab&run=lab-run')
  const audio = page.waitForResponse(response => response.url().endsWith(audioUrl))
  await page.getByRole('button', { name: 'Dengarkan contoh' }).click()
  expect((await audio).ok()).toBeTruthy()
  await expect(page.getByRole('button', { name: 'Hentikan contoh' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dengarkan contoh' })).toBeVisible({ timeout: 10_000 })
})

for (const width of [390, 1366]) test(`owner opens and saves the existing starter directly from My Materials at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 })
  await fixture(page, { packs: starterCatalog })
  const pack: LabPack = { id: 'greetings-introductions', edit_id: 'owned-starter-id', starter: true, can_edit: true, title: 'Greetings & Introductions', description: 'Perkenalan awal.', difficulty: 'dasar', visibility: 'public', revision: 1, levels: [{ title: 'Hello and goodbye', tasks: [{ kind: 'speak-read', prompt: 'Ucapkan kata ini.', target: 'Hello', explanation: 'Hello berarti halo.', choices: [], alternatives: [] }] }] }
  const writes: { method: string; path: string; body: LabPack }[] = []
  await page.route(url => url.href === base + '/packs' || url.href.startsWith(base + '/packs?'), async route => {
    if (route.request().method() !== 'GET') writes.push({ method: route.request().method(), path: '/packs', body: route.request().postDataJSON() })
    return route.fulfill({ json: { data: [pack], meta: { page: 1, last_page: 1 } } })
  })
  await page.route(base + '/packs/greetings-introductions', route => route.fulfill({ json: { data: pack } }))
  await page.route(base + '/packs/owned-starter-id', async route => {
    const body: LabPack = route.request().postDataJSON()
    writes.push({ method: route.request().method(), path: '/packs/owned-starter-id', body })
    return route.fulfill({ json: { data: { ...body, revision: body.revision + 1 } } })
  })
  await page.goto('/?view=studio&game=language-lab')
  await page.getByRole('button', { name: 'Edit Greetings & Introductions', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Edit materi', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Judul paket' })).toHaveValue('Greetings & Introductions')
  if (width > 1000) {
    const panels = page.locator('.ll-authoring-grid > fieldset')
    const identity = (await panels.first().boundingBox())!, tasks = (await panels.nth(1).boundingBox())!
    expect(Math.abs(identity.y - tasks.y)).toBeLessThan(2)
    expect(tasks.x).toBeGreaterThan(identity.x + identity.width)
  }
  expect(await page.locator('.studio-body').evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
  await page.screenshot({ path: `test-results/studio-speakquest-${width}.png` })
  await page.getByRole('textbox', { name: 'Judul paket' }).fill('Perkenalan kelas VIII')
  await page.getByRole('button', { name: 'Simpan & terbitkan' }).click()
  await expect(page.getByRole('status')).toContainText('Materi terbit')
  await page.getByRole('textbox', { name: 'Judul paket' }).fill('Perkenalan kelas IX')
  await page.getByRole('button', { name: 'Simpan & terbitkan' }).click()
  await expect(page.getByRole('status')).toContainText('Materi terbit')
  expect(writes.map(write => [write.method, write.path])).toEqual([['PUT', '/packs/owned-starter-id'], ['PUT', '/packs/owned-starter-id']])
  expect(writes[1].body).toMatchObject({ id: 'greetings-introductions', edit_id: 'owned-starter-id', revision: 2, title: 'Perkenalan kelas IX' })
  await expect(page.getByRole('link', { name: 'Tautan latihan siswa' })).toHaveAttribute('href', '/?game=language-lab&pack=greetings-introductions')
})

test('explicitly copying an owned starter creates a new pack instead of overwriting it', async ({ page }) => {
  await fixture(page, { packs: starterCatalog })
  const template: LabPack = { id: 'daily-activities', edit_id: 'existing-owned-id', can_edit: true, starter: true, title: 'Daily Activities', description: 'Rutinitas harian.', visibility: 'public', revision: 1, levels: [{ title: 'Daily routines', tasks: [{ kind: 'speak-read', prompt: 'Ucapkan kalimat ini.', target: 'I wake up at five', explanation: 'Saya bangun pukul lima.', choices: [], alternatives: [] }] }] }
  let created: LabPack | null = null
  await page.route(base + '/packs/daily-activities', route => route.fulfill({ json: { data: template } }))
  await page.route(url => url.href === base + '/packs' || url.href.startsWith(base + '/packs?'), route => {
    if (route.request().method() === 'POST') {
      created = route.request().postDataJSON()
      return route.fulfill({ status: 201, json: { data: { ...created, id: 'new-copy', edit_id: 'new-copy', starter: false, revision: 1 } } })
    }
    return route.fulfill({ json: { data: [], meta: { page: 1, last_page: 1 } } })
  })
  await page.goto('/?view=studio&game=language-lab')
  await page.getByRole('button', { name: 'Salin Daily Activities', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Materi baru', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Simpan & terbitkan' }).click()
  await expect(page.getByRole('status')).toContainText('Materi terbit')
  expect(created).toMatchObject({ id: '', edit_id: null, starter: false, title: 'Daily Activities · kelas saya' })
})
