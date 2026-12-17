// '칼퇴 결투' — 3D 직장냥이의 게임 컷신 같은 연출. 카메라·타격·날씨를 박자에 맞춰 움직인다.
// 이야기: 5시 55분, 거대한 부장님 그림자 앞에 선 직장냥이 → 돌아서서 한마디 → 정각 6시에 일격, 칼퇴.
// 무기는 30cm 쇠자, 투구는 이마에 두른 넥타이. (재료는 duelFx.js, 여기서는 배치와 타이밍만 다룬다)
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BACKDROPS } from './scenes'
import * as Fx from './duelFx'

const W = 720
const H = 1280
const CLOCK = new THREE.Vector3(0, 19, -70)
const BOSS_Z = -30

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a, b, k) => a + (b - a) * k
const smooth = (k) => k * k * (3 - 2 * k)
const expoOut = (k) => 1 - Math.pow(2, -10 * clamp(k))
const wiggle = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 5.3 + s * 4.1) * 0.2

/* ------------------------------ 카메라 컷 ------------------------------ */
// a 방위각 · d 거리 · h 높이 · x/y 바라보는 점 · f 화각 · r 기울기 / boss: 부장님 위치(x, y)와 크기 / clock: 시계 높이(6시 정각을 머리 위로 보여줄 때만 올린다)
// 인물은 자막(위 172, 아래 1108) 사이에 들어오게 맞췄다. k = 컷 진행도 0~1, m = 좌우 반전
const SHOTS = {
  idle: (k, m, t) => ({ a: Math.sin(t * 0.23) * 0.2, d: 8.6 + Math.sin(t * 0.31) * 0.3, h: 1.5 + Math.sin(t * 0.27) * 0.25, x: 0, y: 2.85, f: 46, r: Math.sin(t * 0.21) * 0.015, boss: [0, 16, 1] }),
  back: (k) => ({ a: 0.16 - k * 0.1, d: 10.4 - k * 1.3, h: 0.95, x: 0.1, y: 3.7, f: 50, r: -0.03, boss: [0, 15.5, 1.12] }),
  turn: (k, m) => ({ a: -0.42 * m * (1 - k * 0.4), d: 6.5 - k * 0.5, h: 0.75, x: 0, y: 2.75, f: 47, r: 0.09 * m, boss: [0, 18, 1.15] }),
  close: (k, m) => ({ a: (0.2 - k * 0.16) * m, d: 6 - k * 0.55, h: 2.45, x: 0, y: 2.62, f: 42, r: 0.025 * m, boss: [-9 * m, 13, 0.9] }),
  low: (k, m) => ({ a: (-0.5 + k * 0.14) * m, d: 5.9 - k * 0.3, h: 0.42, x: 0, y: 2.6, f: 50, r: -0.1 * m, boss: [0, 19, 1.1] }),
  orbit: (k, m) => ({ a: (-0.75 + k * 1.35) * m, d: 7.4 - k * 0.6, h: 2.1 - k * 0.5, x: 0, y: 2.6, f: 45, r: 0.03 * m, boss: [0, 15, 1] }),
  eyes: (k, m) => ({ a: (-0.12 + k * 0.1) * m, d: 5 - k * 0.3, h: 2.75, x: 0, y: 2.66, f: 41, r: -0.13 * m, boss: [9 * m, 13, 0.9] }),
  wide: (k, m) => ({ a: (0.24 - k * 0.1) * m, d: 9.6 - k * 1.1, h: 0.8, x: 0, y: 3.15, f: 49, r: 0.045 * m, boss: [0, 16.5, 1.18] }),
  strike: (k, m) => ({ a: 0.5 * m - k * 0.12 * m, d: 8.4 - k * 0.8, h: 0.7, x: 0.2 * m, y: 3.5, f: 54, r: 0.12 * m, boss: [0, 15.5, 1.15] }),
  hero: (k, m) => ({ a: (-0.16 + k * 0.17) * m, d: 6.6 + k * 2.2, h: 0.65 + k * 0.2, x: 0, y: 2.8 + k * 0.35, f: 48, r: -0.03 * m * (1 - k), boss: [0, 17, 1.15], clock: 33 }),
}
// 말하는 동안의 컷 순서 [박자 수, 컷] — 얼굴이 크게 보이는 컷을 사이사이에 둔다 (한 바퀴 16박 = 4마디)
const TALK = [[3, 'close'], [1, 'low'], [4, 'orbit'], [2, 'eyes'], [2, 'wide'], [4, 'close']]
const TALK_LEN = TALK.reduce((n, [b]) => n + b, 0)

