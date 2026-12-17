// 3D 직장냥이 — 외부 모델 파일 없이 코드로 만든 three.js 캐릭터.
// 투명 캔버스에 그린 뒤 2D 무대 캔버스에 합성하므로 영상 저장·자막·BGM 은 2D 캐릭터와 똑같이 동작한다.
// 좌표: SVG 100px = 1 단위, 발바닥이 원점, +z 가 화면 앞쪽. (three.js 가 무거워서 필요할 때만 import 한다)
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const W = 720
const H = 940
const FOV = 26
const LOOK_Y = 2.45

const C = { line: '#262A35', fur: '#AEB8CA', stripe: '#6F7A8F', suit: '#2C3F66', pants: '#1E2A45', white: '#FFFFFF', pink: '#FF86A0', red: '#D81E35' }

// 머리(타원체)와 주둥이(타원체) — 얼굴 부품은 모두 이 표면 위에 얹는다. 머리 중심 기준 좌표.
const HEAD = { a: 1.16, b: 0.97, c: 0.98 }
const MUZZLE = { y: -0.4, z: 0.66, a: 0.52, b: 0.33, c: 0.46 }

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o })

const ellipsoidZ = (x, y, e, cy = 0, cz = 0) => {
  const k = 1 - (x / e.a) ** 2 - ((y - cy) / e.b) ** 2
  return k > 0 ? cz + e.c * Math.sqrt(k) : -Infinity
}
/** 얼굴 표면의 앞쪽 깊이. jaw = 입을 벌린 만큼 턱이 내려간 정도 */
const faceZ = (x, y, jaw = 0) =>
  Math.max(ellipsoidZ(x, y, HEAD), ellipsoidZ(x, y, { ...MUZZLE, b: MUZZLE.b + jaw }, MUZZLE.y - jaw, MUZZLE.z), 0.05)

/** 얼굴 표면을 따라가는 굵은 선 (줄무늬·눈썹·입) */
function surfaceLine(points, radius, material, lift = 0) {
  const flat = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)))
  const pts = flat.getPoints(14).map((p) => new THREE.Vector3(p.x, p.y, faceZ(p.x, p.y) + lift))
  const curve = new THREE.CatmullRomCurve3(pts)
  const g = new THREE.Group()
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, radius, 8), material))
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), material)
    cap.position.copy(p)
    g.add(cap)
  }
  return g
}

/** 정장 몸통 텍스처: 셔츠 V존·라펠·단추·사원증 줄 (가운데가 정면) */
function suitTexture() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 1024
  const x = c.getContext('2d')
  const poly = (pts, color) => {
    x.fillStyle = color
    x.beginPath()
    pts.forEach(([px, py], i) => (i ? x.lineTo(1024 + px, py) : x.moveTo(1024 + px, py)))
    x.closePath()
    x.fill()
  }
  x.fillStyle = C.suit
  x.fillRect(0, 0, 2048, 1024)
  poly([[-250, 0], [250, 0], [0, 640]], C.white)
  for (const s of [-1, 1]) {
    poly([[s * 250, 0], [s * 400, 0], [s * 330, 250], [s * 235, 270], [s * 250, 330], [0, 700], [0, 600]], '#3E5588')
  }
  x.strokeStyle = '#1B2742'
  x.lineWidth = 8
  x.beginPath()
  x.moveTo(1024, 690)
  x.lineTo(1024, 1024)
  x.stroke()
  x.fillStyle = '#141C30'
  for (const y of [770, 890]) {
    x.beginPath()
    x.arc(1054, y, 17, 0, Math.PI * 2)
    x.fill()
  }
  x.strokeStyle = '#4DA3FF'
  x.lineWidth = 20
  x.beginPath()
  x.moveTo(1024 - 235, 0)
  x.quadraticCurveTo(1024 + 60, 380, 1024 + 215, 520)
  x.moveTo(1024 + 235, 0)
  x.quadraticCurveTo(1024 + 285, 300, 1024 + 215, 520)
  x.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** 입 안쪽 텍스처: 윗니와 혀 */
function mouthTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = '#5E1526'
  x.fillRect(0, 0, 256, 256)
  x.fillStyle = '#FF6F8B'
  x.beginPath()
  x.ellipse(128, 235, 80, 85, 0, 0, Math.PI * 2)
  x.fill()
  x.fillStyle = '#fff'
  x.fillRect(26, 0, 204, 46)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** 크기를 매 프레임 바꿀 수 있는 D 자 모양 입 (얼굴 곡면에 붙는다) */
