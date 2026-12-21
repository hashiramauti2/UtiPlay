import { expect, test, type Page } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { setArcadeFlowMode } from './fixtures/arcade-editor'
import { expectArcadeViewport as fit, expectArcadeFittedText } from './fixtures/viewport'
import { SAMPLE_MIXED_PACK, validateArcadePack, type ArcadePack, type ArcadeQuestion } from '../src/games/arcade/content'
import { createArcadeRun, totalUnits } from '../src/games/arcade/engine'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const pairs = Array.from({ length: 8 }, (_, index) => ({ id: `pair-${index}`, left: `${index + 1} ${'Kata yang dapat dibaca lengkap '.repeat(2)}`, right: `${index + 1} ${'Pasangan dengan teks yang panjang '.repeat(2)}` }))
const maximum: ArcadeQuestion[] = [
  { id: 'word-max', type: 'word-search', title: 'Cari Kata tingkat menantang', seconds: 300, difficulty: 'hard', words: ['MATAHARI', 'BINTANG', 'PLANET', 'GALAKSI', 'ANGKASA', 'ASTEROID', 'KOMET', 'SATELIT', 'ORBIT', 'BULAN', 'BUMI', 'ROKET'] },
  { id: 'memory-max', type: 'memory', title: 'Semua enam belas kartu harus terlihat', seconds: 300, pairs },
  { id: 'choice-max', type: 'multiple-choice', title: 'Baca semua pilihan dengan nyaman', seconds: 300, prompt: 'Baca pertanyaan panjang ini dengan teliti. '.repeat(10), options: Array.from({ length: 4 }, (_, i) => `${i + 1} ${'Pilihan jawaban yang panjang namun harus dapat dibaca. '.repeat(2)}`), answer: 0 },
  { ...SAMPLE_MIXED_PACK.questions[3], id: 'image-max', seconds: 300, prompt: 'Kenali gambar ini. '.repeat(24), options: Array.from({ length: 4 }, (_, i) => `${i + 1} ${'Pilihan gambar panjang '.repeat(5)}`) } as ArcadeQuestion,
  { id: 'match-max', type: 'matching', title: 'Pasangkan delapan pasang', seconds: 300, pairs },
  { id: 'scramble-max', type: 'scramble', title: 'Susun dua puluh empat potongan', seconds: 300, tokens: Array.from({ length: 24 }, (_, i) => `${i + 1} ${'Potongan kata panjang '.repeat(3)}`) },
  { id: 'fill-max', type: 'fill', title: 'Delapan isian dan dua belas pengecoh', seconds: 300, sentence: Array.from({ length: 8 }, (_, i) => `Konteks kalimat yang panjang sebelum isian ${i + 1} *jawaban${i}*`).join(' '), distractors: Array.from({ length: 12 }, (_, i) => `pengecoh${i}`) },
  { id: 'group-max', type: 'grouping', title: 'Empat kategori dua puluh empat item', seconds: 300, groups: Array.from({ length: 4 }, (_, i) => ({ id: `group-${i}`, title: `Kategori ${i + 1} dengan nama yang panjang`, items: Array.from({ length: 6 }, (_, j) => `${i + 1}-${j + 1} ${'Nama item panjang '.repeat(3)}`) })) },
]

const solid = (prefix: string, length: number) => prefix + 'W'.repeat(length - prefix.length)
const variants: ArcadeQuestion[] = [
  { id: 'word-medium', type: 'word-search', title: 'Papan sepuluh kali sepuluh', seconds: 300, difficulty: 'medium', words: ['PLANET', 'BULAN', 'BINTANG', 'MATAHARI', 'ROKET'] },
  { id: 'memory-four', type: 'memory', title: solid('Memory', 100), seconds: 300, pairs: pairs.slice(0, 2).map((pair, i) => ({ ...pair, left: solid(`L${i}`, 80), right: solid(`R${i}`, 80) })) },
  { id: 'choice-two', type: 'multiple-choice', title: solid('Pilihan', 100), seconds: 300, prompt: solid('Pertanyaan', 500), options: [solid('A', 160), solid('B', 160)], answer: 1 },
  { ...SAMPLE_MIXED_PACK.questions[3], id: 'image-two', seconds: 300, prompt: solid('Gambar', 500), options: [solid('A', 160), solid('B', 160)], answer: 0 } as ArcadeQuestion,
  { id: 'matching-two', type: 'matching', title: 'Dua pasangan teks tanpa spasi', seconds: 300, pairs: pairs.slice(0, 2).map((pair, i) => ({ ...pair, left: solid(`L${i}`, 80), right: solid(`R${i}`, 80) })) },
  { id: 'scramble-two', type: 'scramble', title: 'Dua potongan panjang', seconds: 300, tokens: [solid('A', 80), solid('B', 80)] },
  { id: 'scramble-duplicates', type: 'scramble', title: 'Potongan yang berulang', seconds: 300, tokens: Array.from({ length: 24 }, (_, i) => `kata${Math.floor(i / 2)}`) },
  { id: 'fill-one', type: 'fill', title: 'Satu isian panjang', seconds: 300, sentence: `Lengkapi *${solid('Jawaban', 80)}* ini.`, distractors: [solid('Pengecoh', 80)] },
  { id: 'group-three', type: 'grouping', title: 'Tiga kategori teks tanpa spasi', seconds: 300, groups: Array.from({ length: 3 }, (_, i) => ({ id: `g-${i}`, title: solid(`Kategori${i}`, 80), items: [solid(`Item${i}A`, 80), solid(`Item${i}B`, 80)] })) },
]

