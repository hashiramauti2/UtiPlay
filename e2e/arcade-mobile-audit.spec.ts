import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { mockUi } from './fixtures/studio'
import { PRACTICE_QUESTIONS, validateArcadePack, type ArcadeQuestion } from '../src/games/arcade/content'
import { expectArcadeFittedText, expectArcadeViewport } from './fixtures/viewport'

// Evidence collection is opt-in: passing this suite means capture completed,
// not that every captured font size or touch target is acceptable.
test.skip(!process.env.ARCADE_MOBILE_AUDIT, 'Set ARCADE_MOBILE_AUDIT=1 to collect the visual audit.')
const output = process.env.ARCADE_AUDIT_OUTPUT || 'test-results/mobile-audit'
const words = ['PEMBELAJARAN', 'PERSAHABATAN', 'PERPUSTAKAAN', 'GALAKSI', 'ANGKASA', 'ASTEROID', 'KOMET', 'SATELIT', 'ORBIT', 'BULAN', 'BUMI', 'ROKET']
const long = (prefix: string, length: number) => (prefix + ' Bacalah teks panjang ini dengan teliti.'.repeat(20)).slice(0, length)
function maximum(question: ArcadeQuestion): ArcadeQuestion {
  const base = { ...question, title: long('Tantangan', 100), seconds: 300 }
  switch (base.type) {
    case 'word-search': return { ...base, difficulty: 'hard', words }
    case 'memory': case 'matching': return { ...base, pairs: Array.from({ length: 8 }, (_, i) => ({ id: `pair-${i}`, left: long(`Kiri ${i + 1}`, 80), right: long(`Kanan ${i + 1}`, 80) })) }
    case 'multiple-choice': case 'image-quiz': case 'audio-quiz': return { ...base, prompt: long('Pertanyaan', 500), options: Array.from({ length: 4 }, (_, i) => long(`Pilihan ${i + 1}`, 200)) }
    case 'true-false': return { ...base, prompt: long('Pernyataan', 500) }
    case 'scramble': return { ...base, tokens: Array.from({ length: 24 }, (_, i) => long(`Kata ${i + 1}`, 80)) }
    case 'fill': return { ...base, sentence: Array.from({ length: 8 }, (_, i) => `Konteks sebelum isian ${i + 1} *jawaban${i}*`).join(' '), distractors: Array.from({ length: 12 }, (_, i) => long(`Pengecoh ${i + 1}`, 80)) }
    case 'grouping': return { ...base, groups: Array.from({ length: 4 }, (_, i) => ({ id: `g${i}`, title: long(`Kategori ${i + 1}`, 80), items: Array.from({ length: 6 }, (_, j) => long(`Item ${i + 1}-${j + 1}`, 80)) })) }
    case 'ordering': return { ...base, prompt: long('Pertanyaan', 500), items: Array.from({ length: 12 }, (_, i) => long(`Item ${i + 1}`, 80)) }
    case 'hotspot': return { ...base, prompt: long('Pertanyaan', 500), imageUrl: '/assets/brand/utiplay-icon.png', imageAlt: long('Diagram', 160), spots: Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, label: long(`Label ${i + 1}`, 40), x: 10 + (i % 4) * 25, y: 20 + Math.floor(i / 4) * 50 })) }
  }
}

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915], [568, 320], [844, 390]]) {
  test(`mobile audit all twelve games ${width}x${height}`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height })
    await mockUi(page)
    mkdirSync(output, { recursive: true })
    const records: unknown[] = []
    for (const kind of ['standard', 'maximum']) for (const sample of Object.values(PRACTICE_QUESTIONS)) {
      const question = kind === 'standard' ? { ...sample, seconds: 300 } : maximum(sample)
      const pack = validateArcadePack({ id: 'mobile-audit', revision: 1, title: 'Audit HP', description: '', questions: [question], flow: { mode: 'learn', seconds: 180, bonusSeconds: 0, bonusCapSeconds: 0 } })
      await page.addInitScript(pack => localStorage.setItem('utiplay.arcade.drafts.v1.ui-teacher', JSON.stringify([pack])), pack)
      await page.goto('/?game=arcade&view=play&draft=mobile-audit')
      await page.getByRole('button', { name: 'Mulai putaran', exact: true }).click()
      await page.getByRole('button', { name: 'Yes, aku siap!' }).click()
      await expect(page.getByRole('region', { name: 'Arena Arcade', exact: true })).toBeVisible()
      if (question.type === 'memory') await page.locator('.am-memory-card').first().click()
      await page.evaluate(async () => { await document.fonts.ready; await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))) })
      await expectArcadeViewport(page)
      await expectArcadeFittedText(page)
      const record = await page.locator('.arcade-play').evaluate(arena => {
        const visible = (el: Element) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
        const boxes = Array.from(arena.querySelectorAll<HTMLElement>('.ap-header,.ap-hud,.ap-stage,.ap-input,.ap-footer,.ap-paged,.ap-page-grid,.ap-pagination,.ws-board,.ap-memory,.am-memory-grid,.am-choice-challenge,.ap-picture,.ap-prompt,.ap-choice-options,.am-arrange,.am-matching,.am-fill,.am-sort,.am-token-bank,.am-fill-sentence,.am-sort-table,.ap-controls,.aq-player,.aq-question,.aq-error,.tf-challenge,.tf-prompt,.tf-options,.mc-options,.mc-question-panel,.mc-question-copy,.ap-slot-nav,.am-ordering,.am-ordering-prompt,.am-order-zone,.am-hotspot,.am-hotspot-prompt,.am-hotspot-frame,.am-hotspot-canvas,.am-hotspot-head')).filter(visible).map(el => {
          const r = el.getBoundingClientRect()
          return { name: el.className, box: [r.x, r.y, r.width, r.height].map(n => Math.round(n)), outside: r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1, overflow: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 }
        })
        const fonts = Array.from(arena.querySelectorAll<HTMLElement>('[data-fit-text]')).filter(visible).map(el => ({ text: el.textContent?.slice(0, 38), size: parseFloat(getComputedStyle(el).fontSize), clipped: el.scrollHeight > el.parentElement!.clientHeight + 1 || el.scrollWidth > el.parentElement!.clientWidth + 1 }))
        const smallButtons = Array.from(arena.querySelectorAll<HTMLButtonElement>('button')).filter(visible).filter(el => !el.classList.contains('ws-cell')).flatMap(el => {
          const r = el.getBoundingClientRect()
          return r.width < 43 || r.height < 43 ? [{ name: el.getAttribute('aria-label') || el.textContent?.slice(0, 60), size: [Math.round(r.width), Math.round(r.height)] }] : []
        })
        return { boxes: boxes.filter(x => x.outside || x.overflow), fonts, smallButtons }
      })
      records.push({ type: question.type, kind, ...record })
      await page.screenshot({ path: `${output}/${width}x${height}-${question.type}-${kind}.png`, animations: 'disabled' })
    }
    writeFileSync(`${output}/${width}x${height}.json`, JSON.stringify(records, null, 2))
    console.log(`${width}x${height}: ${records.length} cases captured`)
  })
}
