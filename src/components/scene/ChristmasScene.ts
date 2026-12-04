import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import type { ChristmasContent } from '@/content/christmas'
import { buildAtmosphere, type Atmosphere } from './buildAtmosphere'
import { buildTree, type Tree } from './buildTree'
import { buildGifts, type Gifts } from './buildGifts'

export type HoverKind = 'light' | 'gift' | null

export type SceneCallbacks = {
  onReady?: () => void
  onLightClick?: (index: number) => void
  onGiftClick?: (giftId: string, opened: boolean) => void
  onHoverChange?: (kind: HoverKind) => void
}

export type SceneOptions = {
  container: HTMLElement
  content: ChristmasContent
  lowPower: boolean
  reducedMotion: boolean
  callbacks: SceneCallbacks
}

type PickResult = { kind: 'light'; index: number } | { kind: 'gift'; id: string } | null

const FOV = 45
const TARGET_Y = 2.0
const BASE_DISTANCE = 10.5
const MAX_DISTANCE = 19
const FIT_HALF_WIDTH = 3.5
const INTRO_LIGHT_DELAY = 0.4
const INTRO_LIGHT_DURATION = 2.5
const INTRO_STAR_AT = INTRO_LIGHT_DELAY + INTRO_LIGHT_DURATION
const INTRO_READY_AT = INTRO_STAR_AT + 0.5
const CLICK_MAX_DISTANCE = 6
const CLICK_MAX_DURATION = 400

export class ChristmasScene {
  static isSupported(): boolean {
    if (typeof document === 'undefined') return false
    try {
      return !!document.createElement('canvas').getContext('webgl2')
    } catch {
      return false
    }
  }

  private readonly container: HTMLElement
  private readonly callbacks: SceneCallbacks
  private readonly lowPower: boolean
  private readonly reducedMotion: boolean
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly controls: OrbitControls
  private readonly composer: EffectComposer
  private readonly bloom: UnrealBloomPass
  private readonly atmosphere: Atmosphere
  private readonly tree: Tree
  private readonly gifts: Gifts
  private readonly midLight: THREE.PointLight
  private readonly fog: THREE.Fog
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private readonly tempVector = new THREE.Vector3()
  private readonly clock = new THREE.Clock()
  private readonly resizeObserver: ResizeObserver

  private rafId = 0
  private time = 0
  private disposed = false
  private userMoved = false
  private pointerInside = false
  private pointerDown = false
  private pointerX = 0
  private pointerY = 0
  private downX = 0
  private downY = 0
  private downTime = 0
  private hoverKind: HoverKind = null
  private hoverLightIndex = -1
  private hoverGiftId: string | null = null
  private introActive = true
  private introTime = 0
  private starLit = false
  private readyCalled = false
  private baseDistance = BASE_DISTANCE