async function load(page: Page, question: ArcadeQuestion) {
  const pack: ArcadePack = validateArcadePack({ id: 'viewport-fixture', revision: 1, title: 'Paket pemeriksaan viewport', description: '', questions: [question] })
  await page.addInitScript((pack) => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
  await page.goto('/?game=arcade&view=play&draft=viewport-fixture')
  await page.getByRole('button', { name: 'Mulai putaran' }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expect(page.getByRole('region', { name: 'Arena Arcade', exact: true })).toBeVisible()
}

function onlineSnapshot(question: ArcadeQuestion, ruleset = 'arcade.competitive.v2'): ArcadeSnapshot {
  const local = createArcadeRun({ id: 'online-viewport', revision: 1, title: 'Tes tampilan server', description: '', questions: [question] })
  return {
    id: 'online-viewport', pack_id: local.pack.id, title: local.pack.title, version: 1, ruleset, sequence: 1,
    index: 0, count: 20, phase: 'playing', server_now: Date.now(), deadline: Date.now() + 300_000, remaining_ms: 300_000, score: 999_999_999,
    results: [], feedback: '', question, units: totalUnits(question), puzzle: local.puzzles[0], deck: local.decks[0], order: local.orders[0], presentation: {},
    found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
  }
}


for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [844, 390], [768, 1024], [1024, 768], [1280, 600], [1366, 650], [1440, 900], [1920, 900]]) {
  test(`eight standard, maximum and variant challenges fit ${width}x${height} before interaction`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width, height }); await mockUi(page)
    for (const question of [...SAMPLE_MIXED_PACK.questions, ...maximum, ...variants]) {
      await load(page, question)
      await test.step(`${question.id} fits`, () => fit(page))
      if (question.type === 'memory') await expect(page.locator('.am-memory-card')).toHaveCount(question.pairs.length * 2)
      if (width === 390 || width === 1366 || (width === 320 && question.id === 'group-max')) await page.screenshot({ path: `test-results/viewport-${width}-${question.id}.png` })
    }
  })
}

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [844, 390], [768, 1024], [1366, 650]]) {
  test(`image quiz reference layout keeps image and all answers readable at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await mockUi(page)
    for (const question of [SAMPLE_MIXED_PACK.questions[3], maximum[3], variants[3]]) {
      await load(page, question)
      await fit(page)
      await expect(page.locator('.am-choice')).toHaveCount('options' in question ? question.options.length : 4)
      await expect(page.locator('.ap-pagination')).toHaveCount(0)
      expect(await page.locator('.am-quiz-image').evaluate((node) => node.clientHeight)).toBeGreaterThan(24)
      await expectArcadeFittedText(page, '.iq-challenge')
      if (question === SAMPLE_MIXED_PACK.questions[3]) {
        const cards = await page.locator('.iq-options .mc-answer-slot').evaluateAll((nodes) => nodes.map((node) => { const box = node.getBoundingClientRect(); return { x: box.x, y: box.y } }))
        if (height > 480) expect(cards[1].y).toBe(cards[0].y)
        if (width <= 700 && height > 480) {
          const picture = (await page.locator('.am-quiz-image').boundingBox())!
          const clue = (await page.locator('.am-image-clue').boundingBox())!
          expect(Math.abs(picture.width - clue.width)).toBeLessThan(1)
          expect(clue.y).toBeGreaterThanOrEqual(picture.y + picture.height)
        }
        await page.screenshot({ path: `test-results/image-quiz-${width}x${height}.png` })
        const before = await page.evaluate(() => window.scrollY)
        await page.mouse.move(width / 2, height / 2); await page.mouse.wheel(0, 400)
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
        expect(await page.evaluate(() => window.scrollY)).toBe(before)
        expect(await page.locator('.game-viewport').evaluate((node) => Math.abs(node.getBoundingClientRect().height - window.visualViewport!.height))).toBeLessThan(1)
      }
    }
  })
}

for (const [width, height] of [[390, 844], [1366, 650]]) {
  test(`image question keeps picture, prompt and readable answer labels separate at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await mockUi(page)
    await load(page, SAMPLE_MIXED_PACK.questions[3])
    await fit(page)
    const picture = await page.locator('.ap-picture').boundingBox()
    const prompt = await page.locator('.ap-prompt').boundingBox()
    const choices = await page.locator('.ap-choice-options').boundingBox()
    expect(picture).not.toBeNull(); expect(prompt).not.toBeNull(); expect(choices).not.toBeNull()
    if (!picture || !prompt || !choices) throw new Error('Missing image challenge panel')
    if (width > 700) {
      expect(picture.x + picture.width).toBeLessThanOrEqual(prompt.x)
      expect(picture.x + picture.width).toBeLessThanOrEqual(choices.x)
    } else expect(picture.y + picture.height).toBeLessThanOrEqual(prompt.y)
    expect(prompt.y + prompt.height).toBeLessThanOrEqual(choices.y)
    await expect(page.locator('.am-choice')).toHaveCount(4)
    expect(await page.locator('.ap-choice-options .ap-pagination').count()).toBe(0)
    const labels = await page.locator('.am-choice').evaluateAll((buttons) => buttons.map((button) => {
      const text = button.querySelector('.ap-tile-text')!
      const letter = button.querySelector('.ap-choice-letter')!
      return { textWidth: text.getBoundingClientRect().width, buttonWidth: button.getBoundingClientRect().width, letterWidth: letter.getBoundingClientRect().width, background: getComputedStyle(text).backgroundColor }
    }))
    for (const label of labels) {
      expect(label.textWidth).toBeGreaterThan(label.buttonWidth * .4)
      expect(label.textWidth).toBeGreaterThan(label.letterWidth)
      expect(label.background).toBe('rgba(0, 0, 0, 0)')
    }
    await page.screenshot({ path: `test-results/image-layout-${width}.png` })
    await page.getByRole('button', { name: /^[A-D]: Kalkulator$/ }).click()
    await expect(page.locator('.ap-result')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Belum tepat. Terus berjuang!' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Lihat hasil putaran' })).toBeInViewport({ ratio: 1 })
    await fit(page)
    if (width > 700) expect(await page.locator('.ap-result').evaluate((stage) => stage.scrollHeight <= stage.clientHeight + 1)).toBe(true)
    await page.screenshot({ path: `test-results/image-result-${width}.png` })
  })
}

