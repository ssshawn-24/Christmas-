import * as THREE from 'three'
import type { Palette } from '@/content/christmas'

export type Atmosphere = {
  group: THREE.Group
  update: (time: number) => void
  setViewport: (height: number, fovDeg: number, pixelRatio: number) => void
  dispose: () => void
}

const SNOW_RANGE = 26
const SNOW_BASE_Y = -2

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uGlow;
  varying vec3 vDir;
  void main() {
    float h = normalize(vDir).y;
    float t = smoothstep(-0.05, 0.75, h);
    vec3 col = mix(uBottom, uTop, t);
    float glow = exp(-pow(max(h, 0.0) * 7.0, 2.0));
    col += uGlow * glow * 0.6;
    gl_FragColor = vec4(col, 1.0);
  }
`

const starVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aPhase) * 1.4) + aPhase * 6.2831);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio;
  }
`

const starFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vTwinkle;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`

const snowVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uRange;
  uniform float uBaseY;
  attribute float aSize;
  attribute float aSpeed;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float y = mod(p.y - uTime * aSpeed, uRange);
    p.y = uBaseY + y;
    p.x += sin(uTime * 0.5 + aSeed * 6.2831) * 0.4;
    p.z += cos(uTime * 0.37 + aSeed * 4.7123) * 0.4;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float dist = max(-mvPosition.z, 0.1);
    gl_PointSize = clamp(aSize * uPixelRatio * uScale / dist, 1.0, 48.0);
    float edgeFade = smoothstep(0.0, 2.0, y) * smoothstep(uRange, uRange - 2.0, y);
    float nearBoost = mix(0.45, 1.0, clamp(1.0 - dist / 26.0, 0.0, 1.0));
    vAlpha = edgeFade * nearBoost * 0.9;
  }
`

const snowFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.08, d) * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`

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

export function buildAtmosphere(palette: Palette, lowPower: boolean): Atmosphere {
  const group = new THREE.Group()
  group.name = 'atmosphere'

  // 夜空：墨绿渐变 + 地平线暖色辉光（静态，不做极光）
  const skyMaterial = new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    uniforms: {
      uTop: { value: new THREE.Color(palette.nightTop) },
      uBottom: { value: new THREE.Color(palette.nightBottom) },
      uGlow: { value: new THREE.Color(palette.horizonGlow) },
    },
    side: THREE.BackSide,
    depthWrite: false,
  })
  const skyGeometry = new THREE.SphereGeometry(180, 32, 24)
  const sky = new THREE.Mesh(skyGeometry, skyMaterial)
  sky.renderOrder = -2
  sky.frustumCulled = false
  group.add(sky)

  // 星空
  const starCount = lowPower ? 320 : 600
  const starRand = mulberry32(20251225)
  const starPositions = new Float32Array(starCount * 3)
  const starSizes = new Float32Array(starCount)
  const starPhases = new Float32Array(starCount)
  for (let i = 0; i < starCount; i++) {
    const theta = starRand() * Math.PI * 2
    const y = 0.03 + starRand() * 0.97
    const ring = Math.sqrt(1 - y * y)
    starPositions[i * 3] = Math.cos(theta) * ring * 150
    starPositions[i * 3 + 1] = y * 150
    starPositions[i * 3 + 2] = Math.sin(theta) * ring * 150
    starSizes[i] = 1.4 + starRand() * 2.2
    starPhases[i] = starRand()
  }
  const starGeometry = new THREE.BufferGeometry()
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  starGeometry.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1))
  starGeometry.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1))
  const starMaterial = new THREE.ShaderMaterial({
    vertexShader: starVertex,
    fragmentShader: starFragment,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uColor: { value: new THREE.Color(palette.warmWhite) },
    },
    transparent: true,
    depthWrite: false,
  })
  const stars = new THREE.Points(starGeometry, starMaterial)
  stars.frustumCulled = false
  stars.renderOrder = -1
  group.add(stars)

  // 飘雪：下落循环在顶点着色器里完成
  const snowCount = lowPower ? 1200 : 3000
  const snowRand = mulberry32(1225)
  const snowPositions = new Float32Array(snowCount * 3)
  const snowSizes = new Float32Array(snowCount)
  const snowSpeeds = new Float32Array(snowCount)
  const snowSeeds = new Float32Array(snowCount)
  for (let i = 0; i < snowCount; i++) {
    snowPositions[i * 3] = (snowRand() - 0.5) * 30
    snowPositions[i * 3 + 1] = snowRand() * SNOW_RANGE
    snowPositions[i * 3 + 2] = (snowRand() - 0.5) * 30
    snowSizes[i] = 0.05 + snowRand() * 0.11
    snowSpeeds[i] = 0.55 + snowRand() * 0.9
    snowSeeds[i] = snowRand()
  }
  const snowGeometry = new THREE.BufferGeometry()
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3))
  snowGeometry.setAttribute('aSize', new THREE.BufferAttribute(snowSizes, 1))
  snowGeometry.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeeds, 1))
  snowGeometry.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 1))
  const snowMaterial = new THREE.ShaderMaterial({
    vertexShader: snowVertex,
    fragmentShader: snowFragment,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uScale: { value: 900 },
      uRange: { value: SNOW_RANGE },
      uBaseY: { value: SNOW_BASE_Y },
      uColor: { value: new THREE.Color(palette.snow) },
    },
    transparent: true,
    depthWrite: false,
  })
  const snow = new THREE.Points(snowGeometry, snowMaterial)
  snow.frustumCulled = false
  group.add(snow)

  // 雪地
  const groundGeometry = new THREE.PlaneGeometry(80, 80, 56, 56)
  groundGeometry.rotateX(-Math.PI / 2)
  const groundPos = groundGeometry.attributes.position
  for (let i = 0; i < groundPos.count; i++) {
    const x = groundPos.getX(i)
    const z = groundPos.getZ(i)
    const r = Math.hypot(x, z)
    const flatten = THREE.MathUtils.smoothstep(r, 3.2, 7.0)
    const bump = Math.sin(x * 0.8) * Math.cos(z * 0.7) * 0.2 + Math.sin(x * 2.1 + 1.3) * Math.sin(z * 1.9) * 0.06
    groundPos.setY(i, bump * flatten)
  }
  groundGeometry.computeVertexNormals()
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: palette.snow,
    roughness: 0.92,
    metalness: 0,
  })
  const ground = new THREE.Mesh(groundGeometry, groundMaterial)
  group.add(ground)

  return {
    group,
    update(time: number) {
      starMaterial.uniforms.uTime.value = time
      snowMaterial.uniforms.uTime.value = time
    },
    setViewport(height: number, fovDeg: number, pixelRatio: number) {
      const fovRad = THREE.MathUtils.degToRad(fovDeg)
      starMaterial.uniforms.uPixelRatio.value = pixelRatio
      snowMaterial.uniforms.uPixelRatio.value = pixelRatio
      snowMaterial.uniforms.uScale.value = (height * 0.5) / Math.tan(fovRad / 2)
    },
    dispose() {
      skyGeometry.dispose()
      skyMaterial.dispose()
      starGeometry.dispose()
      starMaterial.dispose()
      snowGeometry.dispose()
      snowMaterial.dispose()
      groundGeometry.dispose()
      groundMaterial.dispose()
    },
  }
}
