import { expect, test, type Locator } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { expectArcadeViewport } from './fixtures/viewport'
import { createArcadeRun, type ArcadePack, type GroupQuestion, type PairQuestion } from '../src/games/arcade/engine'
import type { ArcadeSnapshot } from '../src/services/arcade-api'

const question: PairQuestion = {
  id: 'spreadsheet-functions', type: 'matching', title: 'Pasangkan fungsi dan kegunaannya', seconds: 300,
  pairs: [
    { id: 'if', left: 'IF', right: 'Memilih hasil berdasarkan kondisi yang ditentukan' },
    { id: 'countif', left: 'COUNTIF', right: 'Menghitung banyak sel yang memenuhi kriteria tertentu' },
    { id: 'sumif', left: 'SUMIF', right: 'Menjumlahkan nilai sel yang memenuhi kriteria tertentu' },
  ],
}

for (const [width, height] of [[320, 568], [568, 320], [390, 844]]) test(`grouping labels remain complete with compact category counts at ${width}x${height}`, async ({ page }) => {
  await mockUi(page)
  await page.setViewportSize({ width, height })
  const grouping: GroupQuestion = {
    id: 'functions-group', type: 'grouping', title: 'Kelompokkan fungsi spreadsheet', seconds: 300,
    groups: [
      { id: 'count', title: 'Menghitung data sesuai kriteria', items: ['COUNTIF menghitung sel dengan kriteria yang ditentukan'] },
      { id: 'sum', title: 'Menjumlahkan nilai sesuai kriteria', items: ['SUMIF menjumlahkan nilai sel dengan kriteria tertentu'] },
    ],
  }
  const draft = { ...pack, questions: [grouping] }
  await page.addInitScript(draft => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([draft])), draft)
  await page.goto('/?game=arcade&view=play&draft=' + pack.id)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  await expectArcadeViewport(page)
  await expect(page.locator('.ap-inspect')).toHaveCount(0)
  await expect(page.locator('.am-sort-table .ap-read-button svg')).toHaveCount(0)
  await expect.poll(() => page.locator('.am-sort-table [data-fit-text]').evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.parentElement!.clientWidth + 1 && node.scrollHeight <= node.parentElement!.clientHeight + 1 && getComputedStyle(node.parentElement!).webkitLineClamp === 'none'))).toBe(true)
  await page.getByRole('button', { name: grouping.groups[0].items[0], exact: true }).click()
  await page.getByRole('button', { name: 'Taruh di ' + grouping.groups[0].title, exact: true }).click()
  const count = page.getByRole('button', { name: 'Lihat isi kategori ' + grouping.groups[0].title, exact: true })
  await expect(count).toHaveText('1')
  await count.click()
  await expect(page.getByRole('dialog', { name: grouping.groups[0].title, exact: true })).toContainText(grouping.groups[0].items[0])
})
const pack: ArcadePack = { id: 'readable-matching', revision: 1, title: 'Paket campuran buatan guru', description: '', questions: [question] }

async function expectReadableCards(cards: Locator) {
  await expect.poll(() => cards.locator('[data-fit-text]').evaluateAll(nodes => nodes.flatMap(node => {
    const slot = node.parentElement!
    const fontSize = parseFloat(getComputedStyle(node).fontSize)
    return node.scrollHeight > slot.clientHeight + 1 || node.scrollWidth > slot.clientWidth + 1 || getComputedStyle(slot).webkitLineClamp !== 'none' || (node.closest('.ap-phone') ? fontSize < 10 : fontSize < 12) ? [{ text: node.textContent, fontSize, width: slot.clientWidth, height: slot.clientHeight }] : []
  }))).toEqual([])
  const boxes = await cards.evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect()
    return { width: box.width, height: box.height, phone: !!node.closest('.ap-phone') }
  }))
  for (const box of boxes) {
    expect(Math.abs(box.width - boxes[0].width)).toBeLessThan(1)
    if (!box.phone) expect(Math.abs(box.height - boxes[0].height)).toBeLessThan(1)
  }
}