test('help pauses practice, fullscreen fallback preserves the board, resize cancels gestures', async ({ page }) => {
  await mockUi(page)
  await page.addInitScript(() => { Object.defineProperty(document, 'fullscreenEnabled', { get: () => false }) })
  await load(page, maximum[0])
  const letters = await page.locator('.ws-board').innerText()
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  const menu = page.getByRole('dialog')
  await expect(menu).toContainText('Latihan dijeda')
  await menu.getByRole('button', { name: 'Layar penuh', exact: true }).click()
  await menu.getByRole('button', { name: 'Tutup detail' }).click()
  await expect(page.getByRole('status')).toContainText('belum didukung')
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-board')).toHaveText(letters.replaceAll('\n', ''))
  await page.setViewportSize({ width: 568, height: 320 })
  await fit(page)
  await expect(page.locator('.ws-board')).toHaveText(letters.replaceAll('\n', ''))
})

test('four long choices remain fully readable and submit the original answer index', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 }); await mockUi(page)
  await load(page, maximum[2])
  await expect(page.locator('.am-question-prompt')).toHaveText((maximum[2] as { prompt: string }).prompt)
  await expect(page.locator('.am-choice')).toHaveCount(4)
  await expect(page.getByRole('button', { name: 'pilihan jawaban: halaman berikutnya', exact: true })).toHaveCount(0)
  await expect(page.locator('.ap-inspect')).toHaveCount(0)
  await expect.poll(() => page.locator('.mc-answer-slot [data-fit-text]').evaluateAll(nodes => nodes.every(node => node.scrollHeight <= node.parentElement!.clientHeight + 1 && node.scrollWidth <= node.parentElement!.clientWidth + 1))).toBe(true)
  const correct = maximum[2] as { options: string[] }
  await page.locator('.am-choice').filter({ hasText: correct.options[0] }).click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!', exact: true })).toBeVisible()
  await expect(page.locator('.ap-result')).toContainText('Jawaban benar:')
  await expect(page.getByRole('button', { name: 'Lihat hasil putaran' })).toBeInViewport({ ratio: 1 })
})

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [568, 320], [844, 390], [1366, 650]]) {
  test(`multiple choice fits complete text and adapts typography at ${width}x${height}`, async ({ page }) => {
    await mockUi(page); await page.setViewportSize({ width, height })
    const base = { id: 'adaptive-choice', type: 'multiple-choice' as const, title: 'Bahasa Inggris', seconds: 300, prompt: 'Manakah bahasa Inggris dari buku?', options: ['Door', 'Chair', 'Table', 'Book'], answer: 3 }
    await load(page, base)
    await fit(page)
    const shortSize = await page.locator('.mc-answer-slot [data-fit-text]').first().evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
    const phone = width <= 700 || height <= 480
    if (phone) {
      await expect(page.locator('.mc-mascot')).toBeHidden()
      expect(await page.locator('.mc-question-panel').evaluate(node => getComputedStyle(node, '::before').backgroundImage)).toContain('arcade-reader')
    } else await expect(page.locator('.mc-mascot')).toBeVisible()
    // Measure fixed slots: the pointer can hover a newly revealed button and lift it by 2px.
    const cards = await page.locator('.mc-answer-slot').evaluateAll((nodes) => nodes.map((node) => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y } }))
    if (width <= 700 && height > 480) {
      expect(cards.every((card) => Math.abs(card.x - cards[0].x) < 1)).toBe(true)
      expect(cards[1].y).toBeGreaterThan(cards[0].y)
    } else expect(cards[1].y).toBe(cards[0].y)
    if (phone) {
      const used = await page.locator('.mc-challenge').evaluate(node => node.getBoundingClientRect().height / node.parentElement!.clientHeight)
      expect(used).toBeGreaterThan(.95)
      expect(shortSize).toBeGreaterThan(18)
    }
    if (width === 390 || width === 1366) await page.screenshot({ path: `test-results/multiple-choice-short-${width}.png` })
    await load(page, { ...base, prompt: 'Bacalah pertanyaan ini dengan teliti sebelum memilih jawaban yang sesuai. '.repeat(7).slice(0, 500), options: Array.from({ length: 4 }, (_, index) => `${index + 1}. ${'Pilihan jawaban panjang harus tetap dapat dibaca dengan jelas dan lengkap. '.repeat(3)}`.slice(0, 160)) })
    await fit(page)
    await expectArcadeFittedText(page, '.mc-challenge')
    const longSize = await page.locator('.mc-answer-slot [data-fit-text]').first().evaluate((node) => parseFloat(getComputedStyle(node).fontSize))
    expect(longSize).toBeLessThan(shortSize)
    await expect(page.locator('.am-choice')).toHaveCount(4)
    if (width === 390 || width === 1366) await page.screenshot({ path: `test-results/multiple-choice-long-${width}.png` })
    await page.setViewportSize({ width: height, height: width })
    await fit(page)
  })
}

