import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

type Options = {
  host: HTMLDivElement
  labels: (HTMLLIElement | null)[]
  winners: [string, number][]
  reducedMotion: boolean
  skip: () => boolean
  onReady: () => void
  onFailure: () => void
}

const COLORS = [0xeac879, 0xc5d9f3, 0xd8956d]
const HEIGHTS = [3.45, 2.65, 2.13]
const X = [0, -2.48, 2.48]
const DELAYS = [3.6, 1.9, .25]

/** A self-contained, disposable WebGL scene, loaded only on the podium tab. */
export function createPodiumScene(options: Options): () => void {
  const { host, labels, winners, reducedMotion, onReady, onFailure } = options
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  } catch {
    onFailure()
    return () => {}
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
  renderer.setClearColor(0x000000, 0)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.3
  host.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-6, 6, 4, -4, .1, 80)
  camera.position.set(2.3, 5.1, 15)
  camera.lookAt(0, 2.1, 0)
  const environmentScene = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(environmentScene, .04)
  scene.environment = environment.texture
  environmentScene.dispose()
  pmrem.dispose()

  scene.add(new THREE.HemisphereLight(0xc7e6ff, 0x11172d, 3))
  const key = new THREE.DirectionalLight(0xffe1a2, 4.5)
  key.position.set(-3, 9, 7)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 })
  key.shadow.bias = -.001
  key.shadow.normalBias = .025
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x659fff, 5)
  rim.position.set(4, 5, -4)
  scene.add(rim)
  const front = new THREE.PointLight(0xffe2b0, 18, 20)
  front.position.set(0, 4, 5)
  scene.add(front)

  const gold = new THREE.MeshStandardMaterial({ color: COLORS[0], metalness: .82, roughness: .22 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x111d32, metalness: .65, roughness: .32 })
  const stageMaterial = new THREE.MeshStandardMaterial({ color: 0x070e1c, metalness: .65, roughness: .38, envMapIntensity: .2 })
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const object = new THREE.Mesh(geometry, material)
    object.position.set(x, y, z)
    object.castShadow = true
    object.receiveShadow = true
    parent.add(object)
    return object
  }
  const box = (w: number, h: number, d: number, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, radius = .06) => mesh(new RoundedBoxGeometry(w, h, d, 2, radius), material, parent, x, y, z)
  const cylinder = (rt: number, rb: number, h: number, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => mesh(new THREE.CylinderGeometry(rt, rb, h, 64), material, parent, x, y, z)
  cylinder(5.4, 5.6, .22, stageMaterial, scene, 0, -.14)
  cylinder(5.52, 5.52, .035, gold, scene, 0, -.18)
  cylinder(5.55, 5.7, .13, dark, scene, 0, -.31)
  const ring = mesh(new THREE.TorusGeometry(4.95, .015, 8, 128), new THREE.MeshBasicMaterial({ color: 0xe9c780 }), scene, 0, -.01)
  ring.rotation.x = -Math.PI / 2
  const floor = mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .28 }), scene, 0, -.4)
  floor.rotation.x = -Math.PI / 2
  floor.castShadow = false

  function robot(parent: THREE.Group, id: string, champion: boolean, rank: number) {
    const seed = Array.from(id).reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7)
    const colors = [0x46d9d1, 0xa89aff, 0xffc857, 0xff91b6, 0x83d879, 0x64b9ff]
    const shell = new THREE.MeshStandardMaterial({ color: colors[seed % colors.length], metalness: .35, roughness: .25 })
    const visor = new THREE.MeshStandardMaterial({ color: 0x08162c, metalness: .7, roughness: .14 })
    const eyes = new THREE.MeshBasicMaterial({ color: 0xdeffff })
    const bot = new THREE.Group()
    bot.scale.setScalar(.85)
    parent.add(bot)
    box(.78, .6, .57, shell, bot, 0, 1.08, 0, .15)
    box(.62, .29, .055, visor, bot, 0, 1.09, .29, .1)
    for (const x of [-.17, .17]) mesh(new THREE.SphereGeometry(.058, 12, 8), eyes, bot, x, 1.11, .337).scale.y = 1.2
    box(.48, .44, .37, shell, bot, 0, .51, 0, .11)
    mesh(new THREE.SphereGeometry(.07, 12, 8), gold, bot, 0, .55, .21)
    cylinder(.024, .024, .16, gold, bot, 0, 1.45)
    mesh(new THREE.SphereGeometry(.065, 12, 8), eyes, bot, 0, 1.55)
    for (const side of [-1, 1]) {
      box(.16, .2, .17, dark, bot, side * .16, .21, 0)
      box(.25, .13, .38, shell, bot, side * .17, .075, .07)
    }
    const arms: THREE.Group[] = []
    for (const side of [-1, 1]) {
      const arm = new THREE.Group()
      arm.position.set(side * .32, .65, 0)
      arm.rotation.z = side * (champion ? .8 : .5)
      bot.add(arm)
      box(.16, .38, .17, shell, arm, side * .06, -.12, 0)
      mesh(new THREE.SphereGeometry(.105, 12, 8), shell, arm, side * .06, -.34, 0)
      arms.push(arm)
    }
    if (rank === 1) {
      const crown = new THREE.Group()
      crown.position.set(0, 1.76, 0)
      cylinder(.32, .3, .1, gold, crown)
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5
        mesh(new THREE.ConeGeometry(.085, .24, 4), gold, crown, Math.cos(angle) * .25, .14, Math.sin(angle) * .25)
      }
      bot.add(crown)
    }
    return { bot, arms }
  }

  const columns = winners.map(([id, rank], slot) => {
    const column = new THREE.Group()
    const x = winners.length === 1 ? 0 : X[slot]
    const h = HEIGHTS[Math.min(Math.max(rank - 1, 0), 2)]
    column.position.x = x
    scene.add(column)
    const metal = new THREE.MeshStandardMaterial({ color: COLORS[Math.min(Math.max(rank - 1, 0), 2)], metalness: .8, roughness: .24 })
    const face = new THREE.MeshStandardMaterial({ color: slot === 0 ? 0x273044 : 0x18263e, metalness: .65, roughness: .32 })
    box(2.25, h, 1.85, face, column, 0, h / 2)
    box(2.28, .13, 1.88, metal, column, 0, h + .02)
    box(2.29, .1, 1.89, metal, column, 0, .09)
    for (const side of [-1, 1]) box(.027, h - .22, .025, metal, column, side * 1.04, h / 2, .936, .01)
    box(1.96, .018, .025, metal, column, 0, h - .19, .936, .005)
    // A subtle engraved panel catches light behind the accessible HTML label.
    box(1.96, h - .48, .025, dark, column, 0, h / 2, .936, .03)
    const numberCanvas = document.createElement('canvas')
    numberCanvas.width = numberCanvas.height = 256
    const context = numberCanvas.getContext('2d')
    if (context) {
      context.fillStyle = '#' + new THREE.Color(COLORS[Math.min(Math.max(rank - 1, 0), 2)]).getHexString()
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = 'bold 170px sans-serif'
      context.fillText(String(rank), 128, 135)
    }
    const numberTexture = new THREE.CanvasTexture(numberCanvas)
    numberTexture.colorSpace = THREE.SRGBColorSpace
    const numberBadge = mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: numberTexture, transparent: true, depthWrite: false }), column, 0, h / 2, .956)
    const halo = cylinder(.66, .66, .026, metal, column, 0, h + .1)
    const mascotRoot = new THREE.Group()
    mascotRoot.position.y = h + .12
    column.add(mascotRoot)
    const mascot = robot(mascotRoot, id, rank === 1, rank)
    return { column, h, x, halo, mascot, slot, rank, numberBadge, numberTexture }
  })

  // Gold flecks burst once after the winner's reveal; no perpetual particle loop.
  const particleCount = 100
  const positions = new Float32Array(particleCount * 3)
  const particlesGeometry = new THREE.BufferGeometry()
  particlesGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const particles = new THREE.Points(particlesGeometry, new THREE.PointsMaterial({ color: 0xffd787, size: .055, transparent: true, opacity: .85, depthWrite: false }))
  scene.add(particles)
  let width = 1, height = 1, disposed = false, frame = 0, started = performance.now(), lastFrame = 0
  const projection = new THREE.Vector3()
  const edge = new THREE.Vector3()
  const resize = () => {
    width = Math.max(host.clientWidth, 1)
    height = Math.max(host.clientHeight, 1)
    renderer.setSize(width, height)
    const aspect = width / height
    const viewHeight = Math.max(6.9, 11.2 / aspect)
    camera.left = -viewHeight * aspect / 2
    camera.right = viewHeight * aspect / 2
    camera.top = viewHeight / 2
    camera.bottom = -viewHeight / 2
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    render(performance.now(), true)
  }
  const render = (now: number, force = false) => {
    if (disposed || document.hidden) return
    if (!force && now - lastFrame < 1000 / 30) return
    lastFrame = now
    const t = reducedMotion || options.skip() ? 12 : (now - started) / 1000
    columns.forEach(({ column, h, x, mascot, halo, slot, rank, numberBadge }) => {
      const delay = winners.length === 1 ? .25 : winners.length === 2 ? slot === 0 ? 1.9 : .25 : DELAYS[slot]
      const p = THREE.MathUtils.clamp((t - delay) / 1.05, 0, 1)
      const ease = 1 - Math.pow(1 - p, 3)
      column.position.y = -5 * (1 - ease)
      column.visible = p > 0
      const alive = !reducedMotion && t < 18
      mascot.bot.position.y = alive ? Math.sin(t * 2.5 + slot) * .065 : 0
      mascot.bot.rotation.y = alive ? Math.sin(t * .8 + slot) * .12 : 0
      mascot.arms.forEach((arm, i) => { arm.rotation.z = (i ? 1 : -1) * ((rank === 1 ? 2 : 1.3) + (alive ? Math.sin(t * 3 + slot) * .25 : 0)) })
      numberBadge.visible = width <= 600
      halo.rotation.y = t * .1
      const label = labels[slot]
      if (label) {
        projection.set(x, h * .5 + column.position.y, 1).project(camera)
        edge.set(x + .98, h * .5 + column.position.y, 1).project(camera)
        label.style.left = `${(projection.x + 1) * width / 2}px`
        label.style.top = `${(-projection.y + 1) * height / 2}px`
        label.style.setProperty('--plate-scale', String(Math.abs(edge.x - projection.x) * width / 200))
      }
    })
    particles.visible = !reducedMotion && t > 4.45 && t < 11.5
    if (particles.visible) {
      const elapsed = t - 4.45
      for (let i = 0; i < particleCount; i++) {
        const angle = i * 2.39996
        const speed = 1 + (i % 7) * .2
        positions[i * 3] = Math.cos(angle) * speed * elapsed
        positions[i * 3 + 1] = 5 + (i % 5) * .3 + elapsed * .9 - .55 * elapsed * elapsed
        positions[i * 3 + 2] = Math.sin(angle) * speed * elapsed * .5
      }
      particlesGeometry.attributes.position.needsUpdate = true
    }
    renderer.render(scene, camera)
  }
  const tick = (now: number) => {
    render(now)
    if (!disposed && !document.hidden && !reducedMotion && now - started < 19000) frame = requestAnimationFrame(tick)
  }
  const resume = () => { cancelAnimationFrame(frame); if (!document.hidden) { render(performance.now(), true); if (!reducedMotion) frame = requestAnimationFrame(tick) } }
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const onMotionChange = () => { started = -20000; render(performance.now(), true) }
  const observer = new ResizeObserver(resize)
  const contextLost = (event: Event) => { event.preventDefault(); cancelAnimationFrame(frame); onFailure() }
  renderer.domElement.addEventListener('webglcontextlost', contextLost)
  document.addEventListener('visibilitychange', resume)
  media.addEventListener('change', onMotionChange)
  try {
    resize()
    observer.observe(host)
    onReady()
    if (!reducedMotion) frame = requestAnimationFrame(tick)
  } catch {
    onFailure()
  }
  return () => {
    disposed = true
    cancelAnimationFrame(frame)
    observer.disconnect()
    document.removeEventListener('visibilitychange', resume)
    media.removeEventListener('change', onMotionChange)
    renderer.domElement.removeEventListener('webglcontextlost', contextLost)
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    scene.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        geometries.add(object.geometry)
        ;(Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material))
      }
    })
    geometries.forEach(geometry => geometry.dispose())
    materials.forEach(material => material.dispose())
    columns.forEach(column => column.numberTexture.dispose())
    environment.dispose()
    key.shadow.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    renderer.domElement.remove()
    labels.forEach(label => label?.removeAttribute('style'))
  }
}
