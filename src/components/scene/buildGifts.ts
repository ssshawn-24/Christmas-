import * as THREE from 'three'
import type { Gift, Palette } from '@/content/christmas'

const BEAM_COLOR = '#ffd9a0'
const OPEN_ANGLE = -THREE.MathUtils.degToRad(110)
const BEAM_HEIGHT = 2.6
const SPARK_COUNT = 20

export type GiftItem = {
  id: string
  root: THREE.Group
  hit: THREE.Mesh
  opened: boolean
  progress: number
  hover: number
}

type GiftParts = {
  lidPivot: THREE.Group
  boxMaterial: THREE.MeshStandardMaterial
  glow: THREE.Mesh
  glowMaterial: THREE.MeshBasicMaterial
  beam: THREE.Mesh
  beamMaterial: THREE.MeshBasicMaterial
  sparks: THREE.Points
  sparkMaterial: THREE.PointsMaterial
  sparkGeometry: THREE.BufferGeometry
  sparkPositions: Float32Array
  sparkSeeds: Float32Array
  height: number
}

type InternalGiftItem = GiftItem & { parts: GiftParts }

export type Gifts = {
  group: THREE.Group
  items: GiftItem[]
  pickables: THREE.Object3D[]
  setOpen: (id: string, open: boolean) => void
  isOpen: (id: string) => boolean
  closeAll: () => void
  update: (time: number, dt: number, hoverId: string | null) => void
  dispose: () => void
}