test('maximum token, slot, matching and group pages remain actionable through completion', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 568 }); await mockUi(page)
  const choose = async (groupName: string, paging: string, text: string) => {
    const group = page.getByRole('group', { name: groupName, exact: true })
    const previous = group.getByRole('button', { name: `${paging}: halaman sebelumnya`, exact: true })
    while (await previous.count() && await previous.isEnabled()) await previous.click()
    for (let i = 0; i < 30; i++) {
      const item = group.getByRole('button', { name: text, exact: true }).first()
      if (await item.count()) { await item.click(); return }
      const read = group.getByRole('button', { name: `Baca lengkap: ${text}`, exact: true }).first()
      if (await read.count()) {
        await read.click()
        await expect(page.getByRole('dialog')).toContainText(text)
        await page.getByRole('button', { name: 'Gunakan pilihan ini', exact: true }).click()
        return
      }
      await group.getByRole('button', { name: `${paging}: halaman berikutnya`, exact: true }).click()
    }
    throw new Error(`Item is unreachable: ${text}`)
  }
  for (const question of [maximum[5], maximum[6], maximum[4], maximum[7], variants[6]]) {
    await load(page, question)
    if (question.type === 'scramble') for (const token of question.tokens) {
      await choose('Bank kata susun kalimat', 'bank kata susun kalimat', token)
      if (token !== question.tokens.at(-1)) await fit(page)
    }
    if (question.type === 'fill') for (let i = 0; i < 8; i++) await choose('Bank kata isian', 'bank kata isian', `jawaban${i}`)
    if (question.type === 'matching') for (const pair of question.pairs) { await choose('Sisi kiri', 'sisi kiri', pair.left); await choose('Sisi kanan', 'sisi kanan', pair.right) }
    if (question.type === 'grouping') for (const group of question.groups) for (const item of group.items) { await choose('Bank item', 'bank item', item); await page.getByRole('button', { name: `Taruh di ${group.title}`, exact: true }).click() }
    await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Lihat hasil putaran' })).toBeInViewport({ ratio: 1 })
  }
})