function createMouth() {
  const RINGS = 6
  const SEG = 36
  const shape = Array.from({ length: SEG }, (_, i) => {
    const a = (i / SEG) * Math.PI * 2
    const px = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.75
    const s = Math.sin(a)
    return [px, s > 0 ? -0.5 + 0.5 * s ** 0.35 : -0.5 + 0.5 * s] // 위는 납작, 아래는 둥글게 (y: -1~0)
  })
  const uv = []
  const index = []
  for (let r = 0; r <= RINGS; r++)
    for (let i = 0; i < SEG; i++) {
      const k = r / RINGS
      uv.push(0.5 + shape[i][0] * k * 0.5, 0.5 + (shape[i][1] + 0.5) * k)
      if (r < RINGS) {
        const a = r * SEG + i
        const b = r * SEG + ((i + 1) % SEG)
        index.push(a, a + SEG, b, b, a + SEG, b + SEG)
      }
    }
  const build = (material) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RINGS + 1) * SEG * 3), 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    const m = new THREE.Mesh(g, material)
    m.frustumCulled = false
    return m
  }
  const rim = build(new THREE.MeshBasicMaterial({ color: C.line, side: THREE.DoubleSide }))
  const inner = build(new THREE.MeshBasicMaterial({ map: mouthTexture(), side: THREE.DoubleSide }))
  const fill = (mesh, w, h, pad, jaw, lift) => {
    const p = mesh.geometry.attributes.position
    let n = 0
    for (let r = 0; r <= RINGS; r++)
      for (let i = 0; i < SEG; i++) {
        const k = r / RINGS
        const x = shape[i][0] * k * (w + pad)
        const y = -0.42 - h / 2 + (shape[i][1] + 0.5) * k * (h + pad * 2)
        p.setXYZ(n++, x, y, faceZ(x, y, jaw) + lift)
      }
    p.needsUpdate = true
  }
  const group = new THREE.Group()
  group.add(rim, inner)
  return {
    group,
    set(open, jaw) {
      const w = 0.15 + open * 0.13
      const h = 0.08 + open * 0.36
      fill(rim, w, h, 0.035, jaw, 0.012)
      fill(inner, w, h, 0, jaw, 0.022)
    },
  }
}

