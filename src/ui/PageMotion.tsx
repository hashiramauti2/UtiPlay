import { useLayoutEffect } from 'react'
import './page-motion.css'

// Keep reveal motion on page content, outside timers, boards, cameras and dialogs.
// New layouts can opt in with data-reveal, or opt out with data-page-motion="off".
const TARGETS = [
  '[data-reveal]',
  '.arcade-hero-copy > *', '.arcade-collection-heading', '.arcade-game-card',
  '.arcade-section-heading', '.arcade-steps > li', '.arcade-studio-copy', '.arcade-studio-art',
  '.arcade-footer-main > *',
  '.ca-hero-content > *', '.ca-heading', '.ca-game-card', '.ca-guidance',
  '.am-hero-copy > *', '.am-catalog-heading', '.am-arena-heading', '.am-arena-options > *',
  '.am-lobby-filters', '.am-challenge-card', '.am-benefits > *',
  '.am-launch-title > *', '.am-launch-copy > *', '.am-practice-packs > *', '.am-round-list > *',
  '.live-hero-copy > *', '.live-setup-grid > .live-panel', '.battle-challenges > li',
  '.ws-intro > *', '.ws-section-heading', '.ws-theme-grid > *', '.ws-difficulty-grid > *',
  '.pick-side-setup-visual > h1', '.pick-side-setup-visual > p',
  '.pick-side-setup-panel > h2', '.pick-side-setup-copy', '.pick-side-setup-facts > *', '.pick-side-config > *',
  '.runtime-setup-form > h2', '.runtime-setup-form > p', '.pilot-config > *',
  '.runtime-brand-lockup', '.team-select-grid > *', '.controller-heading',
  '.auth-card', '.ui-state-card',
  '.studio-page-heading', '.studio-welcome-copy', '.studio-welcome-art',
  '.studio-stat', '.studio-section-heading', '.studio-game-card', '.studio-pack-card',
  '.studio-panel-heading', '.studio-settings-card', '.studio-question-card',
  '.studio-preview-card', '.studio-prompt-card',
].join(',')

const EXCLUDED = '[inert], [aria-hidden="true"], dialog, [role="dialog"], [data-page-motion="off"]'

export function PageMotion({ paused }: { paused: boolean }) {
  useLayoutEffect(() => {
    const root = document.getElementById('root')
    if (paused || !root || !window.IntersectionObserver || !window.MutationObserver
      || !window.matchMedia || !Element.prototype.animate || !window.CSS?.supports('translate', '0 1px')) return

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const seen = new WeakSet<HTMLElement>()
    const pending = new Map<HTMLElement, Animation | null>()

    const finish = (element: HTMLElement) => {
      intersections.unobserve(element)
      pending.get(element)?.cancel()
      pending.delete(element)
      element.dataset.pageReveal = 'done'
    }

    const intersections = new IntersectionObserver((entries) => {
      // Stagger only siblings entering together; later rows never wait for earlier rows.
      const groups = new Map<Element | null, number>()
      for (const entry of entries) {
        const element = entry.target as HTMLElement
        if (!entry.isIntersecting || !pending.has(element)) continue
        intersections.unobserve(element)
        const keyboardFocused = document.activeElement?.matches(':focus-visible') && element.contains(document.activeElement)
        if (motion.matches || element.closest(EXCLUDED) || keyboardFocused) {
          finish(element)
          continue
        }
        const index = groups.get(element.parentElement) ?? 0
        groups.set(element.parentElement, index + 1)
        element.dataset.pageReveal = 'active'
        try {
          // Independent translate preserves existing hover transforms and CSS animations.
          const animation = element.animate([
            { opacity: 0, translate: '0 22px' },
            { opacity: 1, translate: '0 0' },
          ], { duration: 520, delay: Math.min(index, 3) * 65, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' })
          pending.set(element, animation)
          animation.onfinish = () => finish(element)
        } catch {
          finish(element)
        }
      }
    }, { threshold: 0, rootMargin: '0px' })

    const discover = (container: Element) => {
      if (motion.matches || container.closest(EXCLUDED)) return
      const candidates = container.matches(TARGETS)
        ? [container, ...container.querySelectorAll(TARGETS)]
        : container.querySelectorAll(TARGETS)
      for (const candidate of candidates) {
        if (!(candidate instanceof HTMLElement) || seen.has(candidate) || candidate.closest(EXCLUDED)) continue
        seen.add(candidate)
        if (candidate.contains(document.activeElement)) continue
        candidate.dataset.pageReveal = 'pending'
        pending.set(candidate, null)
        intersections.observe(candidate)
      }
    }

    const mutations = new MutationObserver((records) => {
      // Only inspect inserted subtrees, never rescan the page on scroll or game ticks.
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element && node.isConnected) discover(node)
        }
      }
      for (const element of pending.keys()) {
        if (!element.isConnected) finish(element)
      }
    })
    const focus = (event: FocusEvent) => {
      // Pointer focus must not move a button between pointerdown and pointerup.
      if (!(event.target instanceof Element) || !event.target.matches(':focus-visible')) return
      for (const element of pending.keys()) {
        if (element.contains(event.target)) finish(element)
      }
    }
    const preferenceChanged = () => {
      if (motion.matches) {
        for (const element of pending.keys()) finish(element)
      } else discover(root)
    }

    discover(root)
    mutations.observe(root, { childList: true, subtree: true })
    root.addEventListener('focusin', focus)
    motion.addEventListener('change', preferenceChanged)
    return () => {
      mutations.disconnect()
      intersections.disconnect()
      root.removeEventListener('focusin', focus)
      motion.removeEventListener('change', preferenceChanged)
      for (const [element, animation] of pending) {
        animation?.cancel()
        delete element.dataset.pageReveal
      }
      pending.clear()
    }
  }, [paused])

  return null
}
