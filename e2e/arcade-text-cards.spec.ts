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
    return node.scrollHeight > slot.clientHeight + 1 || node.scrollWidth > slot.clientWidth + 1 || getComputedStyle(slot).webkitLineClamp !== 'none' || parseFloat(getComputedStyle(node).fontSize) < 12 ? [node.textContent] : []
  }))).toEqual([])
  const boxes = await cards.evaluateAll(nodes => nodes.map(node => {
    const box = node.getBoundingClientRect()
    return { width: box.width, height: box.height }
  }))
  for (const box of boxes) {
    expect(Math.abs(box.width - boxes[0].width)).toBeLessThan(1)
    expect(Math.abs(box.height - boxes[0].height)).toBeLessThan(1)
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
    await expectReadableCards(left.locator('.ap-tile'))
    await expectReadableCards(right.locator('.ap-tile'))
  })
}