for (const mode of ['practice', 'online'] as const) for (const [width, height] of [[320, 568], [360, 740], [390, 844], [568, 320], [1366, 650]]) {
  test(`${mode} matching statements are complete and balanced at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mockUi(page)
    if (mode === 'practice') {
      await page.addInitScript(pack => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
      await page.goto('/?game=arcade&view=play&draft=' + pack.id)
      await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
      await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
    } else {
      const run = createArcadeRun(pack)
      let snapshot: ArcadeSnapshot = {
        id: 'readable-online', pack_id: pack.id, title: pack.title, version: 1, ruleset: 'arcade.competitive.v2', sequence: 1,
        index: 3, count: 5, phase: 'playing', server_now: Date.now(), deadline: Date.now() + 300_000, remaining_ms: 300_000,
        score: 1200, results: [], feedback: '',
        // Published runs send the display text separately from the protected pairs.
        question: { ...question, pairs: question.pairs.map(pair => ({ ...pair, right: 'Pasangan ' + pair.id })) },
        units: 3, puzzle: null, deck: [], order: run.orders[0], found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
        presentation: { matchingRight: question.pairs.map(pair => ({ id: pair.id, text: pair.right, matched: false })) },
      }
      await page.route('**/api/v1/utiplay/arcade/runs/readable-online', route => route.fulfill({ json: { data: snapshot } }))
      await page.route('**/api/v1/utiplay/arcade/runs/readable-online/commands', route => {
        const { command } = route.request().postDataJSON() as { command: { kind: string; left: string; right: string } }
        expect(command).toMatchObject({ kind: 'match', left: 'if', right: 'if' })
        snapshot = { ...snapshot, sequence: snapshot.sequence + 1, found: ['if'], feedback: 'found', presentation: { matchingRight: question.pairs.map(pair => ({ id: pair.id, text: pair.right, matched: pair.id === 'if' })) } }
        return route.fulfill({ json: { data: snapshot } })
      })
      await page.goto('/?game=arcade&view=play&run=readable-online')
    }
    const cards = page.locator('.am-matching .ap-tile')
    await expect.poll(() => cards.count()).toBeGreaterThanOrEqual(2)
    await expect(page.locator('.ap-inspect')).toHaveCount(0)
    await expectReadableCards(cards)
    await expectArcadeViewport(page)
    const left = page.getByRole('group', { name: 'Sisi kiri', exact: true })
    const right = page.getByRole('group', { name: 'Sisi kanan', exact: true })
    const next = right.getByRole('button', { name: 'sisi kanan: halaman berikutnya', exact: true })
    const previous = right.getByRole('button', { name: 'sisi kanan: halaman sebelumnya', exact: true })
    const statements = new Set<string>()
    for (let index = 0; index < question.pairs.length; index++) {
      await expectReadableCards(right.locator('.ap-tile'))
      for (const text of await right.locator('[data-fit-text]').allTextContents()) statements.add(text)
      if (!await next.count() || !await next.isEnabled()) break
      await next.click()
    }
    for (const pair of question.pairs) expect(statements.has(pair.right)).toBe(true)
    while (await previous.count() && await previous.isEnabled()) await previous.click()
    await page.screenshot({ path: `test-results/text-cards-${mode}-${width}.png` })
    await left.getByRole('button', { name: 'IF', exact: true }).click()
    const answer = right.getByRole('button', { name: question.pairs[0].right, exact: true })
    for (let index = 0; index < question.pairs.length && !await answer.count(); index++) await next.click()
    await answer.click()
    await expect(page.locator('.am-matching .is-matched')).toHaveCount(2)
    await expect(page.locator('.am-match-lines .am-match-line')).toHaveCount(1)
    await expectReadableCards(left.locator('.ap-tile'))
    await expectReadableCards(right.locator('.ap-tile'))
  })
}

const commands = [
  ['Please pass me the ruler.', 'Sure. Here is the ruler.'],
  ['Please turn off the fan.', 'Sure. I will turn it off.'],
  ['Please collect the books.', 'Sure. I will collect them now.'],
  ['Please open your books.', 'Sure. I will open my book.'],
  ['Please write the date on the board.', 'Sure. I will write the date.'],
]

test('existing matching questions keep all pairs accessible in pages of at most five', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 880 })
  await mockUi(page)
  const question: PairQuestion = {
    id: 'eight-pairs', type: 'matching', title: 'Pasangkan delapan pasangan', seconds: 300,
    pairs: Array.from({ length: 8 }, (_, index) => ({ id: `pair-${index}`, left: `Kata ${index + 1}`, right: `Arti ${index + 1}` })),
  }
  const draft = { ...pack, questions: [question] }
  await page.addInitScript(pack => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), draft)
  await page.goto('/?game=arcade&view=play&draft=' + draft.id)
  await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
  await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
  const left = page.getByRole('group', { name: 'Sisi kiri', exact: true })
  await expect(left.locator('.ap-tile')).toHaveCount(5)
  await expect(left.getByRole('navigation', { name: 'Halaman sisi kiri' })).toContainText('1/2')
  await left.getByRole('button', { name: 'sisi kiri: halaman berikutnya', exact: true }).click()
  await expect(left.locator('.ap-tile')).toHaveCount(3)
  for (const pair of question.pairs.slice(5)) await expect(left.getByRole('button', { name: pair.left, exact: true })).toBeVisible()
  await expectArcadeViewport(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(page.locator('.am-matching .ap-pagination')).toHaveCount(0)
  await expect(left.locator('.ap-tile')).toHaveCount(8)
  const right = page.getByRole('group', { name: 'Sisi kanan' }).locator('.ap-tile')
  await expect(right).toHaveCount(8)
  await expect(right.last()).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: 'test-results/matching-eight-phone.png', animations: 'disabled' })
})

for (const mode of ['practice', 'online'] as const) for (const count of [4, 5]) for (const [width, height] of [[320, 568], [390, 844], [1280, 600], [1366, 650], [1920, 880]]) {
  test(`${mode} shows all ${count} matching pairs without arrows at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mockUi(page)
    const question: PairQuestion = {
      id: 'classroom-commands', type: 'matching', title: 'Match a command with a suitable response', seconds: 300,
      pairs: commands.slice(0, count).map(([left, right], index) => ({ id: `command-${index}`, left, right: width >= 700 ? `${right} Thank you for asking.` : right })),
    }
    const draft = { ...pack, questions: [question] }
    const run = createArcadeRun(draft)
    if (mode === 'practice') {
      await page.addInitScript(pack => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), draft)
      await page.goto('/?game=arcade&view=play&draft=' + draft.id)
      await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
      await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
    } else {
      let snapshot: ArcadeSnapshot = {
        id: 'commands-online', pack_id: draft.id, title: draft.title, version: 1, ruleset: 'arcade.competitive.v2', sequence: 1,
        index: 24, count: 30, phase: 'playing', server_now: Date.now(), deadline: Date.now() + 300_000, remaining_ms: 300_000,
        score: 9200, results: [], feedback: '',
        question: { ...question, pairs: question.pairs.map(pair => ({ ...pair, right: 'Pasangan ' + pair.id })) },
        units: count, puzzle: null, deck: [], order: run.orders[0], found: [], opened: [], revealUntil: null, arrangement: [], fill: [], hintUsed: false,
        presentation: { matchingRight: question.pairs.map(pair => ({ id: pair.id, text: pair.right, matched: false })) },
      }
      await page.route('**/api/v1/utiplay/arcade/runs/commands-online', route => route.fulfill({ json: { data: snapshot } }))
      await page.route('**/api/v1/utiplay/arcade/runs/commands-online/commands', route => {
        const { command } = route.request().postDataJSON() as { command: { kind: string; left: string; right: string } }
        expect(command.kind).toBe('match')
        expect(command.right).toBe(command.left)
        expect(question.pairs.some(pair => pair.id === command.left)).toBe(true)
        const found = [...snapshot.found, command.left]
        snapshot = { ...snapshot, sequence: snapshot.sequence + 1, found, feedback: 'found', presentation: { matchingRight: question.pairs.map(pair => ({ id: pair.id, text: pair.right, matched: found.includes(pair.id) })) } }
        return route.fulfill({ json: { data: snapshot } })
      })
      await page.goto('/?game=arcade&view=play&run=commands-online')
    }
    const cards = page.locator('.am-matching .ap-tile')
    await expect(cards).toHaveCount(count * 2)
    await expect(page.locator('.am-matching .ap-pagination')).toHaveCount(0)
    await expectReadableCards(cards)
    await expectArcadeViewport(page)
    // Matching keeps all positions and card sizes after selecting and answering either end of the list.
    for (const pair of [question.pairs[0], question.pairs[count - 1]]) {
      await page.getByRole('group', { name: 'Sisi kiri', exact: true }).getByRole('button', { name: pair.left, exact: true }).click()
      await expect(cards).toHaveCount(count * 2)
      await page.getByRole('group', { name: 'Sisi kanan', exact: true }).getByRole('button', { name: pair.right, exact: true }).click()
      await expect(page.getByRole('button', { name: pair.left, exact: true })).toBeDisabled()
      await expect(page.getByRole('button', { name: pair.right, exact: true })).toBeDisabled()
    }
    await expect(cards).toHaveCount(count * 2)
    await expect(page.locator('.am-matching .ap-pagination')).toHaveCount(0)
    await expectReadableCards(cards)
    await expectArcadeViewport(page)
    await page.screenshot({ path: `test-results/matching-${mode}-${count}-${width}.png` })
  })
}