test('unsaved Studio preview fills viewport and restores draft, editor position and focus', async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/?view=studio&game=arcade&pack=new-mixed')
  await setArcadeFlowMode(page, 'learn')
  await page.getByLabel('Nama paket', { exact: true }).fill('Perubahan belum disimpan')
  const preview = page.getByRole('button', { name: 'Pratinjau putaran', exact: true })
  await preview.scrollIntoViewIfNeeded()
  const scroll = await page.locator('.studio-body').evaluate((node) => node.scrollTop)
  // Click at the current position: locator.click() auto-scrolls the sticky toolbar to the top first.
  const previewBox = (await preview.boundingBox())!
  await page.mouse.click(previewBox.x + previewBox.width / 2, previewBox.y + previewBox.height / 2)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await fit(page)
  await expect(page.locator('#root')).toHaveAttribute('inert', '')
  await expect(page.locator('body')).toHaveCSS('position', 'fixed')
  await page.getByRole('button', { name: 'Kembali ke editor', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Keluar latihan', exact: true }).click()
  await expect(page.getByLabel('Nama paket', { exact: true })).toHaveValue('Perubahan belum disimpan')
  await expect(preview).toBeFocused()
  await expect(page.locator('body')).not.toHaveCSS('position', 'fixed')
  await expect.poll(() => page.locator('.studio-body').evaluate((node) => node.scrollTop)).toBe(scroll)
})

test('native fullscreen keeps the same run and global exit confirmation visible', async ({ page }) => {
  await mockUi(page); await load(page, maximum[0])
  const before = await page.locator('.ws-board').innerText()
  await page.getByRole('button', { name: 'Layar penuh', exact: true }).click()
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true)
  await page.getByRole('button', { name: 'Kembali ke Arcade', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Keluar dari latihan?')
  await dialog.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-board')).toHaveText(before.replaceAll('\n', ''))
  await page.evaluate(() => document.exitFullscreen())
  await expect(page.getByRole('button', { name: 'Layar penuh', exact: true })).toHaveAttribute('aria-pressed', 'false')
})

test('Memory retains positions on flip and resize and hides details while paused', async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 390, height: 844 })
  await load(page, maximum[1])
  const cards = page.locator('.am-memory-card')
  const layout = () => cards.evaluateAll((nodes) => nodes.map((node) => { const r = node.getBoundingClientRect(); return [r.x, r.y, r.width, r.height] }))
  const before = await layout()
  await cards.nth(0).click()
  await expect.poll(layout).toEqual(before)
  const label = await cards.nth(0).getAttribute('aria-label')
  await expect(cards.nth(0).locator('.am-memory-front')).toContainText(label!.split(': ')[1])
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')) })
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(cards.nth(0)).toHaveAttribute('aria-label', label!)
  await page.setViewportSize({ width: 844, height: 390 })
  await fit(page)
  await expect(cards.nth(0)).toHaveAttribute('aria-label', label!)
})

test('image detail preserves blur and a failed image leaves its choices usable', async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 320, height: 568 })
  await load(page, SAMPLE_MIXED_PACK.questions[3])
  await page.getByRole('button', { name: 'Lihat gambar', exact: true }).click()
  await expect(page.getByRole('dialog').locator('img')).toHaveCSS('filter', 'blur(18px)')
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Buka petunjuk · −50 poin', exact: true }).click()
  await page.getByRole('button', { name: 'Lihat gambar', exact: true }).click()
  await expect(page.getByRole('dialog').locator('img')).toHaveCSS('filter', 'blur(5px)')
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.route('**/broken-viewport-image.png', (route) => route.abort())
  await load(page, { ...SAMPLE_MIXED_PACK.questions[3], imageUrl: 'https://example.test/broken-viewport-image.png' } as ArcadeQuestion)
  await expect(page.getByRole('alert')).toContainText('Gambar belum dapat dimuat')
  await fit(page)
  const correct = page.getByRole('button', { name: /^[A-Z]: UtiPlay$/ })
  for (let index = 0; index < 4 && !await correct.count(); index++) {
    await page.getByRole('button', { name: 'pilihan jawaban: halaman berikutnya', exact: true }).click()
  }
  await fit(page)
  await correct.click()
  await expect(page.getByRole('heading', { name: 'Tantangan ditaklukkan!' })).toBeVisible()
})

