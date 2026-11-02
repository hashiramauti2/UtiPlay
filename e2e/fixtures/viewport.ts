import { expect, type Page } from '@playwright/test'

/** Full text either fits at >=10px, or has an explicit reading control at that floor. */
export async function expectArcadeFittedText(page: Page, selector = '.arcade-play') {
  await expect.poll(() => page.locator(selector).locator('[data-fit-text]').evaluateAll(nodes => nodes.flatMap(node => {
    const slot = node.parentElement!
    const css = getComputedStyle(node)
    const size = parseFloat(css.fontSize)
    const fits = node.scrollHeight <= slot.clientHeight + 1 && node.scrollWidth <= slot.clientWidth + 1
    const disclosure = node.closest('.ap-text-overflow,.ap-fit-copy.is-overflowing')
    const readable = css.visibility === 'hidden' && disclosure?.querySelector('.ap-overflow-read,.ap-read-button')
    return size < 10 || !fits && !readable ? [{ text: node.textContent, size, fits, readable: Boolean(readable) }] : []
  }))).toEqual([])
}

export async function expectArcadeViewport(page: Page, selector = '.arcade-play') {
  await expect.poll(() => page.locator(selector).evaluate((arena) => {
    const errors: string[] = []
    const nodes = [arena, ...Array.from(arena.querySelectorAll<HTMLElement>('.ap-header,.ap-hud,.ap-stage,.ap-input,.ap-footer,.ap-paged,.ap-page-grid,.ws-board,.ap-memory,.am-memory-grid,.am-choice-challenge,.ap-picture,.ap-prompt,.ap-choice-options,.am-arrange,.am-matching,.am-fill,.am-sort,.am-token-bank,.am-fill-sentence,.am-sort-table,.ap-controls'))]
    for (const node of nodes) {
      const box = node.getBoundingClientRect()
      const css = getComputedStyle(node)
      if (css.display === 'none' || css.visibility === 'hidden' || box.width === 0) continue
      const label = node.className
      if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) errors.push(`${label}: outside ${box.x},${box.y} ${box.width}x${box.height}`)
      // Round reviews deliberately scroll inside the stage; their next action stays in the fixed footer.
      if (node.scrollWidth > node.clientWidth + 1 || !node.matches('.ap-result') && node.scrollHeight > node.clientHeight + 1) errors.push(`${label}: overflow ${node.scrollWidth}x${node.scrollHeight} / ${node.clientWidth}x${node.clientHeight}`)
    }
    const stage = arena.querySelector('.ap-stage')?.getBoundingClientRect()
    const footer = arena.querySelector('.ap-footer')?.getBoundingClientRect()
    if (stage && footer && innerHeight > 480 && stage.bottom > footer.top + 1) errors.push('stage covered by footer')
    return errors
  }), { timeout: 2000 }).toEqual([])
}
