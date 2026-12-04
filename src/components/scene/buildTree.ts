import * as THREE from 'three'
import type { Palette } from '@/content/christmas'

type Layer = { radius: number; height: number; base: number }

const LAYERS: Layer[] = [
  { radius: 1.9, height: 1.6, base: 0.6 },
  { radius: 1.55, height: 1.45, base: 1.25 },
  { radius: 1.2, height: 1.3, base: 1.9 },
  { radius: 0.85, height: 1.15, base: 2.5 },
  { radius: 0.5, height: 1.0, base: 3.05 },
]

export const STAR_Y = 4.32

const LIGHT_TURNS = 5.5
const LIGHT_BOTTOM = 0.72
const LIGHT_TOP = 3.9
const BURST_COUNT = 48

export type Tree = {
  group: THREE.Group
  lights: THREE.InstancedMesh
  lightCount: number
  lightPositions: THREE.Vector3[]
  setLightTarget: (index: number, on: boolean) => void
  setAllLightTargets: (on: boolean) => void
  pulseLight: (index: number) => void
  setStarOn: (on: boolean) => void
  burstStar: () => void
  update: (time: number, dt: number, hoverIndex: number) => void
  dispose: () => void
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

/** 树冠在高度 y 处的外轮廓半径 */
function envelopeRadius(y: number): number {
  let r = 0
  for (const layer of LAYERS) {
    if (y >= layer.base && y <= layer.base + layer.height) {
      r = Math.max(r, layer.radius * (1 - (y - layer.base) / layer.height))
    }
  }
  return r
}

export function buildTree(palette: Palette, lowPower: boolean, reducedMotion: boolean): Tree {
  const group = new THREE.Group()
  group.name = 'tree'

  const disposables: { dispose: () => void }[] = []
  const cMain = new THREE.Color(palette.tree)
  const cDark = new THREE.Color(palette.treeDark)
  const cSnow = new THREE.Color(palette.snow)

  // 树干
  const trunkGeometry = new THREE.CylinderGeometry(0.2, 0.28, 0.75, 12)
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: palette.trunk, roughness: 0.9, metalness: 0 })
  const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial)
  trunk.position.y = 0.375
  group.add(trunk)
  disposables.push(trunkGeometry, trunkMaterial)

  // 树冠：5 层圆锥，边缘做锯齿下垂并带积雪
  const foliageMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.85,
    metalness: 0.05,
  })
  disposables.push(foliageMaterial)

  LAYERS.forEach((layer, index) => {
    const geometry = new THREE.ConeGeometry(layer.radius, layer.height, 22, 4)
    const pos = geometry.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const color = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const y = pos.getY(i)
      const z = pos.getZ(i)
      const t = (y + layer.height / 2) / layer.height
      const r = Math.hypot(x, z)
      const angle = Math.atan2(z, x)
      const jag = Math.sin(angle * 11 + index * 1.7) * 0.5 + 0.5
      let nx = x
      let ny = y
      let nz = z
      if (r > 1e-4) {
        const radial = 1 + (jag - 0.5) * 0.16 * (1 - t)
        nx = x * radial
        nz = z * radial
        if (t < 0.02) ny = y - jag * 0.16
      }
      pos.setXYZ(i, nx, ny, nz)

      color.copy(cDark).lerp(cMain, 0.25 + 0.75 * t)
      if (t < 0.05 && r > layer.radius * 0.6) color.lerp(cSnow, 0.3 + jag * 0.4)
      colors[i * 3] = color.r
      colors[i * 3 + 1] = color.g
      colors[i * 3 + 2] = color.b
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, foliageMaterial)
    mesh.position.y = layer.base + layer.height / 2
    group.add(mesh)
    disposables.push(geometry)
  })

  // 装饰球：圣诞红 / 亮金 / 暖白 ≈ 5:3:2
  const ornamentCount = lowPower ? 26 : 46
  const ornamentRand = mulberry32(777)
  const ornamentGeometry = new THREE.SphereGeometry(0.085, 16, 12)
  const ornamentMaterial = new THREE.MeshStandardMaterial({ metalness: 0.6, roughness: 0.35 })
  const ornaments = new THREE.InstancedMesh(ornamentGeometry, ornamentMaterial, ornamentCount)
  const matrix = new THREE.Matrix4()
  const quaternion = new THREE.Quaternion()
  const scale = new THREE.Vector3(1, 1, 1)
  const color = new THREE.Color()
  const ornamentColors = palette.ornamentColors.map((hex) => new THREE.Color(hex))
  for (let i = 0; i < ornamentCount; i++) {
    const y = 0.85 + ornamentRand() * 2.85
    const angle = ornamentRand() * Math.PI * 2
    const r = envelopeRadius(y) * 0.93
    matrix.makeTranslation(Math.cos(angle) * r, y, Math.sin(angle) * r)
    ornaments.setMatrixAt(i, matrix)
    const pick = ornamentRand()
    const chosen = pick < 0.5 ? ornamentColors[0] : pick < 0.8 ? ornamentColors[1] : ornamentColors[2]
    ornaments.setColorAt(i, color.copy(chosen))
  }
  ornaments.instanceMatrix.needsUpdate = true
  if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true
  group.add(ornaments)
  disposables.push(ornamentGeometry, ornamentMaterial)

  // 彩灯：沿螺旋线分布的实例化小球
  const lightCount = lowPower ? 80 : 140
  const lightRand = mulberry32(4242)
  const lightGeometry = new THREE.SphereGeometry(0.055, 12, 10)
  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const lights = new THREE.InstancedMesh(lightGeometry, lightMaterial, lightCount)
  lights.frustumCulled = false
  const lightPositions: THREE.Vector3[] = []
  const lightBaseColors: THREE.Color[] = []
  const lightBoost = new Float32Array(lightCount)
  const lightPhases = new Float32Array(lightCount)
  const lightLevel = new Float32Array(lightCount)
  const lightTarget = new Float32Array(lightCount)
  const lightPulse = new Float32Array(lightCount)
  const lightColors = palette.lightColors.map((hex) => new THREE.Color(hex))
  for (let i = 0; i < lightCount; i++) {
    const t = i / (lightCount - 1)
    const y = THREE.MathUtils.lerp(LIGHT_BOTTOM, LIGHT_TOP, t)
    const r = envelopeRadius(y) * 0.98 + 0.05
    const angle = t * LIGHT_TURNS * Math.PI * 2 + (lightRand() - 0.5) * 0.12
    lightPositions.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r))
    const base = lightColors[i % lightColors.length].clone()
    lightBaseColors.push(base)
    // 饱和色（尤其红）亮度低，按亮度归一化，保证四种灯都能产生辉光且保留色相
    const luminance = 0.2126 * base.r + 0.7152 * base.g + 0.0722 * base.b
    lightBoost[i] = THREE.MathUtils.clamp(0.62 / Math.max(luminance, 0.01), 1, 3)
    lightPhases[i] = lightRand()
    matrix.makeTranslation(lightPositions[i].x, lightPositions[i].y, lightPositions[i].z)
    lights.setMatrixAt(i, matrix)
    lights.setColorAt(i, color.copy(lightBaseColors[i]).multiplyScalar(0.06))
  }
  lights.instanceMatrix.needsUpdate = true
  if (lights.instanceColor) lights.instanceColor.needsUpdate = true
  group.add(lights)
  disposables.push(lightGeometry, lightMaterial)

  // 树顶星
  const starShape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2
    const r = i % 2 === 0 ? 0.36 : 0.16
    const x = Math.cos(angle) * r
    const y = Math.sin(angle) * r
    if (i === 0) starShape.moveTo(x, y)
    else starShape.lineTo(x, y)
  }
  starShape.closePath()
  const starGeometry = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  })
  starGeometry.center()
  const starMaterial = new THREE.MeshStandardMaterial({
    color: palette.gold,
    emissive: palette.gold,
    emissiveIntensity: 0,
    metalness: 0.3,
    roughness: 0.35,
  })
  const starGroup = new THREE.Group()
  starGroup.position.y = STAR_Y
  const star = new THREE.Mesh(starGeometry, starMaterial)
  starGroup.add(star)
  const starLight = new THREE.PointLight('#ffd9a0', 0, 18, 2)
  starLight.position.set(0, 0.1, 0)
  starGroup.add(starLight)
  group.add(starGroup)
  disposables.push(starGeometry, starMaterial)

  // 树顶星迸发的金色星芒
  const burstRand = mulberry32(99)
  const burstDirections: THREE.Vector3[] = []
  const burstPositions = new Float32Array(BURST_COUNT * 3)
  for (let i = 0; i < BURST_COUNT; i++) {
    const theta = burstRand() * Math.PI * 2
    const phi = Math.acos(2 * burstRand() - 1)
    burstDirections.push(
      new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)),
    )
  }
  const burstGeometry = new THREE.BufferGeometry()
  burstGeometry.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3))
  const burstMaterial = new THREE.PointsMaterial({
    size: 0.11,
    color: new THREE.Color(palette.gold).multiplyScalar(2.2),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const burst = new THREE.Points(burstGeometry, burstMaterial)
  burst.visible = false
  burst.frustumCulled = false
  starGroup.add(burst)
  disposables.push(burstGeometry, burstMaterial)

  let hoverAmount = 0
  let starLevel = 0
  let starTarget = 0
  let burstProgress = -1
  const tempColor = new THREE.Color()
  const tempMatrix = new THREE.Matrix4()
  const tempScale = new THREE.Vector3()

  return {
    group,
    lights,
    lightCount,
    lightPositions,
    setLightTarget(index: number, on: boolean) {
      if (index >= 0 && index < lightCount) lightTarget[index] = on ? 1 : 0
    },
    setAllLightTargets(on: boolean) {
      const value = on ? 1 : 0
      for (let i = 0; i < lightCount; i++) lightTarget[i] = value
    },
    pulseLight(index: number) {
      if (index >= 0 && index < lightCount) lightPulse[index] = 1
    },
    setStarOn(on: boolean) {
      starTarget = on ? 1 : 0
    },
    burstStar() {
      burstProgress = 0
      burst.visible = true
    },
    update(time: number, dt: number, hoverIndex: number) {
      const ease = 1 - Math.exp(-dt * 7)
      hoverAmount += ((hoverIndex >= 0 ? 1 : 0) - hoverAmount) * (1 - Math.exp(-dt * 12))
      for (let i = 0; i < lightCount; i++) {
        lightLevel[i] += (lightTarget[i] - lightLevel[i]) * ease
        lightPulse[i] = Math.max(0, lightPulse[i] - dt * 1.6)
        const twinkle = reducedMotion ? 1 : 0.78 + 0.22 * Math.sin(time * (1.4 + lightPhases[i] * 0.8) + lightPhases[i] * 6.2831)
        const hovered = i === hoverIndex ? hoverAmount : 0
        const brightness = 0.06 + lightLevel[i] * lightBoost[i] * twinkle + lightPulse[i] * 1.2
        lights.setColorAt(i, tempColor.copy(lightBaseColors[i]).multiplyScalar(brightness * (1 + hovered * 0.5)))
        const s = 1 + hovered * 0.8 + lightPulse[i] * 0.4
        tempScale.set(s, s, s)
        tempMatrix.compose(lightPositions[i], quaternion, tempScale)
        lights.setMatrixAt(i, tempMatrix)
      }
      if (lights.instanceColor) lights.instanceColor.needsUpdate = true
      lights.instanceMatrix.needsUpdate = true

      starLevel += (starTarget - starLevel) * (1 - Math.exp(-dt * 4))
      starMaterial.emissiveIntensity = starLevel * 1.2
      starLight.intensity = starLevel * 10
      if (!reducedMotion) {
        star.rotation.y = time * 0.6
        starGroup.position.y = STAR_Y + Math.sin(time * 1.3) * 0.035
      }

      if (burstProgress >= 0) {
        burstProgress += dt / 1.3
        if (burstProgress >= 1) {
          burstProgress = -1
          burst.visible = false
          burstMaterial.opacity = 0
        } else {
          const eased = 1 - Math.pow(1 - burstProgress, 3)
          for (let i = 0; i < BURST_COUNT; i++) {
            const dir = burstDirections[i]
            const dist = 0.25 + eased * 1.7
            burstPositions[i * 3] = dir.x * dist
            burstPositions[i * 3 + 1] = dir.y * dist
            burstPositions[i * 3 + 2] = dir.z * dist
          }
          burstGeometry.attributes.position.needsUpdate = true
          burstMaterial.opacity = 1 - burstProgress
        }
      }
    },
    dispose() {
      for (const item of disposables) item.dispose()
      ornaments.dispose()
      lights.dispose()
    },
  }
}