function buildCat() {
  const fur = mat(C.fur, { roughness: 0.75 })
  const stripe = mat(C.stripe, { roughness: 0.8 })
  const line = mat(C.line, { roughness: 0.5 })
  const suit = mat(C.suit, { roughness: 0.7 })
  const white = mat(C.white, { roughness: 0.45 })
  const sphere = new THREE.SphereGeometry(1, 40, 28)
  const add = (parent, geo, material, pos = [0, 0, 0], scale = null, rot = null) => {
    const m = new THREE.Mesh(geo, material)
    m.position.set(...pos)
    if (scale) m.scale.set(...scale)
    if (rot) m.rotation.set(...rot)
    parent.add(m)
    return m
  }

  const root = new THREE.Group() // 화면상 이동·기울기·늘어남
  const spin = new THREE.Group() // 좌우로 몸 돌리기
  root.add(spin)

  /* 다리 · 구두 */
  const shoe = mat('#15151C', { roughness: 0.22 })
  const pants = mat(C.pants, { roughness: 0.75 })
  for (const s of [-1, 1]) {
    add(spin, new THREE.CapsuleGeometry(0.25, 0.35, 6, 20), pants, [s * 0.34, 0.45, 0])
    add(spin, sphere, shoe, [s * 0.36, 0.16, 0.14], [0.31, 0.17, 0.44])
  }

  /* 몸통 */
  const profile = new THREE.CatmullRomCurve3(
    [[0.0, 0.42], [0.55, 0.42], [0.8, 0.55], [0.82, 0.85], [0.72, 1.25], [0.56, 1.6], [0.4, 1.82], [0.2, 1.95]].map(([r, y]) => new THREE.Vector3(r, y, 0)),
  )
  const pts = profile.getSpacedPoints(40).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y))
  add(spin, new THREE.LatheGeometry(pts, 64, Math.PI), mat('#ffffff', { map: suitTexture(), roughness: 0.7 }), [0, 0, 0], [1, 1, 0.86])

  /* 넥타이 */
  const tie = new THREE.Group()
  const red = mat(C.red, { roughness: 0.4 })
  const blade = new THREE.Shape()
  blade.moveTo(-0.06, 0)
  blade.lineTo(0.06, 0)
  blade.lineTo(0.13, -0.52)
  blade.lineTo(0, -0.68)
  blade.lineTo(-0.13, -0.52)
  blade.closePath()
  const bevel = { depth: 0.03, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 }
  add(tie, new THREE.ExtrudeGeometry(blade, bevel), red, [0, -0.06, 0])
  add(tie, new RoundedBoxGeometry(0.2, 0.17, 0.13, 3, 0.05), red, [0, -0.03, 0.03])
  tie.position.set(0, 1.72, 0.44)
  tie.rotation.x = -0.36
  spin.add(tie)

  /* 사원증 */
  const badge = new THREE.Group()
  add(badge, new RoundedBoxGeometry(0.32, 0.42, 0.04, 3, 0.02), white)
  add(badge, new RoundedBoxGeometry(0.2, 0.17, 0.02, 2, 0.01), mat('#9CCBFF'), [0, 0.06, 0.022])
  add(badge, new RoundedBoxGeometry(0.2, 0.03, 0.02, 2, 0.01), mat('#8A94A8'), [0, -0.09, 0.022])
  add(badge, new RoundedBoxGeometry(0.13, 0.03, 0.02, 2, 0.01), mat('#8A94A8'), [-0.035, -0.145, 0.022])
  badge.position.set(0.4, 0.87, 0.65)
  badge.rotation.set(-0.08, 0.5, 0)
  spin.add(badge)

  /* 꼬리 */
  const tail = new THREE.Group()
  const tailCurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.45, -0.05, -0.15], [0.72, 0.28, -0.2], [0.66, 0.75, -0.15], [0.86, 1.12, -0.1]].map((p) => new THREE.Vector3(...p)))
  add(tail, new THREE.TubeGeometry(tailCurve, 40, 0.115, 14), fur)
  add(tail, sphere, stripe, [0.86, 1.12, -0.1], [0.13, 0.13, 0.13])
  for (const u of [0.55, 0.7, 0.85]) {
    const ring = add(tail, new THREE.TorusGeometry(0.1, 0.03, 8, 24), stripe, tailCurve.getPointAt(u).toArray())
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tailCurve.getTangentAt(u))
  }
  tail.position.set(0.5, 0.65, -0.45)
  spin.add(tail)

  /* 팔 (어깨가 회전축) */
  const makeArm = (s) => {
    const arm = new THREE.Group()
    const inner = new THREE.Group()
    inner.rotation.z = s * 0.3
    arm.add(inner)
    add(inner, new THREE.CapsuleGeometry(0.185, 0.6, 8, 20), suit, [0, -0.36, 0])
    add(inner, new THREE.CylinderGeometry(0.175, 0.175, 0.1, 24), white, [0, -0.8, 0])
    add(inner, sphere, fur, [0, -0.95, 0.02], [0.2, 0.19, 0.2])
    arm.position.set(s * 0.56, 1.56, 0.06)
    spin.add(arm)
    return { arm, inner }
  }
  const L = makeArm(-1)
  const R = makeArm(1)

  /* 커피 */
  const cup = new THREE.Group()
  add(cup, new THREE.CylinderGeometry(0.2, 0.155, 0.5, 28), white)
  add(cup, new THREE.CylinderGeometry(0.193, 0.172, 0.2, 28), mat('#C08350', { roughness: 0.85 }), [0, -0.02, 0], [1.03, 1, 1.03])
  add(cup, new THREE.CylinderGeometry(0.2, 0.22, 0.08, 28), mat('#4A2E20', { roughness: 0.35 }), [0, 0.28, 0])
  cup.position.set(0.02, -0.87, 0.3)
  cup.rotation.z = -0.3
  R.inner.add(cup)

  /* 머리 (목이 회전축) */
  const neck = new THREE.Group()
  neck.position.set(0, 1.84, 0)
  spin.add(neck)
  const head = new THREE.Group()
  head.position.y = 0.98
  neck.add(head)
  add(head, new THREE.SphereGeometry(1, 64, 48), fur, [0, 0, 0], [HEAD.a, HEAD.b, HEAD.c])
  const muzzle = add(head, sphere, mat('#F6F7FA', { roughness: 0.7 }), [0, MUZZLE.y, MUZZLE.z], [MUZZLE.a, MUZZLE.b, MUZZLE.c])

  // 귀
  const earShape = (w, h, r) => {
    const g = new THREE.Shape()
    g.moveTo(-w, 0)
    g.quadraticCurveTo(-w * 0.75, h * 0.6, -r, h - r)
    g.quadraticCurveTo(0, h + r * 0.4, r, h - r)
    g.quadraticCurveTo(w * 0.75, h * 0.6, w, 0)
    g.closePath()
    return g
  }
  const earBevel = { depth: 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 6, curveSegments: 16 }
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.Group()
    add(ear, new THREE.ExtrudeGeometry(earShape(0.36, 0.8, 0.08), earBevel), fur, [0, 0, -0.06])
    add(ear, new THREE.ExtrudeGeometry(earShape(0.22, 0.5, 0.06), { ...earBevel, depth: 0.02, bevelSize: 0.03, bevelThickness: 0.03 }), mat(C.pink, { roughness: 0.7 }), [0, 0.1, 0.13])
    ear.position.set(s * 0.64, 0.62, 0.02)
    ear.rotation.set(-0.08, s * 0.25, -s * 0.36)
    head.add(ear)
    return ear
  })

  // 줄무늬
  for (const p of [[[-0.17, 0.88], [-0.13, 0.6]], [[0, 0.9], [0, 0.58]], [[0.17, 0.88], [0.13, 0.6]], [[-1.1, 0.06], [-0.9, 0.02]], [[-1.07, -0.16], [-0.88, -0.15]], [[1.1, 0.06], [0.9, 0.02]], [[1.07, -0.16], [0.88, -0.15]]])
    head.add(surfaceLine(p, 0.04, stripe, -0.005))

  // 눈: 반쯤 감긴 눈꺼풀이 축을 따라 내려오며 깜빡인다
  const lids = []
  const pupils = []
  const eyeWhite = mat('#FFF4B8', { roughness: 0.18 })
  const lidGeo = new THREE.SphereGeometry(1.06, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
  for (const s of [-1, 1]) {
    const ex = s * 0.45
    const ey = 0.05
    const eye = new THREE.Group()
    eye.position.set(ex, ey, faceZ(ex, ey) - 0.07)
    eye.rotation.y = s * 0.34
    eye.scale.set(0.28, 0.23, 0.17)
    add(eye, sphere, line, [0, 0, -0.15], [1.14, 1.16, 0.95])
    add(eye, sphere, eyeWhite)
    const pupil = new THREE.Group()
    add(pupil, sphere, mat('#14161D', { roughness: 0.1 }), [0, -0.24, 0.87], [0.36, 0.42, 0.2])
    add(pupil, sphere, new THREE.MeshBasicMaterial({ color: '#fff' }), [0.12, -0.12, 1.05], [0.1, 0.12, 0.06])
    eye.add(pupil)
    pupils.push(pupil)
    const lid = new THREE.Group()
    add(lid, lidGeo, mat('#A2ACC0', { roughness: 0.75, side: THREE.DoubleSide }))
    add(lid, new THREE.TorusGeometry(1.07, 0.07, 8, 40), line, [0, 0, 0], null, [Math.PI / 2, 0, 0])
    eye.add(lid)
    lids.push(lid)
    head.add(eye)
    head.add(surfaceLine([[s * 0.28, -0.24], [s * 0.45, -0.29], [s * 0.62, -0.23]], 0.016, mat('#8E7CC3'), 0.004))
  }

  // 눈썹 · 코 · 수염
  const brows = [
    surfaceLine([[-0.74, 0.44], [-0.5, 0.4], [-0.24, 0.31]], 0.045, line, 0.04),
    surfaceLine([[0.24, 0.31], [0.5, 0.4], [0.74, 0.47]], 0.045, line, 0.04),
  ]
  head.add(...brows)
  add(head, sphere, mat(C.pink, { roughness: 0.2 }), [0, -0.24, faceZ(0, -0.24) + 0.02], [0.11, 0.075, 0.07])
  for (const s of [-1, 1])
    for (const [y, a] of [[-0.34, 0.16], [-0.46, -0.08]]) {
      const w = add(head, new THREE.CylinderGeometry(0.006, 0.013, 0.72, 6), line, [s * 0.76, y + a * 0.3, 0.86])
      w.rotation.set(0, s * 0.42, s * (-Math.PI / 2 + a), 'YXZ')
    }

  // 입
  const closed = surfaceLine([[-0.2, -0.4], [-0.1, -0.5], [0, -0.41], [0.1, -0.5], [0.2, -0.4]], 0.022, line, 0.006)
  const mouth = createMouth()
  head.add(closed, mouth.group)

  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = !o.material.isMeshBasicMaterial
  })
  return { root, spin, neck, head, muzzle, ears, lids, pupils, brows, closed, mouth, tail, badge, armL: L.arm, armR: R.arm, handL: L.inner }
}