test('assessment image and screen retries keep the current question, timer and fullscreen session', async ({ page, context }) => {
  await mockUi(page)
  await page.setViewportSize({ width: 360, height: 800 })
  const api = process.env.E2E_PLAY_API_BASE_URL || 'http://127.0.0.1:8010'
  const id = '01K00000000000000000000000'
  const runPath = '/api/v1/utiplay/arcade/runs/' + id
  const source = runPath + '/image/13'
  const question: ArcadeQuestion = {
    id: 'q14', type: 'multiple-choice', title: 'Soal 14', seconds: 300,
    prompt: 'Perhatikan ilustrasi.', options: ['Pilihan pertama', 'Pilihan kedua'], answer: 0,
    imageUrl: source, imageAlt: 'Ilustrasi soal asesmen',
  }
  const snapshot: ArcadeSnapshot = {
    ...onlineSnapshot(question, 'arcade.assessment.v1'),
    id, index: 13, question: { ...question, answer: -1 },
    flow: { mode: 'assessment', seconds: 300, bonusSeconds: 0, bonusCapSeconds: 0 },
    assessment_session: { status: 'owned', revision: '11111111-1111-4111-8111-111111111111', retry_after_ms: 0 },
  }
  const keys: string[] = []
  const imageRequests: string[] = []
  const commands: unknown[] = []
  await context.addCookies([{ name: 'image_session_fixture', value: 'student', url: api, httpOnly: true }])
  await page.route(api + runPath, route => {
    const key = route.request().headers()['x-assessment-session']
    if (key) keys.push(key)
    return route.fulfill({ json: { data: { ...snapshot, server_now: Date.now() } } })
  })
  await page.route(api + runPath + '/commands', route => {
    commands.push(route.request().postDataJSON())
    return route.fulfill({ json: { data: { ...snapshot, sequence: 2, phase: 'round-result', server_now: Date.now() } } })
  })
  await page.route(api + source + '**', async route => {
    const headers = await route.request().allHeaders()
    expect(headers.origin).toBe(new URL(page.url()).origin)
    expect(headers.cookie).toContain('image_session_fixture=student')
    imageRequests.push(route.request().url())
    if (imageRequests.length === 1) return route.abort('connectionfailed')
    return route.fulfill({
      contentType: 'image/png',
      headers: { 'Access-Control-Allow-Origin': headers.origin, 'Access-Control-Allow-Credentials': 'true' },
      body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9ioAAAAASUVORK5CYII=', 'base64'),
    })
  })
  await page.goto('/?game=arcade&view=play&run=' + id)
  await page.getByRole('button', { name: 'Aktifkan layar penuh', exact: true }).click()
  const retry = page.getByRole('button', { name: 'Muat ulang gambar', exact: true })
  await expect(retry).toBeInViewport()
  await retry.click()
  const image = page.getByRole('img', { name: question.imageAlt })
  await expect(image).toBeVisible()
  await expect(image).toHaveJSProperty('naturalWidth', 1)
  expect(imageRequests).toHaveLength(2)
  expect(imageRequests[1]).not.toBe(imageRequests[0])
  const key = keys.at(-1)
  expect(key).toBeTruthy()

  const timer = page.locator('.ap-hud .ws-timer')
  const seconds = async () => {
    const [minutes, seconds] = (await timer.innerText()).trim().split(':').map(Number)
    return minutes * 60 + seconds
  }
  const before = await seconds()
  await expect.poll(seconds).toBeLessThan(before)
  const refresh = page.getByRole('button', { name: 'Muat ulang layar', exact: true })
  await expect(refresh).toBeInViewport()
  const syncsBefore = keys.length
  await refresh.click()
  await expect.poll(() => keys.length).toBeGreaterThan(syncsBefore)
  await expect.poll(() => imageRequests.length).toBe(3)
  expect(imageRequests[2]).not.toBe(imageRequests[1])
  await expect(image).toBeVisible()
  expect(new Set(keys)).toEqual(new Set([key]))
  expect(commands).toEqual([])
  expect(await seconds()).toBeLessThan(before)
  expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true)
  await expect(page.locator('.mc-round')).toHaveText('14 / 20')
  await page.getByRole('button', { name: /^[AB]: Pilihan pertama$/ }).click()
  await expect(page.getByRole('heading', { name: 'Jawaban tersimpan.' })).toBeVisible()
  expect(commands).toEqual([expect.objectContaining({ action: 'challenge', round: 13, assessment_session_key: key })])
})

test('competitive details show a live timer, reconcile timeout, and retain retry controls inside the viewport', async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 320, height: 568 })
  const q = maximum[2]
  let snapshot = onlineSnapshot(q)
  const ids: string[] = []
  await page.route('**/api/v1/utiplay/arcade/runs/online-viewport', (route) => route.fulfill({ json: { data: snapshot } }))
  await page.route('**/api/v1/utiplay/arcade/runs/online-viewport/commands', async (route) => {
    ids.push((route.request().postDataJSON() as { command_id: string }).command_id)
    if (ids.length === 1) await route.abort('connectionfailed')
    else {
      snapshot = { ...snapshot, phase: 'round-result', sequence: 2, feedback: 'timeout', deadline: null, remaining_ms: 0, results: [{ questionId: q.id, title: q.title, questionType: q.type, status: 'timeout', found: 0, total: 1, remainingMs: 0, score: 0, powerUpsUsed: 0 }] }
      await route.fulfill({ json: { data: snapshot } })
    }
  })
  await page.goto('/?game=arcade&view=play&run=online-viewport')
  await fit(page)
  await expect(page.locator('.am-question-prompt')).toHaveText((q as { prompt: string }).prompt)
  expect(ids).toEqual([])
  await page.locator('.am-choice').first().click()
  await expect(page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toBeVisible()
  await fit(page)
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Waktu tetap berjalan')
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Waktu habis. Terus berjuang!' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true })).toBeInViewport({ ratio: 1 })
  expect(ids).toHaveLength(2)
  expect(ids[0]).toBe(ids[1])
})