/** 지금 박자에 해당하는 컷 */
function cutAt(b, voiceEnd, end) {
  const finale = Math.ceil(voiceEnd - 0.01)
  if (b < 1) return { name: 'back', start: 0, len: 1, m: 1, id: 0 }
  if (b < 2) return { name: 'turn', start: 1, len: 1, m: 1, id: 1 }
  if (b >= finale + 1) return { name: 'hero', start: finale + 1, len: Math.max(1, end - finale - 1), m: 1, id: 999 }
  if (b >= finale) return { name: 'strike', start: finale, len: 1, m: 1, id: 998 }
  const u = b - 2
  const round = Math.floor(u / TALK_LEN)
  let at = round * TALK_LEN
  for (let i = 0; i < TALK.length; i++) {
    const [len, name] = TALK[i]
    if (u < at + len) return { name, start: at + 2, len: Math.min(len, finale - at - 2), m: (i + round) % 2 ? -1 : 1, id: 2 + round * TALK.length + i }
    at += len
  }
}

/* ------------------------------ 고양이 자세 ------------------------------ */
// 어깨 회전 [x, z] · 쇠자 각도 · 몸 앞숙임
const STANCE = {
  rest: { L: [-0.15, -0.66], R: [-0.35, 0.16], sword: -0.42, lean: 0 },
  guard: { L: [-0.5, -0.95], R: [-0.5, 0.35], sword: -0.2, lean: 0.05 },
  point: { L: [-0.35, -1.35], R: [-0.3, 0.7], sword: 0.35, lean: -0.03 },
  raise: { L: [-0.7, -2.2], R: [-0.4, 0.9], sword: 0.85, lean: -0.12 },
  swing: { L: [-1.2, 0.35], R: [0.5, 0.8], sword: 0.2, lean: 0.24 },
  hero: { L: [0.1, -0.7], R: [-0.95, 0.75], sword: -0.3, lean: -0.03 },
}
const CUT_STANCE = { back: 'rest', turn: 'guard', close: 'guard', low: 'point', orbit: 'guard', eyes: 'guard', wide: 'point', hero: 'hero' }