/**
 * @returns {{canvas: HTMLCanvasElement, footY: number, unitPx: number, draw: Function, duel: Function, isLost: () => boolean}}
 */
export function createCat3D() {
  const canvas = document.createElement('canvas')
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  gl.setPixelRatio(1)
  gl.setSize(W, H, false)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 0.92
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  let lost = false
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
  })
  canvas.addEventListener('webglcontextrestored', () => {
    // 주변광은 GPU 에서 한 번만 구워 두는 그림이라, 컨텍스트가 되살아나면 다시 만들어야 얼굴이 어둡지 않다
    lightUp()
    lost = false
  })

  const scene = new THREE.Scene()
  const lightUp = () => {
    const pmrem = new THREE.PMREMGenerator(gl)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    duel?.setEnvironment(scene.environment)
  }
  scene.environmentIntensity = 0.38
  const key = new THREE.DirectionalLight('#FFF1E2', 2.3)
  key.position.set(-2.6, 7, 6)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -3.5, near: 1, far: 18 })
  key.shadow.normalBias = 0.04
  key.shadow.radius = 4
  key.target.position.set(0, 2, 0)
  // 무대 네온과 어울리는 뒤쪽 테두리 빛
  const rimA = new THREE.DirectionalLight('#FF6EAA', 3.2)
  rimA.position.set(5, 3.5, -4)
  const rimB = new THREE.DirectionalLight('#7C8CFF', 2.6)
  rimB.position.set(-5, 4, -4)
  const cat = buildCat()
  scene.add(key, key.target, rimA, rimB, cat.root)

  const dist = 14.5
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 1, 40)
  const unitPx = H / 2 / Math.tan((FOV * Math.PI) / 360) / dist
  camera.position.set(0, LOOK_Y + 0.6, dist)
  camera.lookAt(0, LOOK_Y, 0)
  camera.updateMatrixWorld()
  const foot = new THREE.Vector3(0, 0, 0).project(camera)
  const footY = ((1 - foot.y) / 2) * H

  // 느린 기기에서는 해상도를 낮추고 그림자를 꺼서 녹화가 끊기지 않게 한다. (단계별 내용은 장면마다 다르다)
  let slow = 0
  let quality = 0
  let last = 0
  const watchSpeed = (now, max) => {
    const dt = now - last
    last = now
    if (dt > 250) return // 탭 전환 등
    // 40ms: 저전력 모드처럼 30fps(33ms)로 고정된 휴대폰은 느린 것이 아니므로 화질을 유지한다
    slow = slow * 0.97 + (dt > 40 ? 1 : 0) * 0.03
    if (slow < 0.6 || quality >= max) return
    quality++
    slow = 0
    if (active === 'basic') applyBasic()
  }
  const applyBasic = () => {
    const k = quality >= 1 ? 0.7 : 1
    gl.setSize(W * k, H * k, false)
    key.castShadow = quality < 2
  }

  // 렌더러와 고양이는 하나만 만들어 두 장면이 번갈아 쓴다 (모바일은 WebGL 컨텍스트 수가 제한적)
  let active = 'basic'
  let duel = null
  let duelLoading = null
  let duelRetryAt = 0
  lightUp()

  let open = 0
  let lid = 0
  let yaw = 0
  /** 입모양·눈·눈썹 — 장면과 상관없이 목소리를 그대로 따라간다 */
  const face = (pose, t, level, blink) => {
    const want = pose.mouth === 0 ? 0 : Math.max(0.2, pose.mouth / 4)
    open += (want - open) * 0.5
    const talking = open > 0.07
    const jaw = talking ? open * 0.1 : 0
    cat.closed.visible = !talking
    cat.mouth.group.visible = talking
    if (talking) cat.mouth.set(open, jaw)
    cat.muzzle.scale.y = MUZZLE.b + jaw
    cat.muzzle.position.y = MUZZLE.y - jaw
    lid += ((blink ? 1 : 0) - lid) * 0.6
    for (const l of cat.lids) l.rotation.x = 0.12 - level * 0.45 + lid * 1.4
    for (const p of cat.pupils) {
      p.rotation.y = 0.28 + Math.sin(t * 0.7) * 0.2
      p.visible = lid < 0.55 // 눈동자가 눈꺼풀보다 튀어나와 있어 감을 때는 숨긴다
    }
    cat.brows.forEach((b) => (b.position.y = level * 0.08))
  }
  return {
    canvas,
    width: W,
    height: H,
    footY,
    unitPx,
    isLost: () => lost,
    /** '칼퇴 결투' 장면. 처음 부르면 불러오기를 시작하고, 준비될 때까지는 null */
    duel(onFail) {
      if (performance.now() < duelRetryAt) return null
      duelLoading ??= import('./duel3d')
        .then((m) => {
          const d = m.createDuel({ gl, canvas, cat, face, environment: scene.environment })
          duel = {
            leave: d.leave,
            setEnvironment: d.setEnvironment,
            draw(pose, o) {
              if (active !== 'duel') {
                active = 'duel'
                d.enter()
              }
              watchSpeed(o.now, 3)
              return d.draw(pose, o, quality)
            },
          }
        })
        .catch((e) => {
          console.warn('결투 장면을 불러오지 못해 기본 무대로 표시합니다.', e)
          duelLoading = null // 다시 고르면 재시도한다
          duelRetryAt = performance.now() + 1000
          onFail?.()
        })
      return duel
    },
    /** 2D 캐릭터와 같은 pose 를 받아 3D 로 그린다. beats 는 재생 중일 때만 0 이상 */
    draw(pose, { now, level, blink, beats = -1, speaking = false }) {
      if (active !== 'basic') {
        active = 'basic'
        duel?.leave()
        scene.add(cat.root)
        applyBasic()
      }
      watchSpeed(now, 2)
      const t = now / 1000
      const dancing = beats >= 0
      const { root, spin, neck } = cat
      const px = 132 // 2D 무대에서 1 단위(SVG 100px)의 픽셀 크기
      root.position.set(pose.x / px, -pose.y / px, 0)
      root.rotation.z = -pose.rot
      root.scale.set(pose.sx, pose.sy, pose.sx)

      // 몸 돌리기 + 8박자마다 노래 사이에 한 바퀴
      let target = dancing ? Math.sin(beats * Math.PI * 0.5) * 0.55 : Math.sin(t * 0.8) * 0.3
      const bar = beats % 8
      if (dancing && !speaking && bar > 7) {
        const k = bar - 7
        target += k * k * (3 - 2 * k) * Math.PI * 2
        yaw = target
      } else {
        if (yaw > Math.PI) yaw -= Math.PI * 2
        yaw += (target - yaw) * 0.35
      }
      spin.rotation.y = yaw

      neck.rotation.z = -pose.head
      neck.rotation.y = Math.abs(yaw) < 1 ? -yaw * 0.45 : 0 // 얼굴은 되도록 정면을 본다
      neck.rotation.x = -level * 0.16
      neck.position.y = 1.84 - pose.headY / 100
      cat.armL.rotation.set(dancing ? -0.25 - Math.max(0, Math.sin(beats * Math.PI)) * 0.4 : -0.12, 0, -pose.armL)
      cat.armR.rotation.set(dancing ? -0.25 - Math.max(0, -Math.sin(beats * Math.PI)) * 0.4 : -0.25, 0, -pose.armR)
      cat.tail.rotation.z = Math.sin(dancing ? beats * Math.PI : t * 2) * 0.22
      cat.tail.rotation.y = Math.sin(dancing ? beats * Math.PI * 0.5 : t * 1.3) * 0.3
      cat.badge.rotation.z = -pose.rot * 1.5 + Math.sin(t * 5) * (dancing ? 0.12 : 0.03)
      cat.ears.forEach((e, i) => {
        const s = i ? 1 : -1
        e.rotation.z = -s * (0.36 + level * 0.18 + Math.max(0, Math.sin(t * 1.7 + i * 2) - 0.96) * 4)
      })

      face(pose, t, level, blink)
      gl.render(scene, camera)
      return canvas
    },
  }
}
