import { expect, type Page } from '@playwright/test'

/** Phone text wraps inline. Larger displays may offer a reading control at the font floor. */
export async function expectArcadeFittedText(page: Page, selector = '.arcade-play') {
  await expect.poll(() => page.locator(selector).locator('[data-fit-text]').evaluateAll(nodes => nodes.flatMap(node => {
    const slot = node.parentElement!
    const css = getComputedStyle(node)
    const size = parseFloat(css.fontSize)
    const fits = node.scrollHeight <= slot.clientHeight + 1 && node.scrollWidth <= slot.clientWidth + 1
    const disclosure = node.closest('.ap-text-overflow,.ap-fit-copy.is-overflowing')
    const readable = css.visibility === 'hidden' && disclosure?.querySelector('.ap-overflow-read,.ap-read-button')
    const phone = node.closest('.ap-phone')
    return (node.closest('.ap-phone .am-matching') ? size < 6 : size < 10) || (phone ? !fits || css.visibility === 'hidden' : !fits && !readable)
      ? [{ text: node.textContent, size, fits, readable: Boolean(readable) }] : []
  }))).toEqual([])
}

export async function expectArcadeViewport(page: Page, selector = '.arcade-play') {
  await expect.poll(() => page.locator(selector).evaluate((arena) => {
    const errors: string[] = []
    if (arena.matches('.ap-phone')) {
      if (arena.querySelector('.ap-pagination, .ap-overflow-read, .ap-prompt .ap-read-button')) errors.push('phone content requires a page or reading control')
      const copy = '.ap-input [data-fit-text], .ap-input .ap-choice-letter, .am-memory-front, .tf-card > span, .ap-sentence-context, .am-fill-slot .am-token, .ws-cell, .ws-word-list [role=listitem]'
      for (const text of arena.querySelectorAll(copy)) {
        const size = parseFloat(getComputedStyle(text).fontSize)
        if (size < (text.closest('.am-matching') ? 6 : 10)) errors.push(`${text.className || text.tagName}: ${size}px`)
      }
    }
    const nodes = [arena, ...Array.from(arena.querySelectorAll<HTMLElement>('.ap-header,.ap-hud,.ap-stage,.ap-input,.ap-footer,.ap-paged,.ap-page-grid,.ws-board,.ap-memory,.am-memory-grid,.am-choice-challenge,.ap-picture,.ap-prompt,.ap-choice-options,.am-arrange,.am-matching,.am-fill,.am-sort,.am-token-bank,.am-fill-sentence,.am-sort-table,.ap-controls'))]
    for (const node of nodes) {
      const box = node.getBoundingClientRect()
      const css = getComputedStyle(node)
      if (css.display === 'none' || css.visibility === 'hidden' || box.width === 0) continue
      const label = node.className
      const phoneScroller = node.closest('.ap-phone .ap-stage:not(.ap-stage-word) > .ap-input, .ap-phone .ap-targets')
      const scrollBox = phoneScroller?.getBoundingClientRect()
      const top = scrollBox && phoneScroller !== node ? scrollBox.top - phoneScroller!.scrollTop : 0
      const bottom = scrollBox && phoneScroller !== node ? top + phoneScroller!.scrollHeight : innerHeight
      if (box.left < -1 || box.top < top - 1 || box.right > innerWidth + 1 || box.bottom > bottom + 1) errors.push(`${label}: outside ${box.x},${box.y} ${box.width}x${box.height}`)
      // Long phone questions and round reviews scroll inside the game.
      if (node.scrollWidth > node.clientWidth + 1 || node !== phoneScroller && !node.matches('.ap-result') && node.scrollHeight > node.clientHeight + 1) errors.push(`${label}: overflow ${node.scrollWidth}x${node.scrollHeight} / ${node.clientWidth}x${node.clientHeight}`)
    }
    const stage = arena.querySelector('.ap-stage')?.getBoundingClientRect()
    const footer = arena.querySelector('.ap-footer')?.getBoundingClientRect()
    if (stage && footer && innerHeight > 480 && stage.bottom > footer.top + 1) errors.push('stage covered by footer')
    return errors
  }), { timeout: 2000 }).toEqual([])
}