test('expired login keeps the login link reachable without replaying an answer', async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 320, height: 568 })
  const snapshot = onlineSnapshot(maximum[2])
  let commands = 0
  await page.route('**/api/v1/utiplay/arcade/runs/online-viewport', (route) => route.fulfill({ json: { data: snapshot } }))
  await page.route('**/api/v1/utiplay/arcade/runs/online-viewport/commands', (route) => {
    commands++
    return route.fulfill({ status: 401, json: { error: { message: 'Sesi akunmu berakhir. Masuk kembali untuk melanjutkan putaran.' } } })
  })
  await page.goto('/?game=arcade&view=play&run=online-viewport')
  await page.locator('.am-choice').first().click()
  await expect(page.getByRole('link', { name: 'Masuk kembali', exact: true })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Kirim ulang tindakan', exact: true })).toHaveCount(0)
  await fit(page)
  await page.setViewportSize({ width: 568, height: 320 })
  await fit(page)
  expect(commands).toBe(1)
})

for (const overlay of ['Baca soal', 'Menu dan cara main']) {
  test(`server timeout closes ${overlay} and exposes the next action`, async ({ page }) => {
    await mockUi(page); await page.setViewportSize({ width: 320, height: 568 })
    if (overlay === 'Baca soal') await page.setViewportSize({ width: 1024, height: 768 })
    let snapshot = onlineSnapshot(maximum[2])
    await page.route('**/api/v1/utiplay/arcade/runs/online-viewport', (route) => route.fulfill({ json: { data: snapshot } }))
    await page.goto('/?game=arcade&view=play&run=online-viewport')
    await page.getByRole('button', { name: overlay, exact: true }).click()
    await expect(page.getByRole('dialog')).toContainText('Waktu tetap berjalan')
    snapshot = { ...snapshot, phase: 'round-result', sequence: 2, server_now: Date.now(), deadline: null, remaining_ms: 0, feedback: 'timeout', results: [{ questionId: snapshot.question.id, title: snapshot.question.title, questionType: snapshot.question.type, status: 'timeout', found: 0, total: 1, remainingMs: 0, score: 0, powerUpsUsed: 0 }] }
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Waktu habis. Terus berjuang!' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Lanjut ke soal 2', exact: true })).toBeInViewport({ ratio: 1 })
    await fit(page)
  })
}