  constructor(options: SceneOptions) {
    this.container = options.container
    this.callbacks = options.callbacks
    this.lowPower = options.lowPower
    this.reducedMotion = options.reducedMotion

    const { palette } = options.content
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.5 : 2)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height)
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.0
    this.container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.fog = new THREE.Fog(palette.nightBottom, 14, 34)
    this.scene.fog = this.fog

    this.camera = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 400)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.target.set(0, TARGET_Y, 0)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.enablePan = false
    this.controls.autoRotate = !this.reducedMotion
    this.controls.autoRotateSpeed = 0.5
    this.controls.minPolarAngle = Math.PI * 0.28
    this.controls.maxPolarAngle = Math.PI * 0.52
    this.controls.addEventListener('start', this.handleControlsStart)

    const hemisphere = new THREE.HemisphereLight('#1b3a2e', '#2a1c10', 1.0)
    this.scene.add(hemisphere)
    this.midLight = new THREE.PointLight('#ffd9a0', 11, 16, 2)
    this.scene.add(this.midLight)

    this.atmosphere = buildAtmosphere(palette, this.lowPower)
    this.scene.add(this.atmosphere.group)
    this.tree = buildTree(palette, this.lowPower, this.reducedMotion)
    this.scene.add(this.tree.group)
    this.gifts = buildGifts(options.content.gifts, palette)
    this.scene.add(this.gifts.group)

    this.composer = new EffectComposer(this.renderer)
    this.composer.setPixelRatio(pixelRatio)
    this.composer.setSize(width, height)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.5, 0.5)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    this.applyCameraDistance(width / height)
    this.atmosphere.setViewport(height, FOV, pixelRatio)

    const dom = this.renderer.domElement
    dom.addEventListener('pointermove', this.handlePointerMove)
    dom.addEventListener('pointerleave', this.handlePointerLeave)
    dom.addEventListener('pointerdown', this.handlePointerDown)
    dom.addEventListener('pointerup', this.handlePointerUp)
    document.addEventListener('visibilitychange', this.handleVisibilityChange)

    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(this.container)

    this.tree.setAllLightTargets(false)
    this.tree.setStarOn(false)

    if (this.reducedMotion) {
      this.tree.setAllLightTargets(true)
      this.tree.setStarOn(true)
      this.introActive = false
    }

    this.clock.start()
    this.tick()
  }

  lightUp(animated = true) {
    if (this.disposed) return
    if (!animated) {
      this.introActive = false
      this.tree.setAllLightTargets(true)
      this.tree.setStarOn(true)
      this.starLit = true
      return
    }
    this.tree.setAllLightTargets(false)
    this.tree.setStarOn(false)
    this.starLit = false
    this.introTime = 0
    this.introActive = true
  }

  lightsOff() {
    if (this.disposed) return
    this.introActive = false
    this.tree.setAllLightTargets(false)
    this.tree.setStarOn(false)
    this.starLit = false
  }

  openGift(id: string) {
    if (this.disposed || this.gifts.isOpen(id)) return
    this.gifts.setOpen(id, true)
    this.callbacks.onGiftClick?.(id, true)
  }

  closeGift(id: string) {
    if (this.disposed || !this.gifts.isOpen(id)) return
    this.gifts.setOpen(id, false)
    this.callbacks.onGiftClick?.(id, false)
  }

  resetGifts() {
    if (this.disposed) return
    for (const item of this.gifts.items) {
      if (!item.opened) continue
      this.gifts.setOpen(item.id, false)
      this.callbacks.onGiftClick?.(item.id, false)
    }
  }

  setAutoRotate(on: boolean) {
    if (this.disposed) return
    this.controls.autoRotate = on && !this.reducedMotion
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    this.resizeObserver.disconnect()

    const dom = this.renderer.domElement
    dom.removeEventListener('pointermove', this.handlePointerMove)
    dom.removeEventListener('pointerleave', this.handlePointerLeave)
    dom.removeEventListener('pointerdown', this.handlePointerDown)
    dom.removeEventListener('pointerup', this.handlePointerUp)
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.controls.removeEventListener('start', this.handleControlsStart)
    this.controls.dispose()

    this.atmosphere.dispose()
    this.tree.dispose()
    this.gifts.dispose()
    this.bloom.dispose()
    this.composer.dispose()
    this.renderer.dispose()
    dom.remove()
  }

  private readonly handleControlsStart = () => {
    this.userMoved = true
  }

  private readonly handlePointerMove = (event: PointerEvent) => {
    this.pointerInside = true
    this.pointerX = event.clientX
    this.pointerY = event.clientY
  }

  private readonly handlePointerLeave = () => {
    this.pointerInside = false
    this.clearHover()
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    this.pointerDown = true
    this.pointerInside = true
    this.pointerX = event.clientX
    this.pointerY = event.clientY
    this.downX = event.clientX
    this.downY = event.clientY
    this.downTime = performance.now()
  }

  private readonly handlePointerUp = (event: PointerEvent) => {
    this.pointerDown = false
    const moved = Math.hypot(event.clientX - this.downX, event.clientY - this.downY)
    const elapsed = performance.now() - this.downTime
    if (moved > CLICK_MAX_DISTANCE || elapsed > CLICK_MAX_DURATION) return
    const hit = this.pick(event.clientX, event.clientY)
    if (!hit) return
    if (hit.kind === 'light') {
      this.tree.setLightTarget(hit.index, true)
      this.tree.pulseLight(hit.index)
      this.callbacks.onLightClick?.(hit.index)
    } else {
      const next = !this.gifts.isOpen(hit.id)
      this.gifts.setOpen(hit.id, next)
      this.callbacks.onGiftClick?.(hit.id, next)
    }
  }

  private readonly handleVisibilityChange = () => {
    if (this.disposed) return
    if (document.hidden) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    } else if (this.rafId === 0) {
      this.clock.getDelta()
      this.tick()
    }
  }

  private handleResize() {
    if (this.disposed) return
    const width = Math.max(1, this.container.clientWidth)
    const height = Math.max(1, this.container.clientHeight)
    this.renderer.setSize(width, height)
    this.composer.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.atmosphere.setViewport(height, FOV, this.renderer.getPixelRatio())
    if (!this.userMoved) this.applyCameraDistance(width / height)
  }

  private applyCameraDistance(aspect: number) {
    const halfHorizontal = Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * aspect)
    const distance = THREE.MathUtils.clamp(FIT_HALF_WIDTH / Math.tan(halfHorizontal), BASE_DISTANCE, MAX_DISTANCE)
    this.baseDistance = distance
    this.camera.position.set(0, TARGET_Y + distance * 0.14, distance * 0.99)
    this.controls.minDistance = distance * 0.6
    this.controls.maxDistance = distance * 1.5
    this.controls.update()
    this.fog.near = distance + 1.5
    this.fog.far = distance + 30
  }

  private clearHover() {
    if (this.hoverKind === null) return
    this.hoverKind = null
    this.hoverLightIndex = -1
    this.hoverGiftId = null
    this.renderer.domElement.style.cursor = ''
    this.callbacks.onHoverChange?.(null)
  }

  private pick(clientX: number, clientY: number): PickResult {
    const rect = this.renderer.domElement.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    this.pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)

    const giftHits = this.raycaster.intersectObjects(this.gifts.pickables, false)
    if (giftHits.length > 0) {
      const id = giftHits[0].object.userData.giftId
      if (typeof id === 'string') return { kind: 'gift', id }
    }

    const threshold = this.lowPower ? 30 : 20
    let bestIndex = -1
    let bestDistance = threshold
    const positions = this.tree.lightPositions
    for (let i = 0; i < positions.length; i++) {
      this.tempVector.copy(positions[i]).applyMatrix4(this.tree.group.matrixWorld).project(this.camera)
      if (this.tempVector.z > 1) continue
      const sx = rect.left + (this.tempVector.x * 0.5 + 0.5) * rect.width
      const sy = rect.top + (-this.tempVector.y * 0.5 + 0.5) * rect.height
      const distance = Math.hypot(sx - clientX, sy - clientY)
      if (distance < bestDistance) {
        bestDistance = distance
        bestIndex = i
      }
    }
    return bestIndex >= 0 ? { kind: 'light', index: bestIndex } : null
  }

  private updateHover() {
    const hit = this.pick(this.pointerX, this.pointerY)
    const kind: HoverKind = hit ? hit.kind : null
    if (kind === 'light' && hit?.kind === 'light') {
      this.hoverLightIndex = hit.index
      this.hoverGiftId = null
    } else if (kind === 'gift' && hit?.kind === 'gift') {
      this.hoverGiftId = hit.id
      this.hoverLightIndex = -1
    } else {
      this.hoverLightIndex = -1
      this.hoverGiftId = null
    }
    if (kind !== this.hoverKind) {
      this.hoverKind = kind
      this.renderer.domElement.style.cursor = kind ? 'pointer' : ''
      this.callbacks.onHoverChange?.(kind)
    }
  }

  private updateIntro(dt: number) {
    if (!this.introActive) return
    this.introTime += dt
    const progress = THREE.MathUtils.clamp((this.introTime - INTRO_LIGHT_DELAY) / INTRO_LIGHT_DURATION, 0, 1)
    const litCount = Math.round(progress * this.tree.lightCount)
    for (let i = 0; i < litCount; i++) this.tree.setLightTarget(i, true)
    if (!this.starLit && this.introTime >= INTRO_STAR_AT) {
      this.starLit = true
      this.tree.setStarOn(true)
      this.tree.burstStar()
    }
    if (this.introTime >= INTRO_READY_AT) {
      this.introActive = false
    }
  }

  private readonly tick = () => {
    if (this.disposed) return
    this.rafId = requestAnimationFrame(this.tick)
    const rawDelta = this.clock.getDelta()
    const dt = Math.min(rawDelta, 0.05)
    this.time += dt

    // 开场序列按真实时间推进，低帧率设备上也不会被拖长
    this.updateIntro(Math.min(rawDelta, 0.5))
    if (!this.introActive && !this.readyCalled) {
      this.readyCalled = true
      this.callbacks.onReady?.()
    }

    if (this.pointerInside && !this.pointerDown) this.updateHover()

    this.controls.update()

    this.tempVector.copy(this.camera.position).sub(this.controls.target).setY(0)
    if (this.tempVector.lengthSq() > 1e-6) {
      this.tempVector.normalize().multiplyScalar(2.9)
      this.midLight.position.set(this.tempVector.x, 2.6, this.tempVector.z)
    }

    this.atmosphere.update(this.time)
    this.tree.update(this.time, dt, this.hoverLightIndex)
    this.gifts.update(this.time, dt, this.hoverGiftId)

    this.composer.render(dt)
  }
}
