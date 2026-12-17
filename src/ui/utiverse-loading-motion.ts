type Point = readonly [number, number]

const duration = 1200
const lastFrame = 1490
const reactions = [
  ['.arcade-loading-tile-quiz', 125, 275, 565, -7, -5, -13],
  ['.arcade-loading-tile-letter', 343, 540, 810, 7, -6, 15],
  ['.arcade-loading-tile-game', 700, 842, 1080, -6, 6, 12],
  ['.arcade-loading-tile-star', 482, 668, 934, 5, 6, -15],
] as const

function smooth(start: number, end: number, time: number) {
  const t = Math.min(1, Math.max(0, (time - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function curve(t: number, start: Point, a: Point, b: Point, end: Point): Point {
  const s = 1 - t
  return [
    s ** 3 * start[0] + 3 * s ** 2 * t * a[0] + 3 * s * t ** 2 * b[0] + t ** 3 * end[0],
    s ** 3 * start[1] + 3 * s ** 2 * t * a[1] + 3 * s * t ** 2 * b[1] + t ** 3 * end[1],
  ]
}

export function playUtiverseLoading(dialog: HTMLDialogElement, navigate: () => void) {
  const origin = dialog.querySelector<HTMLElement>('.arcade-loading-origin')
  const mascot = dialog.querySelector<HTMLImageElement>('.arcade-loading-mascot img')
  const slot = dialog.querySelector<HTMLElement>('.arcade-loading-orbit-slot')
  const arrivalSlot = dialog.querySelector<HTMLElement>('.arcade-loading-arrival-slot')
  const star = dialog.querySelector<HTMLElement>('.arcade-loading-token')
  if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !origin || !mascot || !slot || !arrivalSlot || !star) {
    const timer = window.setTimeout(navigate, 0)
    return () => window.clearTimeout(timer)
  }
  const scene = { origin, mascot, slot, arrivalSlot, star }

  const trail = [...dialog.querySelectorAll<HTMLElement>('.arcade-loading-trail')]
  const energy = [...dialog.querySelectorAll<HTMLElement>('.arcade-loading-energy span')]
  const accents = reactions.map(([selector, start, peak, end, x, y, angle]) => ({
    element: dialog.querySelector<HTMLElement>(selector), start, peak, end, x, y, angle,
  }))

  let target: Point = [0, 0]
  let orbitTravel: Point = [0, 0]
  let badgeScale = 1
  let sceneScale = 1
  function measure() {
    const center = scene.origin.getBoundingClientRect()
    const badge = scene.slot.getBoundingClientRect()
    const arrival = scene.arrivalSlot.getBoundingClientRect()
    const badgeX = badge.left + badge.width / 2
    const badgeY = badge.top + badge.height / 2
    target = [badgeX - center.left, badgeY - center.top]
    orbitTravel = [arrival.left + arrival.width / 2 - badgeX, arrival.top + arrival.height / 2 - badgeY]
    badgeScale = badge.width / arrival.width
    sceneScale = scene.mascot.offsetWidth / 178
  }

  function locate(time: number): Point {
    const touch: Point = [-25 * sceneScale, -49 * sceneScale]
    const arrow: Point = [-23, target[1]]
    if (time < 290) {
      return curve(smooth(0, 290, time), [-98 * sceneScale, -70 * sceneScale],
        [-82 * sceneScale, -82 * sceneScale], [-41 * sceneScale, -63 * sceneScale], touch)
    }
    if (time < 815) {
      return curve(smooth(290, 815, time), touch, [125 * sceneScale, -106 * sceneScale], [149 * sceneScale, 98 * sceneScale], arrow)
    }
    return curve(smooth(815, 1050, time), arrow, [-5, target[1]], [26, target[1]], target)
  }

  function place(element: HTMLElement, time: number, scale: number) {
    const [x, y] = locate(time)
    element.style.transform = `translate(${x}px, ${y}px) rotate(${time * .24}deg) scale(${scale})`
  }

  function paint(time: number) {
    const leave = smooth(1075, 1240, time)
    const arrive = smooth(1130, 1385, time)
    const anticipate = smooth(72, 242, time) * (1 - smooth(245, 306, time))
    const bump = smooth(243, 323, time) * (1 - smooth(325, 545, time))
    const pulse = smooth(1018, 1060, time) * (1 - smooth(1070, 1235, time))
    const overlay = dialog.style

    scene.mascot.style.transform = `translate(${-7 * anticipate + 12 * bump}px, ${7 * anticipate - 16 * bump}px) rotate(${-7 * anticipate + 7 * bump}deg) scale(${1 - .055 * anticipate + .04 * bump})`
    overlay.setProperty('--handoff-out', String(1 - leave))
    overlay.setProperty('--handoff-in', String(smooth(1230, 1430, time)))
    overlay.setProperty('--handoff-sky', String(smooth(1195, 1415, time)))
    overlay.setProperty('--handoff-orbit-x', `${orbitTravel[0] * arrive}px`)
    overlay.setProperty('--handoff-orbit-y', `${orbitTravel[1] * arrive}px`)
    overlay.setProperty('--handoff-orbit-scale', String(badgeScale + (1 - badgeScale) * arrive + .04 * pulse))
    overlay.setProperty('--handoff-orbit-pulse', String(pulse))
    overlay.setProperty('--handoff-arrow', String(smooth(806, 982, time) * (1 - leave)))

    const starOpacity = 1 - smooth(1028, 1061, time)
    place(scene.star, time, .74 + .26 * smooth(20, 280, time))
    scene.star.style.opacity = String(starOpacity)
    trail.forEach((dot, i) => {
      place(dot, Math.max(0, time - 25 * (i + 1)), 1 - .19 * i)
      dot.style.opacity = String((.55 - .13 * i) * smooth(290, 386, time) * starOpacity)
    })
    for (const { element, start, peak, end, x, y, angle } of accents) {
      if (!element) continue
      const response = smooth(start, peak, time) * (1 - smooth(peak, end, time))
      element.style.translate = `${x * response}px ${y * response}px`
      element.style.rotate = `${angle * response}deg`
      element.style.scale = String(1 + .13 * response)
    }
    const charge = smooth(90, 1060, time) * energy.length
    energy.forEach((segment, i) => {
      segment.style.opacity = String(.2 + .8 * Math.max(0, Math.min(.9, charge - i)))
    })
  }

  let frame = 0
  let ended = false
  const fallback = window.setTimeout(finish, duration + 180)
  const started = performance.now()

  function cleanup() {
    window.clearTimeout(fallback)
    window.cancelAnimationFrame(frame)
    window.removeEventListener('resize', measure)
    document.removeEventListener('visibilitychange', visibilityChanged)
  }

  function finish() {
    if (ended) return
    ended = true
    cleanup()
    navigate()
  }

  function visibilityChanged() {
    if (document.hidden) finish()
  }

  function tick(now: number) {
    const elapsed = Math.max(0, now - started)
    paint(Math.min(lastFrame, elapsed * lastFrame / duration))
    if (elapsed >= duration) finish()
    else frame = window.requestAnimationFrame(tick)
  }

  dialog.dataset.utiverseHandoff = 'traveling'
  measure()
  window.addEventListener('resize', measure)
  document.addEventListener('visibilitychange', visibilityChanged)
  frame = window.requestAnimationFrame(tick)

  return cleanup
}