for (const ruleset of ['arcade.competitive.v1', 'arcade.competitive.v2']) test(`${ruleset}: network failure retains the complete word board and recovery controls`, async ({ page }) => {
  await mockUi(page); await page.setViewportSize({ width: 320, height: 568 })
  const snapshot = onlineSnapshot(maximum[0], ruleset)
  let offline = false
  await page.route('**/api/v1/utiplay/arcade/runs/online-viewport', (route) => offline ? route.abort('connectionfailed') : route.fulfill({ json: { data: snapshot } }))
  await page.goto('/?game=arcade&view=play&run=online-viewport')
  await expect(page.locator('.ws-board')).toBeVisible()
  const letters = await page.locator('.ws-board').innerText()
  offline = true
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('button', { name: 'Sambungkan kembali', exact: true })).toBeInViewport({ ratio: 1 })
  await fit(page)
  await page.setViewportSize({ width: 568, height: 320 })
  await fit(page)
  if (ruleset.endsWith('.v2')) await page.screenshot({ path: 'test-results/viewport-network-landscape.png' })
  await page.getByRole('button', { name: 'Lihat status koneksi', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Backend UtiPlay tidak dapat dijangkau')
  await page.getByRole('button', { name: 'Tutup detail', exact: true }).click()
  offline = false
  await page.getByRole('button', { name: 'Sambungkan kembali', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.ws-board')).toHaveText(letters.replaceAll('\n', ''))
  await fit(page)
  if (ruleset.endsWith('.v2')) await expect(page.getByRole('region', { name: 'Streak dan power-up', exact: true })).toBeVisible()
})

test('fullscreen rejection and failed audio leave the practice board playable', async ({ page }) => {
  await mockUi(page)
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
    HTMLMediaElement.prototype.play = function () { this.dispatchEvent(new Event('error')); return Promise.reject(new DOMException('Unavailable', 'NotSupportedError')) }
  })
  await load(page, maximum[0])
  const letters = await page.locator('.ws-board').innerText()
  await page.getByRole('button', { name: 'Layar penuh', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('belum diizinkan')
  await expect(page.getByRole('button', { name: 'Layar penuh', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Menu dan cara main', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Suara tidak tersedia', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Tutup detail' }).click()
  await page.getByRole('button', { name: 'Lanjut bermain', exact: true }).click()
  await expect(page.locator('.ws-board')).toHaveText(letters.replaceAll('\n', ''))
  await expect(page.locator('.ap-input')).toBeEnabled()
  await fit(page)
})

test('twelve-letter word targets fit Arcade and standalone at every matrix size', async ({ page }) => {
  test.setTimeout(120_000)
  await mockUi(page)
  const question: ArcadeQuestion = { ...maximum[0], id: 'word-longest', type: 'word-search', difficulty: 'hard', words: ['PEMBELAJARAN', 'PERSAHABATAN', 'PERPUSTAKAAN', 'GALAKSI', 'ANGKASA', 'ASTEROID', 'KOMET', 'SATELIT', 'ORBIT', 'BULAN', 'BUMI', 'ROKET'] }
  await page.addInitScript((words) => localStorage.setItem('utiplay.word-search.settings.v1', JSON.stringify({ theme: 'custom', difficulty: 'hard', custom: words.join('\n') })), question.words)
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [844, 390], [768, 1024], [1024, 768], [1280, 600], [1366, 650], [1440, 900], [1920, 900]]) {
    await page.setViewportSize({ width, height })
    await load(page, question)
    await test.step(`Arcade ${width}x${height}`, () => fit(page))
    await page.goto('/?game=cari-kata&view=play')
    await page.getByRole('button', { name: 'Mulai mencari', exact: true }).click()
    await test.step(`Standalone ${width}x${height}`, () => fit(page, '.solo-play'))
  }
})


test('phone matching keeps eight long pairs on one screen and grows short labels', async ({ page }) => {
  await mockUi(page)
  const pairs = Array.from({ length: 8 }, (_, i) => ({ id: String(i), left: 'L' + i, right: 'R' + i }))
  for (const [width, height] of [[320, 568], [430, 780], [844, 390]]) {
    await page.setViewportSize({ width, height })
    const question: ArcadeQuestion = { id: 'fit-matching', type: 'matching', title: 'Pasangkan kalimat', seconds: 300, pairs }
    await load(page, question)
    const short = await page.locator('.am-matching [data-fit-text]').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize))
    await load(page, { ...question, pairs: pairs.map(pair => ({ ...pair, left: (pair.left + ' Kalimat panjang untuk dibaca lengkap. '.repeat(3)).slice(0, 80), right: (pair.right + ' Pasangan kalimat yang harus terlihat. '.repeat(3)).slice(0, 80) })) })
    await expect(page.locator('.am-matching .ap-tile')).toHaveCount(16)
    await expect(page.locator('.am-matching .ap-pagination')).toHaveCount(0)
    await expect.poll(() => page.locator('.ap-input').evaluate(node => node.scrollHeight <= node.clientHeight + 1)).toBe(true)
    await expect.poll(() => page.locator('.am-matching [data-fit-text]').evaluateAll(nodes => nodes.every(node => node.scrollHeight <= node.parentElement!.clientHeight + 1 && node.scrollWidth <= node.parentElement!.clientWidth + 1))).toBe(true)
    const long = await page.locator('.am-matching [data-fit-text]').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize))
    expect(long).toBeLessThan(short)
    console.log('matching fit', width, height, { short, long })
    await page.screenshot({ path: 'test-results/adaptive-matching-' + width + '.png' })
  }
})

test('short matching and scramble challenges use the phone arena', async ({ page }) => {
  await mockUi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const type of ['matching', 'scramble']) {
    await load(page, SAMPLE_MIXED_PACK.questions.find(question => question.type === type)!)
    const usage = await page.locator('.ap-input').evaluate(node => node.firstElementChild!.getBoundingClientRect().height / node.clientHeight)
    expect(usage).toBeGreaterThan(.95)
    if (type === 'matching') {
      await expect.poll(() => page.locator('.ap-input [data-fit-text]').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(16)
    } else {
      // Short tokens use the compact flow bank (design 1.2b): readable tiles sized to text, not stretched to fill.
      const tokens = page.locator('.am-arrange .am-token-bank .am-token')
      await expect(tokens).toHaveCount(4)
      const sizes = await tokens.evaluateAll(nodes => nodes.map(node => ({ h: node.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(node).fontSize), visible: node.getBoundingClientRect().width > 0 })))
      expect(sizes.every(item => item.visible && item.h >= 40 && item.fs >= 13)).toBe(true)
    }
    await page.screenshot({ path: 'test-results/adaptive-short-' + type + '.png' })
  }
})