/** 쇠자 칼 + 이마에 두른 넥타이. 기본 무대에서는 숨긴다 */
function dressCat(cat) {
  const steel = new THREE.MeshStandardMaterial({ color: '#7F8DA0', roughness: 0.5, metalness: 0.45 })
  const dark = new THREE.MeshStandardMaterial({ color: '#15151C', roughness: 0.35 })
  const red = new THREE.MeshStandardMaterial({ color: '#D81E35', roughness: 0.5, side: THREE.DoubleSide })
  const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.1, 2.6) })
  const mesh = (parent, geo, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material)
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }

  // 손에서 -x 쪽으로 뻗는다 (팔을 들면 위를 향한다)
  const sword = new THREE.Group()
  const shape = new THREE.Shape()
  shape.moveTo(0.1, -0.13)
  shape.lineTo(0.1, 0.13)
  shape.lineTo(-2.3, 0.13)
  shape.lineTo(-2.62, -0.13)
  shape.closePath()
  mesh(sword, new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), steel, -0.3, 0, -0.015)
  for (let i = 0; i < 20; i++) for (const z of [0.028, -0.028]) mesh(sword, new THREE.BoxGeometry(0.014, i % 5 ? 0.06 : 0.13, 0.004), dark, -0.6 - i * 0.1, 0.13 - (i % 5 ? 0.03 : 0.065), z)
  mesh(sword, new THREE.BoxGeometry(2.4, 0.026, 0.045), edge, -1.62, -0.135, 0)
  mesh(sword, new RoundedBoxGeometry(0.75, 0.2, 0.13, 2, 0.05), red, 0.02, 0, 0) // 손잡이: 넥타이로 감았다
  mesh(sword, new RoundedBoxGeometry(0.13, 0.46, 0.24, 2, 0.04), dark, -0.36, 0, 0) // 코등이: 서류 집게
  sword.position.set(0, -0.97, 0.06)
  cat.handL.add(sword)

  // 머리띠: 머리 타원체를 비스듬히 감는다
  const band = new THREE.Group()
  const pts = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    const y = 0.5 + Math.cos(a) * 0.1
    const k = Math.sqrt(1 - (y / 0.97) ** 2) * 1.085
    return new THREE.Vector3(Math.sin(a) * 1.16 * k, y, Math.cos(a) * 0.98 * k)
  })
  const strip = []
  const idx = []
  pts.forEach((p, i) => {
    const up = new THREE.Vector3(-p.x * 0.5, 0.8, -p.z * 0.5).normalize()
    for (const s of [-0.085, 0.085]) strip.push(...p.clone().addScaledVector(up, s).toArray())
    const j = ((i + 1) % 48) * 2
    idx.push(i * 2, j, i * 2 + 1, i * 2 + 1, j, j + 1)
  })
  const bg = new THREE.BufferGeometry()
  bg.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3))
  bg.setIndex(idx)
  bg.computeVertexNormals()
  mesh(band, bg, red)
  mesh(band, new THREE.SphereGeometry(0.13, 16, 12), red, 0.72, 0.5, -0.62)
  cat.head.add(band)

  // 바람에 날리는 넥타이 끝자락 두 가닥 (정점 32개라 CPU 로 움직인다)
  const SEG = 15
  const tails = [0, 1].map((n) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3))
    const ix = []
    for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    g.setIndex(ix)
    const m = mesh(band, g, red, 0.74, 0.5, -0.62)
    m.frustumCulled = false
    return { g, n }
  })
  const dir = new THREE.Vector3()
  const up = new THREE.Vector3()
  const inv = new THREE.Quaternion()
  return {
    show(v) {
      sword.visible = band.visible = v
    },
    sword,
    flutter(T, wind) {
      cat.head.getWorldQuaternion(inv).invert()
      dir.copy(wind).normalize().applyQuaternion(inv)
      up.set(0, 1, 0).applyQuaternion(inv)
      for (const { g, n } of tails) {
        const p = g.attributes.position
        for (let i = 0; i <= SEG; i++) {
          const k = i / SEG
          const w = Math.sin(T * 9 - k * 7 + n * 1.9) * 0.2 * k + Math.sin(T * 5.3 - k * 4 + n) * 0.14 * k
          const len = k * (1.75 - n * 0.35)
          const wide = 0.07 + k * 0.1 - Math.max(0, k - 0.9) * 1.6
          for (const s of [0, 1]) {
            const u = w - k * k * 0.25 - n * k * 0.22 + (s ? wide : -wide)
            p.setXYZ(i * 2 + s, dir.x * len + up.x * u, dir.y * len + up.y * u, dir.z * len + up.z * u + w * 0.5)
          }
        }
        p.needsUpdate = true
        g.computeVertexNormals()
      }
    },
  }
}

/* ------------------------------ 배경 영상 ------------------------------ */
/** 설정된 배경 영상을 하늘 자리에 건다. 실제로 프레임이 나오기 전이나 실패한 뒤에는 ready() 가 false */
function createBackdrop({ src } = {}) {
  if (!src) return { ready: () => false, play() {}, pause() {} }
  const video = document.createElement('video')
  Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'auto' })
  video.setAttribute('playsinline', '') // 구형 iOS 는 속성이 있어야 전체 화면으로 튀지 않는다
  video.setAttribute('muted', '')
  let failed = false
  let wanted = false
  video.addEventListener('error', () => {
    failed = true
    console.warn('배경 영상을 쓸 수 없어 기본 하늘로 표시합니다.', src)
  })
  const start = () => wanted && !failed && video.paused && video.play().catch(() => {})
  // 저전력 모드처럼 자동 재생이 막히면 다음 터치 때 다시 시도한다
  addEventListener('pointerdown', start, { passive: true })
  video.src = new URL(src, document.baseURI).href
  const texture = new THREE.VideoTexture(video)
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  return {
    texture,
    ready: () => !failed && !video.paused && video.readyState >= 2 && video.videoWidth > 0,
    aspect: () => video.videoWidth / video.videoHeight,
    play() {
      wanted = true
      start()
    },
    pause() {
      wanted = false
      video.pause()
    },
  }
}