function easeOutBack(x: number): number {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildGifts(gifts: Gift[], palette: Palette): Gifts {
  const group = new THREE.Group()
  group.name = 'gifts'

  const disposables: { dispose: () => void }[] = []
  const items: InternalGiftItem[] = []
  const sparkColor = new THREE.Color(palette.gold).multiplyScalar(2)
  const glowColor = new THREE.Color(BEAM_COLOR).multiplyScalar(1.2)
  const rand = mulberry32(3131)

  const count = gifts.length
  gifts.forEach((gift, index) => {
    const spread = count > 1 ? index / (count - 1) : 0.5
    const angle = THREE.MathUtils.lerp(-1.15, 1.15, spread)
    const radius = 2.55 + (index % 2) * 0.5
    const w = 0.72 + ((index * 37) % 5) * 0.07
    const d = 0.72 + ((index * 53) % 4) * 0.08
    const h = 0.5 + ((index * 29) % 4) * 0.07
    const lidH = 0.14

    const root = new THREE.Group()
    root.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius)
    root.rotation.y = angle

    const boxMaterial = new THREE.MeshStandardMaterial({
      color: gift.box,
      roughness: 0.6,
      metalness: 0.1,
      emissive: BEAM_COLOR,
      emissiveIntensity: 0,
    })
    const ribbonMaterial = new THREE.MeshStandardMaterial({
      color: gift.ribbon,
      roughness: 0.35,
      metalness: 0.5,
    })
    disposables.push(boxMaterial, ribbonMaterial)

    const bodyGeometry = new THREE.BoxGeometry(w, h, d)
    const body = new THREE.Mesh(bodyGeometry, boxMaterial)
    body.position.y = h / 2
    root.add(body)
    disposables.push(bodyGeometry)

    const ribbonA = new THREE.BoxGeometry(w + 0.02, h + 0.01, d * 0.18)
    const ribbonB = new THREE.BoxGeometry(w * 0.18, h + 0.01, d + 0.02)
    const ribbonAMesh = new THREE.Mesh(ribbonA, ribbonMaterial)
    const ribbonBMesh = new THREE.Mesh(ribbonB, ribbonMaterial)
    ribbonAMesh.position.y = h / 2
    ribbonBMesh.position.y = h / 2
    root.add(ribbonAMesh, ribbonBMesh)
    disposables.push(ribbonA, ribbonB)

    // 盒盖：枢轴在后上边缘，绕 X 轴向后翻开
    const lidPivot = new THREE.Group()
    lidPivot.position.set(0, h, -d / 2)
    root.add(lidPivot)

    const lidGeometry = new THREE.BoxGeometry(w * 1.06, lidH, d * 1.06)
    const lid = new THREE.Mesh(lidGeometry, boxMaterial)
    lid.position.set(0, lidH / 2, d / 2)
    lidPivot.add(lid)
    const lidRibbonA = new THREE.BoxGeometry(w * 1.06 + 0.02, lidH + 0.01, d * 0.19)
    const lidRibbonB = new THREE.BoxGeometry(w * 0.19, lidH + 0.01, d * 1.06 + 0.02)
    const lidRibbonAMesh = new THREE.Mesh(lidRibbonA, ribbonMaterial)
    const lidRibbonBMesh = new THREE.Mesh(lidRibbonB, ribbonMaterial)
    lidRibbonAMesh.position.set(0, lidH / 2, d / 2)
    lidRibbonBMesh.position.set(0, lidH / 2, d / 2)
    lidPivot.add(lidRibbonAMesh, lidRibbonBMesh)
    disposables.push(lidGeometry, lidRibbonA, lidRibbonB)

    // 蝴蝶结
    const bowGeometry = new THREE.SphereGeometry(0.09, 12, 10)
    const knot = new THREE.Mesh(bowGeometry, ribbonMaterial)
    knot.position.set(0, lidH + 0.05, d / 2)
    const loopLeft = new THREE.Mesh(bowGeometry, ribbonMaterial)
    loopLeft.position.set(-0.11, lidH + 0.06, d / 2)
    loopLeft.scale.set(1.5, 0.6, 0.7)
    loopLeft.rotation.z = 0.35
    const loopRight = new THREE.Mesh(bowGeometry, ribbonMaterial)
    loopRight.position.set(0.11, lidH + 0.06, d / 2)
    loopRight.scale.set(1.5, 0.6, 0.7)
    loopRight.rotation.z = -0.35
    lidPivot.add(knot, loopLeft, loopRight)
    disposables.push(bowGeometry)

    // 盒内暖光
    const glowGeometry = new THREE.SphereGeometry(Math.min(w, d) * 0.28, 16, 12)
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
    const glow = new THREE.Mesh(glowGeometry, glowMaterial)
    glow.position.y = h - 0.02
    glow.visible = false
    root.add(glow)
    disposables.push(glowGeometry, glowMaterial)

    // 暖金色光柱
    const beamGeometry = new THREE.CylinderGeometry(0.06, Math.min(w, d) * 0.4, BEAM_HEIGHT, 24, 1, true)
    beamGeometry.translate(0, BEAM_HEIGHT / 2, 0)
    const beamMaterial = new THREE.MeshBasicMaterial({
      color: BEAM_COLOR,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
    const beam = new THREE.Mesh(beamGeometry, beamMaterial)
    beam.position.y = h
    beam.scale.y = 0.001
    beam.visible = false
    root.add(beam)
    disposables.push(beamGeometry, beamMaterial)

    // 向上飘的金色粒子
    const sparkSeeds = new Float32Array(SPARK_COUNT)
    const sparkPositions = new Float32Array(SPARK_COUNT * 3)
    for (let i = 0; i < SPARK_COUNT; i++) sparkSeeds[i] = rand()
    const sparkGeometry = new THREE.BufferGeometry()
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
    const sparkMaterial = new THREE.PointsMaterial({
      size: 0.07,
      color: sparkColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    const sparks = new THREE.Points(sparkGeometry, sparkMaterial)
    sparks.visible = false
    sparks.frustumCulled = false
    root.add(sparks)
    disposables.push(sparkGeometry, sparkMaterial)

    // 不可见的拾取盒，比盒子略大，方便点击
    const hitGeometry = new THREE.BoxGeometry(w * 1.2, h + 0.35, d * 1.2)
    const hitMaterial = new THREE.MeshBasicMaterial({ visible: false })
    const hit = new THREE.Mesh(hitGeometry, hitMaterial)
    hit.position.y = (h + 0.35) / 2
    hit.userData.giftId = gift.id
    root.add(hit)
    disposables.push(hitGeometry, hitMaterial)

    group.add(root)

    items.push({
      id: gift.id,
      root,
      hit,
      opened: false,
      progress: 0,
      hover: 0,
      parts: {
        lidPivot,
        boxMaterial,
        glow,
        glowMaterial,
        beam,
        beamMaterial,
        sparks,
        sparkMaterial,
        sparkGeometry,
        sparkPositions,
        sparkSeeds,
        height: h,
      },
    })
  })

  return {
    group,
    items,
    pickables: items.map((item) => item.hit),
    setOpen(id: string, open: boolean) {
      const item = items.find((entry) => entry.id === id)
      if (item) item.opened = open
    },
    isOpen(id: string) {
      return items.find((entry) => entry.id === id)?.opened ?? false
    },
    closeAll() {
      for (const item of items) item.opened = false
    },
    update(time: number, dt: number, hoverId: string | null) {
      for (const item of items) {
        const parts = item.parts
        const target = item.opened ? 1 : 0
        item.progress += (target - item.progress) * (1 - Math.exp(-dt * 6))
        if (Math.abs(target - item.progress) < 0.001) item.progress = target
        item.hover += ((hoverId === item.id ? 1 : 0) - item.hover) * (1 - Math.exp(-dt * 12))

        const p = item.progress
        const eased = p <= 0 ? 0 : easeOutBack(Math.min(p, 1))
        parts.lidPivot.rotation.x = OPEN_ANGLE * eased
        parts.boxMaterial.emissiveIntensity = 0.16 * p
        item.root.scale.setScalar(1 + item.hover * 0.06)

        const active = p > 0.01
        parts.glow.visible = active
        parts.beam.visible = active
        parts.sparks.visible = active
        if (!active) continue

        parts.glowMaterial.opacity = p * 0.9
        parts.beam.scale.y = Math.max(0.001, p)
        parts.beamMaterial.opacity = 0.14 * p
        parts.sparkMaterial.opacity = p * 0.9
        for (let i = 0; i < SPARK_COUNT; i++) {
          const seed = parts.sparkSeeds[i]
          const t = (time * 0.45 + seed) % 1
          const a = seed * 6.2831 + time * 0.8
          const r = 0.06 + t * 0.24
          parts.sparkPositions[i * 3] = Math.cos(a) * r
          parts.sparkPositions[i * 3 + 1] = parts.height + t * 2.4
          parts.sparkPositions[i * 3 + 2] = Math.sin(a) * r
        }
        parts.sparkGeometry.attributes.position.needsUpdate = true
      }
    },
    dispose() {
      for (const item of disposables) item.dispose()
    },
  }
}