/* ------------------------------ 장면 ------------------------------ */
/** @param {{gl: THREE.WebGLRenderer, canvas: HTMLCanvasElement, cat: object, face: Function, environment: THREE.Texture}} core cat3d.js 가 빌려주는 렌더러와 고양이 */
export function createDuel({ gl, canvas, cat, face, environment }) {
  const scene = new THREE.Scene()
  scene.environment = environment
  scene.environmentIntensity = 0.16
  const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 160)
  const noise = Fx.noiseTexture()
  const wind = new THREE.Vector3(-5.2, -0.7, 2.4)

  const sky = Fx.createSky(noise, CLOCK)
  const clock = Fx.createClock(15)
  clock.group.position.copy(CLOCK)
  const boss = Fx.createBoss(noise, 30)
  const city = Fx.createCity()
  const roof = Fx.createRoof(noise)
  const snow = Fx.createSnow(wind)
  const papers = Fx.createPapers(wind)
  const embers = Fx.createEmbers()
  const arena = Fx.createFireRing(noise) // 결투장을 두른 낮은 불길
  const burst = Fx.createFireRing(noise) // 강박마다 터지는 불고리
  const shock = Fx.createShock(noise)
  const slashes = [0, 1, 2].map(() => ({ ...Fx.createSlash(noise), age: 9, dur: 0.5 }))
  scene.add(sky.mesh, clock.group, boss.mesh, city.mesh, roof.mesh, snow.mesh, papers.mesh, embers.mesh, arena.mesh, burst.mesh, shock.mesh, ...slashes.map((s) => s.mesh))

  // 시계가 뒤에서 비추는 강한 역광(그림자) + 얼굴을 읽히게 하는 차가운 정면광
  const back = new THREE.DirectionalLight('#FF5A2A', 5.5)
  back.position.set(-2.5, 9, -11)
  back.castShadow = true
  back.shadow.mapSize.set(1024, 1024)
  Object.assign(back.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 30 })
  back.shadow.normalBias = 0.05
  const edgeL = new THREE.DirectionalLight('#FF2B3C', 3.2)
  edgeL.position.set(-7, 3, -2.5)
  const edgeR = new THREE.DirectionalLight('#5C8DFF', 2.6)
  edgeR.position.set(7, 4, -2)
  const fill = new THREE.DirectionalLight('#DCE6FF', 1.5)
  const fire = new THREE.PointLight('#FF7A2A', 0, 14, 1.6)
  fire.position.set(0, 0.7, 2.6)
  scene.add(back, edgeL, edgeR, fill, fire)

  const gear = dressCat(cat)
  gear.show(false)
  const post = Fx.createPost(gl, W, H)
  const backdrop = createBackdrop(BACKDROPS.duel)
  sky.u.uVideo.value = backdrop.texture || null

  let warm = false
  let applied = -1
  const setQuality = (q) => {
    if (q === applied) return
    applied = q
    // 0 전부 → 1 해상도·입자 줄임 → 2 번짐·그림자 끔 → 3 해상도 절반
    const scale = [1, 0.75, 0.66, 0.5][q]
    gl.setSize(W * scale, H * scale, false)
    post.configure(scale, [4, 2, 0, 0][q], q < 2)
    back.castShadow = q < 2
    snow.setCount([1, 0.6, 0.4, 0.3][q])
    papers.setCount([1, 0.8, 0.6, 0.5][q])
    embers.setCount([1, 0.7, 0.5, 0.4][q])
  }

  /* 매 프레임 이어지는 상태 */
  let T = 0 // 느린 화면·정지가 반영된 장면 속 시간
  let last = 0
  let stop = 0 // 타격 정지 남은 시간(초)
  let lag = 0 // 정지하는 동안 밀린 박자 — 풀린 뒤 빠르게 따라잡아 음악과 어긋나지 않게 한다
  let trauma = 0
  let kick = 0 // 컷이 바뀐 직후의 줌·흐림
  let flash = 0
  let impact = 0
  let bolt = 0
  let nextBolt = 3
  let burstAge = 9
  let burstMax = 5
  let lastBeat = -1
  let lastAt = null // 직전 프레임의 재생 위치
  let lastCut = null
  let struck = false
  let strikeAge = 0
  let push = 0
  let dawn = 0
  let bars = 0
  let calm = 1 // 1 = 대기 화면, 0 = 재생 중
  let bodyYaw = 0
  let headYaw = 0
  const arm = { L: [0, -0.5], R: [-0.3, 0.2], sword: 0.5, lean: 0 }
  const look = new THREE.Vector3()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const v = new THREE.Vector3()

  const slash = (x, y, z, size, roll, { hot = 0, dur = 0.5, tilt = 0, flip = 1 } = {}) => {
    const s = slashes.reduce((a, b) => (a.age / a.dur > b.age / b.dur ? a : b))
    s.age = 0
    s.dur = dur
    s.mesh.position.set(x, y, z)
    s.mesh.rotation.set(tilt, 0, roll)
    s.mesh.scale.set(size * flip, size, size)
    s.u.uHot.value = hot
    s.u.uSeed.value = Math.random()
  }
  const boom = (max, power) => {
    burstAge = 0
    burstMax = max
    trauma = Math.min(1, trauma + power)
    burst.u.uSeed.value = Math.random()
  }
  const reset = () => {
    stop = lag = trauma = kick = flash = impact = push = strikeAge = 0
    struck = false
    lastBeat = -1
    lastCut = null
  }

  function onBeat(bi, finale) {
    if (bi >= finale) return
    if (bi === 1) {
      // 돌아서는 순간의 첫 일격
      slash(0, 2.1, 0.9, 3.1, -0.35, { tilt: -0.5, dur: 0.55 })
      boom(6, 0.75)
      stop = 0.08
      impact = 1
      flash = 0.35
    } else if (bi >= 2 && bi % 4 === 2) {
      boom(5.5, 0.5)
      stop = 0.06
      bolt = 0.4
    } else if (bi % 2 === 1) {
      // 말하는 동안의 참격은 고양이 뒤를 지나가 얼굴을 가리지 않는다
      const s = bi % 4 === 1 ? 1 : -1
      slash(0.3 * s, 2.5, -1.6, 3.6, s * 0.75, { flip: s, hot: bi % 4 === 3 ? 1 : 0 })
      trauma = Math.min(1, trauma + 0.28)
    }
  }

  return {
    setEnvironment(texture) {
      scene.environment = texture
    },
    enter() {
      applied = -1
      last = 0
      scene.add(cat.root)
      gear.show(true)
      backdrop.play()
      reset()
    },
    leave() {
      gear.show(false)
      cat.spin.rotation.x = 0 // 기본 무대가 건드리지 않는 값은 되돌려 놓는다
      backdrop.pause()
    },

    /**
     * @param {object} pose 입모양만 쓴다 (몸짓은 장면이 직접 정한다)
     * @param {{now:number, level:number, blink:number, beats:number|null, voiceEnd:number, end:number, speaking:boolean, recording:boolean}} o
     *   beats: 재생 위치(박자). 재생 중이 아니면 null, 시작 전 준비 구간은 음수
     */
    draw(pose, { now, level, blink, beats, voiceEnd = 2, end = 5, speaking, recording }, quality) {
      setQuality(quality)
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
      last = now
      const t = now / 1000
      const playing = beats != null
      const finale = Math.ceil(voiceEnd - 0.01)

      /* ---------- 시간: 타격 정지와 느린 화면 ---------- */
      if (!playing && lastCut) reset()
      if (playing && lastAt !== null && beats < lastAt) {
        // 재생 중에 저장하거나 목소리를 바꾸면 대기 화면 없이 처음부터 다시 시작한다
        reset()
        dawn = 0
      }
      lastAt = beats
      const strikeAt = finale + 0.5
      let speed = 1
      if (stop > 0) {
        stop -= dt
        speed = 0.03
        lag += (dt / 0.508) * 0.97
      } else lag *= Math.exp(-dt * 9)
      const b = playing ? Math.max(0, beats - lag) : 0
      if (playing && b >= finale) speed *= b < strikeAt ? 0.45 : mix(0.16, 0.5, clamp((b - strikeAt) / 2.5))
      T += dt * speed
      const sdt = dt * speed

      /* ---------- 박자 사건 ---------- */
      let cut = null
      let k = 0
      let cutNow = false
      if (playing) {
        const bi = Math.floor(beats)
        if (bi !== lastBeat && bi >= 0) {
          onBeat(bi, finale)
          lastBeat = bi
        }
        cut = cutAt(b, voiceEnd, end)
        k = clamp((b - cut.start) / cut.len)
        if (lastCut !== cut.id) {
          cutNow = true
          if (lastCut !== null) kick = 1
          else {
            calm = 0
            bars = 1
          }
          lastCut = cut.id
        }
        if (beats >= strikeAt && !struck) {
          // 정각 6시의 일격: 부장님 크기의 참격 + 화면 반전 + 가장 긴 정지
          struck = true
          slash(0, 11, BOSS_Z + 4, 21, 0.55, { dur: 1.3, hot: 0 })
          slash(0, 2.4, -1.2, 3.8, 0.55, { dur: 0.7 })
          boom(9, 1)
          stop = 0.13
          impact = 1
          flash = 0.45
        }
      }
      if (struck) strikeAge += dt * (stop > 0 ? 0.1 : 1)

      calm += ((playing ? 0 : 1) - calm) * Math.min(1, dt * 5)
      bars += ((playing ? 1 : 0) - bars) * Math.min(1, dt * 7)
      dawn += ((struck && strikeAge > 0.12 ? 1 : 0) - dawn) * Math.min(1, dt * (struck ? 2.6 : 5))
      trauma = Math.max(0, trauma - dt * 1.5)
      kick *= Math.exp(-dt * 9)
      flash *= Math.exp(-dt * 10)
      impact = impact > 0.02 && stop > 0 ? 1 : impact * Math.exp(-dt * 22)
      push += ((struck ? 1.7 : burstAge < 0.5 ? 0.35 : 0) - push) * Math.min(1, dt * (struck ? 1.8 : 4))

      /* ---------- 고양이 ---------- */
      const name = cut?.name || 'idle'
      const shot = (SHOTS[name] || SHOTS.idle)(k, cut?.m || 1, t)
      const phi = playing ? beats % 1 : 0
      const hit = playing && beats > 0 ? Math.pow(1 - phi, 4) : 0
      let stance = STANCE[CUT_STANCE[name]] || STANCE.rest
      let wantYaw = shot.a * 0.45
      let follow = 12
      if (name === 'back') wantYaw = Math.PI
      if (name === 'strike') {
        wantYaw = Math.PI - 0.35
        stance = b < strikeAt ? STANCE.raise : STANCE.swing
        follow = b < strikeAt ? 14 : 34
      }
      if (recording) stance = STANCE.guard
      // 컷이 바뀌면 자세도 바로 바꾸고, 돌아서는 컷만 이어서 움직인다
      const snap = cutNow && name !== 'turn'
      const ease = snap ? 1 : 1 - Math.exp(-dt * (stop > 0 ? 1 : follow))
      bodyYaw += (wantYaw - bodyYaw) * ease
      for (const side of ['L', 'R']) for (const i of [0, 1]) arm[side][i] += (stance[side][i] - arm[side][i]) * ease
      arm.sword += (stance.sword - arm.sword) * ease
      arm.lean += (stance.lean - arm.lean) * ease

      const breathe = Math.sin(t * 2.2)
      const { root, spin, neck } = cat
      root.position.set(0, 0, 0)
      root.rotation.z = 0
      root.scale.set(1 + hit * 0.025, 1 - hit * 0.035 + breathe * 0.008 + level * 0.025, 1 + hit * 0.025)
      spin.rotation.order = 'YXZ' // 돌아선 채로 숙여도 제 앞쪽으로 숙인다
      spin.rotation.y = bodyYaw
      spin.rotation.x = arm.lean
      // 얼굴은 카메라를 보되, 부장님과 마주 선 컷에서는 앞만 본다
      const wantHead = name === 'back' || name === 'strike' ? 0 : clamp(shot.a - bodyYaw, -0.95, 0.95) * 0.82
      headYaw += (wantHead - headYaw) * (snap ? 1 : Math.min(1, dt * 10))
      neck.rotation.y = headYaw
      neck.rotation.x = -level * 0.12 - arm.lean + (shot.h < 1 && name !== 'back' && name !== 'strike' ? 0.12 : 0) + hit * 0.03
      neck.rotation.z = Math.sin(t * 1.1) * 0.025 + (playing ? Math.sin(beats * Math.PI * 0.5) * 0.05 : 0)
      neck.position.y = 1.84 + level * 0.07
      const gust = Math.sin(t * 6) * 0.02 + level * 0.1
      cat.armL.rotation.set(arm.L[0] + gust, 0, arm.L[1] - level * 0.12)
      cat.armR.rotation.set(arm.R[0] - gust, 0, arm.R[1] + level * 0.2)
      gear.sword.rotation.z = arm.sword
      cat.tail.rotation.z = Math.sin(t * 2.4) * 0.2
      cat.tail.rotation.y = Math.sin(t * 1.5) * 0.3
      cat.badge.rotation.z = Math.sin(T * 7) * 0.18 - 0.12
      cat.ears.forEach((e, i) => (e.rotation.z = -(i ? 1 : -1) * (0.36 + level * 0.18 + hit * 0.04)))
      face(playing && !speaking ? { ...pose, mouth: 0 } : pose, t, level, blink) // 결투 중에는 말할 때만 입을 연다
      for (const p of cat.pupils) p.rotation.y = 0.04
      gear.flutter(T, wind)

      // '동작 줄이기'를 켠 사람에게는 흔들림·번쩍임·번개를 빼고 보여준다
      if (reduced.matches) trauma = kick = flash = impact = bolt = 0

      /* ---------- 카메라 ---------- */
      const settle = kick * kick
      const a = shot.a + settle * 0.1 * (cut?.m || 1)
      const d = shot.d * (1 + settle * 0.22)
      const sh = trauma * trauma
      const st = t * 13
      camera.position.set(Math.sin(a) * d + wiggle(st, 1) * sh * 0.3, shot.h + wiggle(st, 5) * sh * 0.22, Math.cos(a) * d)
      camera.position.x += wiggle(t * 0.6, 2) * 0.05 // 손으로 든 듯한 미세한 흔들림
      camera.position.y = Math.max(0.2, camera.position.y + wiggle(t * 0.5, 8) * 0.04)
      look.set(shot.x + wiggle(st, 9) * sh * 0.16, shot.y + wiggle(st, 13) * sh * 0.16, 0)
      camera.fov = shot.f + settle * 7 - hit * 0.7
      camera.up.set(Math.sin(shot.r + wiggle(st, 17) * sh * 0.05), Math.cos(shot.r), 0)
      camera.lookAt(look)
      camera.updateProjectionMatrix()

      /* ---------- 빛 ---------- */
      fill.position.set(Math.sin(shot.a - 0.5) * 8, 5, Math.cos(shot.a - 0.5) * 8)
      fill.intensity = (speaking ? 1.6 : 1.35) + flash
      bolt *= Math.exp(-dt * 7)
      nextBolt -= dt
      if (nextBolt < 0) {
        nextBolt = 3 + Math.random() * 4
        bolt = reduced.matches ? 0 : 0.5
      }
      const flick = bolt * (0.7 + 0.3 * Math.sin(t * 60))
      back.color.setRGB(1, mix(0.16, 0.5, dawn), mix(0.05, 0.16, dawn))
      back.intensity = 5 + hit * 1.4 + dawn
      edgeR.intensity = 2.4 + flick * 5
      fire.intensity = (3.5 + wiggle(t * 5, 3) * 1.2) * (1 - calm * 0.5) + Math.max(0, 1 - burstAge * 2) * 6

      /* ---------- 무대 장치 ---------- */
      const video = backdrop.ready()
      sky.u.uHasVideo.value = video ? 1 : 0
      if (video) {
        const ar = backdrop.aspect() / (W / H)
        const zoom = 0.94 // 가장자리 여유분만큼 카메라 움직임을 따라 흐른다
        sky.u.uCover.value.set(zoom * Math.min(1, 1 / ar), zoom * Math.min(1, ar), clamp(a * 0.04, -0.03, 0.03), 0)
        gl.getDrawingBufferSize(sky.u.uRes.value)
      }
      const set = !video || BACKDROPS.duel.set
      clock.group.visible = city.mesh.visible = set
      sky.u.uT.value = roof.u.uT.value = T
      sky.u.uFlash.value = flick
      sky.u.uDawn.value = boss.u.uDawn.value = city.u.uDawn.value = papers.u.uGold.value = dawn
      burst.u.uGold.value = arena.u.uGold.value = dawn * 0.6
      city.u.uT.value = t
      city.u.uFlash.value = flick
      const minute = struck ? 60 : playing ? mix(55.5, 59, clamp(beats / finale)) : 55
      clock.group.position.y = shot.clock || CLOCK.y
      clock.group.lookAt(0, 3, 6)
      sky.u.uFocus.value.copy(clock.group.position).normalize()
      clock.set(minute, 1.05 + hit * 0.12 - dawn * 0.35)

      boss.mesh.visible = set && (!struck || strikeAge < 1.4)
      const [bx, by, bs] = shot.boss
      boss.mesh.position.set(bx, by - 4.5 + Math.sin(t * 0.7) * 0.25 - strikeAge * 0.8, BOSS_Z)
      boss.mesh.scale.setScalar(bs)
      boss.mesh.rotation.y = Math.atan2(camera.position.x - bx, camera.position.z - BOSS_Z)
      boss.u.uT.value = t
      boss.u.uCut.value = struck ? clamp((strikeAge - 0.05) / 1.25) : 0
      boss.u.uEyes.value = struck ? Math.max(0, 1 - strikeAge * 1.2) : 0.8 + 0.25 * Math.sin(t * 2.1) + hit * 0.5

      const dist = camera.position.distanceTo(v.set(0, 2.5, 0))
      for (const f of [snow, papers, embers]) {
        f.u.uT.value = T
        f.u.uDist.value = dist
      }
      snow.u.uStretch.value = mix(1, 0.35, struck ? 1 : 0) * (playing ? 1 : 0.6)
      papers.u.uPush.value = push
      embers.u.uAmp.value = mix(1, 0.45, calm) + dawn * 0.6

      arena.u.uT.value = T * 1.1
      arena.u.uR.value = 6.6
      arena.u.uH.value = 1.5 + hit * 0.35 + dawn * 0.5
      arena.u.uAmp.value = mix(0.75, 0.4, calm) * (1 - dawn * 0.35)
      burstAge += sdt
      const bk = clamp(burstAge / (struck ? 1.1 : 0.75))
      burst.mesh.visible = shock.mesh.visible = bk < 1
      burst.u.uT.value = T * 1.6
      burst.u.uR.value = 0.9 + expoOut(bk) * burstMax
      burst.u.uH.value = 2.5 * (1 - bk * 0.6) * (struck ? 1.5 : 1)
      burst.u.uAmp.value = Math.pow(1 - bk, 1.3) * (struck ? 0.5 : 0.75)
      shock.u.uK.value = bk
      roof.material.emissiveIntensity = 0.5 + hit * 1.6 + (1 - bk) * 1.2 + dawn * 0.6

      for (const s of slashes) {
        s.age += sdt * (struck ? 2 : 1)
        s.u.uK.value = clamp(s.age / s.dur)
        s.mesh.visible = s.age < s.dur
      }

      /* ---------- 후처리 ---------- */
      const p = post.u
      p.uT.value = t % 100
      p.uRadial.value = quality < 2 ? settle * 0.2 + (impact > 0.5 ? 0.12 : 0) : 0
      p.uAberr.value = 0.004 + sh * 0.025 + settle * 0.02
      v.set(0, 1.4, 0).project(camera)
      p.uShock.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, burstAge < 0.45 ? burstAge / 0.45 : 1)
      p.uImpact.value = impact
      p.uFlash.value = flash
      p.uBars.value = smooth(clamp(bars))
      p.uDawn.value = dawn
      p.uCalm.value = recording ? 0 : calm
      if (!warm) {
        // 첫 프레임에 숨은 효과까지 한 번 그려, 재생 중에 셰이더를 만드느라 멈칫하지 않게 한다
        warm = true
        for (const m of [boss.mesh, burst.mesh, shock.mesh, ...slashes.map((s) => s.mesh)]) m.visible = true
      }
      post.render(scene, camera)
      return canvas
    },
  }
}
