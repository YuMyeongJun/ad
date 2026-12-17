// '칼퇴 결투' 장면의 재료 — 하늘·시계·부장님 그림자·빌딩·눈보라·서류·불길·참격·화면 후처리.
// 그림 파일 없이 캔버스 텍스처와 셰이더로만 만든다. 입자는 전부 인스턴싱이라 종류마다 그리기 호출이 한 번이다.
import * as THREE from 'three'

const NOISE = /* glsl */ `uniform sampler2D uNoise;`
const canvas2d = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'

/** 이어 붙여도 티 나지 않는 구름 노이즈. 셰이더에서 매 픽셀 계산하면 휴대폰에서 느려서 한 번만 구워 둔다 */
export function noiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4)
  const smooth = (t) => t * t * (3 - 2 * t)
  for (let ch = 0; ch < 2; ch++) {
    const acc = new Float32Array(size * size)
    let amp = 0.5
    for (let cells = ch ? 8 : 4; cells <= 64; cells *= 2, amp *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, Math.random)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells
          const fy = (y / size) * cells
          const x0 = fx | 0
          const y0 = fy | 0
          const u = smooth(fx - x0)
          const v = smooth(fy - y0)
          const at = (i, j) => grid[(j % cells) * cells + (i % cells)]
          const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * u
          const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * u
          acc[y * size + x] += (a + (b - a) * v) * amp
        }
    }
    let lo = Infinity
    let hi = -Infinity
    for (const v of acc) {
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
    for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = ((acc[i] - lo) / (hi - lo)) * 255
  }
  for (let i = 3; i < data.length; i += 4) data[i] = 255
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }

/* ------------------------------ 하늘 ------------------------------ */
/** 시계를 중심으로 소용돌이치는 핏빛 폭풍. 배경 영상이 준비되면 화면 전체에 영상을 대신 깐다 */
export function createSky(noise, focus) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noise },
      uT: { value: 0 },
      uFocus: { value: focus.clone().normalize() },
      uFlash: { value: 0 },
      uDawn: { value: 0 }, // 1 = 퇴근 성공 (금빛)
      uVideo: { value: null },
      uHasVideo: { value: 0 },
      uCover: { value: new THREE.Vector4(1, 1, 0, 0) },
      uRes: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.);
        gl_Position.z = gl_Position.w * .99999;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      varying vec3 vDir;
      uniform float uT, uFlash, uDawn, uHasVideo;
      uniform vec3 uFocus;
      uniform sampler2D uVideo;
      uniform vec4 uCover;
      uniform vec2 uRes;
      void main() {
        vec3 d = normalize(vDir);
        if (uHasVideo > .5) {
          vec2 uv = (gl_FragCoord.xy / uRes - .5) * uCover.xy + .5 + uCover.zw;
          vec3 c = pow(texture2D(uVideo, uv).rgb, vec3(2.2));
          gl_FragColor = vec4(c * (1. + uFlash) * mix(vec3(1.), vec3(1.4, 1.1, .7), uDawn), 1.);
          return;
        }
        vec3 side = normalize(cross(uFocus, vec3(0., 1., 0.)));
        vec3 up = cross(side, uFocus);
        vec2 q = vec2(dot(d, side), dot(d, up));
        float ang = acos(clamp(dot(d, uFocus), -1., 1.));
        float turn = atan(q.y, q.x) / 6.28318;
        float lr = log(ang + .06);
        // 중심으로 갈수록 빨리 도는 나선 구름
        vec2 uv = vec2(turn * 2. + lr * .55, lr * .5 - uT * .018);
        float a = texture2D(uNoise, uv + vec2(uT * .006, 0.)).r;
        float b = texture2D(uNoise, uv * vec2(2., 2.4) + vec2(-uT * .014, a * .35)).g;
        float c = texture2D(uNoise, uv * vec2(5., 5.) + vec2(uT * .02, b * .3)).g;
        float cloud = a * .55 + b * .33 + c * .16;
        float lit = smoothstep(.38, .72, cloud);
        float edge = smoothstep(.4, .52, cloud) * (1. - smoothstep(.52, .7, cloud));
        float near = exp(-ang * 2.6);
        float horizon = exp(-abs(d.y + .02) * 5.5);
        vec3 deep = mix(vec3(.018, .002, .012), vec3(.1, .035, .02), uDawn);
        vec3 red = mix(vec3(.4, .014, .022), vec3(.36, .1, .018), uDawn);
        vec3 hot = mix(vec3(.95, .11, .03), vec3(.85, .33, .07), uDawn);
        vec3 col = mix(deep, red, lit * (.35 + near * 1.5 + horizon * .5));
        col += hot * edge * (near * 1.5 + horizon * .3 + .04);
        col += hot * horizon * (.22 + a * .25);
        col += hot * exp(-ang * 7.) * .35;
        // 구름 속 번개
        col += vec3(.75, .62, 1.) * uFlash * (lit * .9 + edge) * (.25 + b);
        gl_FragColor = vec4(col, 1.);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, u: material.uniforms }
}

/* ------------------------------ 달처럼 뜬 거대한 시계 ------------------------------ */
function clockFace() {
  const S = 1024
  const [c, x] = canvas2d(S, S)
  x.translate(S / 2, S / 2)
  const g = x.createRadialGradient(0, 0, 60, 0, 0, 500)
  g.addColorStop(0, '#FFF3D2')
  g.addColorStop(0.62, '#FFC98A')
  g.addColorStop(1, '#F0683A')
  x.fillStyle = g
  x.beginPath()
  x.arc(0, 0, 500, 0, 7)
  x.fill()
  // 달 표면 같은 얼룩
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * 7
    const r = Math.sqrt(Math.random()) * 440
    x.fillStyle = `rgba(150,40,20,${0.03 + Math.random() * 0.06})`
    x.beginPath()
    x.arc(Math.cos(a) * r, Math.sin(a) * r, 14 + Math.random() * 70, 0, 7)
    x.fill()
  }
  x.strokeStyle = x.fillStyle = '#3A0A10'
  x.lineWidth = 12
  x.beginPath()
  x.arc(0, 0, 462, 0, 7)
  x.stroke()
  for (let i = 0; i < 60; i++) {
    x.save()
    x.rotate((i / 60) * Math.PI * 2)
    if (i % 5 === 0) x.fillRect(-11, -448, 22, i % 15 ? 62 : 84)
    else x.fillRect(-3, -448, 6, 26)
    x.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function createClock(radius) {
  const group = new THREE.Group()
  const face = new THREE.MeshBasicMaterial({ map: clockFace(), transparent: true, depthWrite: false, fog: false })
  const ink = new THREE.MeshBasicMaterial({ color: '#2A060B', depthWrite: false, depthTest: true, transparent: true })
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.975, 72), face)
  const hand = (len, w) => {
    const g = new THREE.Shape()
    g.moveTo(-w, -radius * 0.12)
    g.lineTo(w, -radius * 0.12)
    g.lineTo(w * 0.8, len * 0.86)
    g.lineTo(0, len)
    g.lineTo(-w * 0.8, len * 0.86)
    g.closePath()
    const m = new THREE.Mesh(new THREE.ShapeGeometry(g), ink)
    m.renderOrder = -8
    return m
  }
  const hour = hand(radius * 0.52, radius * 0.055)
  const minute = hand(radius * 0.8, radius * 0.036)
  const cap = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.07, 24), ink)
  disc.renderOrder = -9
  cap.renderOrder = -8
  group.add(disc, hour, minute, cap)
  return {
    group,
    /** 5시 몇 분인지 (60 = 정각 6시, 두 바늘이 세로 한 줄이 된다) */
    set(min, glow) {
      hour.rotation.z = -((5 + min / 60) / 12) * Math.PI * 2
      minute.rotation.z = -(min / 60) * Math.PI * 2
      face.color.setScalar(glow)
    },
  }
}

/* ------------------------------ 부장님 그림자 ------------------------------ */
// R = 실루엣(바깥으로 번짐), G = 옷깃·주름 같은 속 그림, B = 빛나는 안경
function bossTexture() {
  const S = 1024
  const [c, x] = canvas2d(S, S)
  x.fillStyle = '#000'
  x.fillRect(0, 0, S, S)
  const body = new Path2D(
    'M512 160 C600 160 640 232 636 318 C634 372 616 418 590 446 C592 474 604 488 640 500 C760 530 872 560 912 668 C948 770 960 900 964 1060 L60 1060 C64 900 76 770 112 668 C152 560 264 530 384 500 C420 488 432 474 434 446 C408 418 390 372 388 318 C384 232 424 160 512 160 Z',
  )
  x.fillStyle = '#f00'
  x.shadowColor = '#f00'
  x.shadowBlur = 60
  x.fill(body)
  x.shadowBlur = 22
  for (const s of [-1, 1]) {
    x.beginPath() // 귀
    x.ellipse(512 + s * 126, 322, 20, 38, s * 0.15, 0, 7)
    x.fill()
    x.beginPath() // 옆머리
    x.ellipse(512 + s * 112, 262, 30, 58, -s * 0.2, 0, 7)
    x.fill()
  }
  // 바람에 들린 몇 가닥의 머리
  x.strokeStyle = '#f00'
  x.lineCap = 'round'
  x.shadowBlur = 8
  for (const [w, p] of [[10, 'M408 220 C450 120 560 112 660 84'], [8, 'M412 208 C470 96 580 84 640 36'], [7, 'M416 232 C480 140 600 150 690 140']]) {
    x.lineWidth = w
    x.stroke(new Path2D(p))
  }
  x.shadowBlur = 0
  x.globalCompositeOperation = 'lighter'
  // 옷깃 · 셔츠 · 넥타이 · 주름
  x.fillStyle = '#003800'
  x.fill(new Path2D('M430 486 L512 700 L594 486 L540 520 L484 520 Z'))
  x.strokeStyle = '#00a000'
  x.lineWidth = 5
  for (const p of ['M420 494 L352 620 L420 650 L392 690 L512 960', 'M604 494 L672 620 L604 650 L632 690 L512 960', 'M470 430 Q512 408 554 430', 'M452 380 Q440 400 446 416', 'M572 380 Q584 400 578 416', 'M440 246 Q480 262 496 282', 'M584 246 Q544 262 528 282'])
    x.stroke(new Path2D(p))
  x.fillStyle = '#00ff00'
  x.fill(new Path2D('M492 524 L532 524 L526 560 L548 760 L512 800 L476 760 L498 560 Z'))
  // 안경
  x.fillStyle = '#0000ff'
  x.shadowColor = '#0000ff'
  x.shadowBlur = 26
  x.fill(new Path2D('M418 300 L498 312 L492 350 Q456 362 424 340 Z M606 300 L526 312 L532 350 Q568 362 600 340 Z'))
  x.shadowBlur = 0
  x.strokeStyle = '#000099'
  x.lineWidth = 6
  x.stroke(new Path2D('M496 318 Q512 308 528 318 M418 304 L392 300 M606 304 L632 300'))
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 4
  return t
}

export function createBoss(noise, size) {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uNoise: { value: noise },
      uMap: { value: bossTexture() },
      uT: { value: 0 },
      uCut: { value: 0 }, // 0 멀쩡 → 1 두 동강 나서 사라짐
      uEyes: { value: 1 },
      uFade: { value: 1 },
      uDawn: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      varying vec2 vUv;
      uniform sampler2D uMap;
      uniform float uT, uCut, uEyes, uFade, uDawn;
      const vec2 C = vec2(.5, .56);
      void main() {
        // 비스듬히 베인 선을 따라 위아래가 서로 미끄러진다
        vec2 along = normalize(vec2(1., .62));
        vec2 nrm = vec2(-along.y, along.x);
        float side = dot(vUv - C, nrm);
        float open = smoothstep(0., .35, uCut);
        vec2 uv = vUv - sign(side) * along * open * .075 - sign(side) * nrm * open * .018;
        float gap = step(dot(uv - C, nrm) * sign(side), 0.) * step(.001, uCut);
        float n = texture2D(uNoise, uv * vec2(1.6, 1.1) + vec2(uT * .02, -uT * .05)).r;
        float m = texture2D(uNoise, uv * 3.4 + vec2(-uT * .03, -uT * .09)).g;
        // 가장자리가 연기처럼 피어오른다
        vec2 wob = (vec2(n, m) - .5) * .035 * smoothstep(.95, .2, uv.y);
        vec3 t = texture2D(uMap, uv + wob).rgb;
        float sm = t.r - (m * .6 + n * .4) * .62;
        float a = smoothstep(.0, .16, sm);
        float rim = a * (1. - smoothstep(.12, .52, sm));
        float ink = texture2D(uMap, uv).g;
        vec3 hot = mix(vec3(1.9, .26, .06), vec3(1.7, .75, .2), uDawn);
        vec3 col = vec3(.012, .003, .008) + hot * rim * .55;
        col += vec3(.16, .008, .014) * ink * (.6 + n * .6);
        col += vec3(3.2, .34, .1) * texture2D(uMap, uv).b * uEyes;
        // 베인 자국
        float line = exp(-abs(side) * 90.) * smoothstep(0., .04, uCut) * (1. - smoothstep(.3, .8, uCut));
        col += vec3(5., 4.4, 3.4) * line;
        // 타들어 가며 흩어짐
        float burn = n * .6 + m * .4 - smoothstep(.3, 1., uCut) * 1.15;
        a *= smoothstep(-.08, .0, burn) * (1. - gap);
        col += hot * 2. * smoothstep(.12, 0., burn) * step(.3, uCut);
        a = max(a, line * .9 * step(.02, t.r));
        a *= smoothstep(.0, .2, vUv.y) * uFade;
        gl_FragColor = vec4(col, a);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material)
  mesh.renderOrder = -6
  return { mesh, u: material.uniforms }
}

/* ------------------------------ 야근 중인 빌딩 숲 ------------------------------ */
export function createCity(count = 130) {
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uDawn: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vP, vN, vS;
      varying float vD, vId;
      void main() {
        vec4 w = instanceMatrix * vec4(position, 1.);
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = position * vS;
        vN = normal;
        vId = instanceMatrix[3].x * 3.1 + instanceMatrix[3].z;
        vec4 mv = viewMatrix * w;
        vD = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vN, vS;
      varying float vD, vId;
      uniform float uT, uDawn, uFlash;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main() {
        vec2 f = abs(vN.x) > .5 ? vP.zy : vP.xy;
        vec2 cell = floor(f / vec2(.62, .8));
        vec2 in_ = fract(f / vec2(.62, .8));
        float h = hash(cell + floor(vId * 7.));
        float win = step(.22, in_.x) * step(in_.x, .78) * step(.25, in_.y) * step(in_.y, .72) * (1. - step(.5, abs(vN.y)));
        float on = step(.74, h) * (.6 + .4 * step(.02, fract(h * 91. + uT * .07)));
        vec3 fogc = mix(vec3(.3, .03, .025), vec3(.4, .15, .04), uDawn);
        vec3 col = vec3(.012, .006, .014) + fogc * .12 * max(0., vN.y);
        col += mix(vec3(1.5, .62, .2), vec3(.75, .95, 1.2), step(.93, h)) * win * on * .75;
        col += vec3(.2, .16, .3) * uFlash;
        // 아래로 갈수록, 멀수록 붉은 안개에 잠긴다
        float fog = 1. - exp(-max(0., vD - 16.) * .016);
        fog = max(fog, smoothstep(6., -10., vP.y + vS.y * .5 - 12.) * .85);
        gl_FragColor = vec4(mix(col, fogc, clamp(fog, 0., .92)), 1.);
      }`,
  })
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, count)
  const m = new THREE.Matrix4()
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.06
    const far = Math.random()
    const r = 27 + far * 34
    // 정면(-z) 한가운데는 부장님과 시계가 보이도록 낮게 깐다
    const front = Math.max(0, -Math.sin(a)) ** 6
    const top = (3 + Math.random() * 13 + far * 5) * (1 - front * 0.72)
    const h = top + 16
    const w = 3 + Math.random() * 4
    m.makeScale(w, h, w).setPosition(Math.cos(a) * r, top - h / 2, Math.sin(a) * r)
    mesh.setMatrixAt(i, m)
  }
  mesh.frustumCulled = false
  return { mesh, u: material.uniforms }
}

/* ------------------------------ 옥상 바닥 ------------------------------ */
export function createRoof(noise) {
  const S = 1024
  const [c, x] = canvas2d(S, S)
  const [e, y] = canvas2d(S, S)
  x.fillStyle = '#3A333C'
  x.fillRect(0, 0, S, S)
  y.fillStyle = '#000'
  y.fillRect(0, 0, S, S)
  const px = S / 36 // 1 단위 = px (지름 36)
  const mark = (k, color, glow) => {
    k.save()
    k.translate(S / 2, S / 2)
    k.strokeStyle = k.fillStyle = color
    k.lineWidth = px * 0.22
    k.beginPath()
    k.arc(0, 0, px * 4.6, 0, 7)
    k.stroke()
    k.lineWidth = px * 0.07
    for (const r of [4.15, 7.4]) {
      k.beginPath()
      k.arc(0, 0, px * r, 0, 7)
      k.stroke()
    }
    for (let i = 0; i < 60; i++) {
      k.save()
      k.rotate((i / 60) * Math.PI * 2)
      k.fillRect(-px * 0.04, px * 4.9, px * 0.08, i % 5 ? px * 0.3 : px * 0.9)
      k.restore()
    }
    if (!glow) {
      k.font = `900 ${px * 3}px ${FONT}`
      k.textAlign = 'center'
      k.textBaseline = 'middle'
      k.globalAlpha = 0.8
      k.fillText('퇴근', 0, px * 2.2)
    }
    k.restore()
  }
  // 판석 줄눈
  x.strokeStyle = 'rgba(8,4,10,.6)'
  x.lineWidth = 3
  for (let i = 0; i <= 18; i++) {
    x.beginPath()
    x.moveTo((i * S) / 18, 0)
    x.lineTo((i * S) / 18, S)
    x.moveTo(0, (i * S) / 18)
    x.lineTo(S, (i * S) / 18)
    x.stroke()
  }
  mark(x, '#D8C7B4')
  mark(y, '#fff', true)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const emissiveMap = new THREE.CanvasTexture(e)
  emissiveMap.anisotropy = 8
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#FF4A14', emissiveIntensity: 0.6, roughness: 0.5 })
  const u = { uNoise: { value: noise }, uT: { value: 0 } }
  // 바람에 쓸리는 눈을 바닥 위에 얹는다
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uT;\nfloat vSnow;`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dr = texture2D(uNoise, vMapUv * 5.).r * .6 + texture2D(uNoise, vMapUv * 17.).g * .4;
        float blow = texture2D(uNoise, vMapUv * vec2(3., 9.) + vec2(uT * .11, uT * .02)).g;
        vSnow = smoothstep(.46, .66, dr + (blow - .5) * .22 + smoothstep(.1, .5, length(vMapUv - .5)) * .25);
        diffuseColor.rgb = mix(diffuseColor.rgb * .55, vec3(.2, .18, .24), vSnow);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.34, .95, vSnow);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1. - vSnow * .75;')
  }
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(18, 72), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = true
  return { mesh, material, u }
}

/* ------------------------------ 눈보라 · 서류 · 불티 ------------------------------ */
/** 카메라와 고양이 사이에 끼어들어 얼굴을 가리는 입자는 작게 만든다 (가장자리에는 남겨 깊이감을 준다) */
const CLEAR_FACE = /* glsl */ `
  float clearFace(vec4 mv) {
    vec4 cp = projectionMatrix * mv;
    vec2 nd = cp.xy / max(cp.w, .001);
    float front = smoothstep(-uDist + 1.1, -uDist + 2., mv.z);
    return 1. - front * (1. - smoothstep(.55, 1., length(nd * vec2(1., .8)))) ;
  }`

function field(count, attrs, geo) {
  const g = new THREE.InstancedBufferGeometry()
  g.index = geo.index
  g.attributes.position = geo.attributes.position
  g.attributes.uv = geo.attributes.uv
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4))
  g.instanceCount = count
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial(attrs))
  mesh.frustumCulled = false
  return { mesh, u: mesh.material.uniforms, setCount: (k) => (g.instanceCount = Math.round(count * k)) }
}

export function createSnow(wind, count = 1100) {
  return field(
    count,
    {
      transparent: true,
      depthWrite: false,
      uniforms: { uT: { value: 0 }, uWind: { value: wind }, uDist: { value: 8 }, uStretch: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uT, uDist, uStretch;
        uniform vec3 uWind;
        varying vec2 vUv;
        varying float vA;
        ${CLEAR_FACE}
        void main() {
          vUv = uv;
          vec3 box = vec3(18., 12., 22.);
          vec3 vel = uWind * (.75 + .6 * seed.w) + vec3(0., -1.4, 0.);
          vec3 p = mod(seed.xyz * box + vel * uT, box) - box * .5 + vec3(0., 5., 1.);
          p.xy += vec2(sin(uT * 1.7 + seed.w * 40.), cos(uT * 1.3 + seed.x * 40.)) * .22;
          vec4 mv = viewMatrix * vec4(p, 1.);
          vec2 dir = (viewMatrix * vec4(vel, 0.)).xy;
          dir = normalize(dir + vec2(.0001));
          float s = (.018 + .055 * seed.w * seed.w * seed.w) * clearFace(mv);
          mv.xy += dir * position.x * s * (1. + uStretch * 4.) + vec2(-dir.y, dir.x) * position.y * s;
          vA = (.55 + .45 * seed.y) * smoothstep(-.6, -2., mv.z) / (1. + uStretch * .5);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vA;
        void main() {
          float a = smoothstep(.5, .05, length(vUv - .5));
          gl_FragColor = vec4(vec3(1., .82, .8) * 1.1, a * vA);
        }`,
    },
    new THREE.PlaneGeometry(2, 2),
  )
}

function paperTexture() {
  const [c, x] = canvas2d(512, 256)
  // 왼쪽 = 야근 신청서, 오른쪽 = 표가 있는 보고서
  for (const [ox, title] of [[0, '야근 신청서'], [256, '업무 보고']]) {
    x.save()
    x.translate(ox, 0)
    x.fillStyle = '#F4EEE4'
    x.fillRect(0, 0, 256, 256)
    x.fillStyle = '#2B2530'
    x.font = `900 30px ${FONT}`
    x.textAlign = 'center'
    x.fillText(title, 128, 46)
    x.fillStyle = '#9A909A'
    for (let i = 0; i < 8; i++) x.fillRect(28, 74 + i * 20, i % 3 === 2 ? 120 : 200, 6)
    if (ox) {
      x.strokeStyle = '#6A606C'
      x.lineWidth = 3
      x.strokeRect(28, 150, 200, 70)
      x.strokeRect(95, 150, 66, 70)
    } else {
      x.strokeStyle = x.fillStyle = '#D81E35'
      x.lineWidth = 6
      x.beginPath()
      x.arc(188, 196, 34, 0, 7)
      x.stroke()
      x.font = `900 26px ${FONT}`
      x.fillText('반려', 188, 206)
    }
    x.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function createPapers(wind, count = 84) {
  return field(
    count,
    {
      side: THREE.DoubleSide,
      uniforms: {
        uT: { value: 0 },
        uWind: { value: wind },
        uDist: { value: 8 },
        uMap: { value: paperTexture() },
        uPush: { value: 0 }, // 충격파에 밀려나는 정도
        uGold: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uT, uDist, uPush;
        uniform vec3 uWind;
        varying vec2 vUv;
        varying vec3 vN;
        varying float vFog;
        ${CLEAR_FACE}
        mat3 rot(vec3 a, float t) {
          float c = cos(t), s = sin(t), k = 1. - c;
          return mat3(a.x*a.x*k+c, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s, a.y*a.y*k+c, a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, a.z*a.z*k+c);
        }
        void main() {
          vUv = vec2((uv.x + step(.5, seed.w)) * .5, uv.y);
          vec3 box = vec3(15., 10., 24.);
          vec3 vel = uWind * (.4 + .35 * seed.w) + vec3(0., .25, 0.);
          vec3 p = mod(seed.xyz * box + vel * uT, box) - box * .5 + vec3(0., 5., -3.);
          p.y += sin(uT * 1.1 + seed.w * 30.) * .5;
          vec2 out_ = normalize(p.xz + vec2(.001));
          p.xz += out_ * uPush * (3.2 - min(3., length(p.xz) * .25));
          p.y += uPush * 1.2;
          mat3 r = rot(normalize(seed.xyz - .5 + .01), uT * (1.4 + seed.w * 2.6) + seed.x * 20.);
          // 종이가 바람에 휜다
          vec3 q = vec3(position.x * .72, position.y, sin(position.y * 3. + uT * 5. + seed.y * 9.) * .12);
          vec4 mv = viewMatrix * vec4(p, 1.);
          float s = (.34 + .2 * seed.y) * clearFace(mv) * smoothstep(-1., -2.6, mv.z);
          mv = viewMatrix * vec4(p + r * q * s, 1.);
          vN = r * normalize(vec3(0., -cos(position.y * 3. + uT * 5. + seed.y * 9.) * .36, 1.));
          vFog = 1. - exp(-max(0., -mv.z - 9.) * .05);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vN;
        varying float vFog;
        uniform sampler2D uMap;
        uniform float uGold;
        void main() {
          vec2 uv = gl_FrontFacing ? vUv : vec2(vUv.x, vUv.y);
          vec3 t = texture2D(uMap, uv).rgb;
          vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
          float back = max(0., -n.z * .8 + n.y * .5);
          float fr = max(0., n.z * .8 + n.y * .3);
          vec3 hot = mix(vec3(1.5, .3, .12), vec3(1.6, .85, .32), uGold);
          vec3 col = t * (vec3(.13, .07, .1) + hot * back + vec3(.5, .5, .62) * fr);
          gl_FragColor = vec4(mix(col, hot * .35, vFog), 1.);
        }`,
    },
    new THREE.PlaneGeometry(1, 1, 1, 5),
  )
}

export function createEmbers(count = 220) {
  return field(
    count,
    {
      ...additive,
      uniforms: { uT: { value: 0 }, uAmp: { value: 1 }, uDist: { value: 8 } },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uT, uAmp, uDist;
        varying vec2 vUv;
        varying float vA;
        ${CLEAR_FACE}
        void main() {
          vUv = uv;
          float life = fract(seed.x + uT * (.16 + seed.w * .22));
          float a = seed.y * 6.283 + uT * .25;
          float r = 1.4 + seed.z * 6. + life * 1.2;
          vec3 p = vec3(cos(a) * r - life * life * 3., life * (4. + seed.w * 5.), sin(a) * r);
          p.x += sin(uT * 3. + seed.w * 50.) * .18;
          vec4 mv = viewMatrix * vec4(p, 1.);
          float s = (.02 + .035 * seed.w) * clearFace(mv);
          mv.xy += position.xy * s * vec2(1., 1.7);
          vA = uAmp * sin(life * 3.1416) * (.6 + .4 * sin(uT * 18. + seed.z * 60.));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying float vA;
        void main() {
          float a = smoothstep(.5, 0., length(vUv - .5));
          gl_FragColor = vec4(vec3(4., 1.25, .25) * a * vA, 1.);
        }`,
    },
    new THREE.PlaneGeometry(2, 2),
  )
}

/* ------------------------------ 불고리 · 충격파 · 참격 ------------------------------ */
export function createFireRing(noise) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 96, 6, true)
  geo.translate(0, 0.5, 0)
  const material = new THREE.ShaderMaterial({
    ...additive,
    uniforms: { uNoise: { value: noise }, uT: { value: 0 }, uAmp: { value: 0 }, uR: { value: 1 }, uH: { value: 1 }, uSeed: { value: Math.random() }, uGold: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vNear;
      uniform float uR, uH, uT;
      void main() {
        vUv = uv;
        float a = uv.x * 6.28318;
        vec3 p = vec3(position.x * uR, position.y * uH, position.z * uR);
        float flare = uv.y * uv.y * uH * .28;
        p.xz += normalize(position.xz) * (flare + sin(a * 7. + uT * 6.) * .08 * uv.y);
        p.x -= uv.y * uv.y * uH * .35; // 바람에 눕는 불꽃
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vNear = smoothstep(2.5, 7.5, -mv.z); // 카메라가 불길을 뚫고 지나도 화면이 하얗게 덮이지 않게
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${NOISE}
      varying vec2 vUv;
      varying float vNear;
      uniform float uT, uAmp, uSeed, uR, uGold;
      void main() {
        float rep = max(3., floor(uR * 1.6));
        float a = texture2D(uNoise, vec2(vUv.x * rep + uSeed, vUv.y * .35 - uT * .55)).r;
        float b = texture2D(uNoise, vec2(vUv.x * rep * 2. - uSeed, vUv.y * .7 - uT * 1.05)).g;
        float tongue = a * .7 + b * .55;
        float f = clamp((tongue - vUv.y * .95 - .14) * 2.6, 0., 1.);
        f *= smoothstep(0., .05, vUv.y);
        vec3 col = mix(vec3(.9, .05, .015), vec3(1.7, .4, .05), smoothstep(.1, .55, f));
        col = mix(col, vec3(2.6, 1.35, .42), smoothstep(.6, 1., f) * (1. - vUv.y));
        col = mix(col, col.rgb * vec3(1.05, 1.35, 1.6), uGold);
        gl_FragColor = vec4(col * f * uAmp * vNear, 1.);
      }`,
  })
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  return { mesh, u: material.uniforms }
}

/** 바닥을 훑고 지나가는 충격파 */
export function createShock(noise) {
  const material = new THREE.ShaderMaterial({
    ...additive,
    uniforms: { uNoise: { value: noise }, uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      ${NOISE}
      varying vec2 vUv;
      uniform float uK;
      void main() {
        float r = length(vUv);
        float ang = atan(vUv.y, vUv.x) / 6.28318;
        float n = texture2D(uNoise, vec2(ang * 4., r * .5)).g;
        float e = 1. - pow(1. - uK, 3.);
        float w = .05 + .1 * e;
        float ring = smoothstep(e - w * 2.5, e, r + n * .05) * (1. - smoothstep(e, e + .012, r + n * .05));
        gl_FragColor = vec4(mix(vec3(1.6, .34, .07), vec3(2.2, 1.3, .7), ring) * ring * ring * pow(1. - uK, 1.4) * step(r, 1.), 1.);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.04
  mesh.renderOrder = 3
  return { mesh, u: material.uniforms }
}

/** 초승달 모양 참격. uK 0→1 동안 그어지고 사라진다 */
export function createSlash(noise) {
  const material = new THREE.ShaderMaterial({
    ...additive,
    depthTest: true,
    uniforms: { uNoise: { value: noise }, uK: { value: 1 }, uHot: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      ${NOISE}
      varying vec2 vUv;
      uniform float uK, uHot, uSeed;
      void main() {
        float r = length(vUv);
        float a = atan(vUv.y, vUv.x) / 3.14159; // 위쪽 반원 = 0..1
        float s = 1. - a;
        float head = 1. - pow(1. - clamp(uK * 3.2, 0., 1.), 3.);
        float fade = 1. - smoothstep(.3, 1., uK);
        float body = smoothstep(0., .06, s) * smoothstep(head + .01, head - .03, s) * step(0., a);
        float taper = sin(clamp(s, 0., 1.) * 3.14159);
        float th = .2 * taper * fade + .004;
        float d = (.9 - r) / th; // 0 = 바깥 날, 1 = 안쪽 꼬리
        float n = texture2D(uNoise, vec2(s * 1.2 - uK * .4 + uSeed, r * 5.)).g;
        float blade = step(0., d) * pow(clamp(1. - d, 0., 1.), 1.6);
        float streak = blade * smoothstep(.15 + uK * .5, .75, n + (1. - d) * .5);
        float core = exp(-abs(d - .04) * 16.);
        vec3 tint = mix(vec3(.35, .95, 2.6), vec3(3., .75, .16), uHot);
        vec3 col = tint * streak * 1.5 + mix(vec3(2.6, 3.6, 5.), vec3(5., 3.8, 2.4), uHot) * core * fade;
        gl_FragColor = vec4(col * body * fade, 1.);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  return { mesh, u: material.uniforms }
}

/* ------------------------------ 화면 후처리 ------------------------------ */
/** 번짐(bloom) → 왜곡·방사 흐림·색수차 → 색보정 → 비네트·레터박스를 한 번에 처리한다 */
export function createPost(gl, w, h) {
  const half = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float')
  const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType
  const opt = { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
  let main = null
  const mips = [4, 8, 16, 32].map(() => new THREE.WebGLRenderTarget(4, 4, opt))
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
  const pass = (uniforms, fragmentShader, extra) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra })
  const down = pass(
    { uMap: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0 } },
    /* glsl */ `
    varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx; uniform float uCut;
    void main() {
      vec3 c = (texture2D(uMap, vUv + uPx * vec2(-1., -1.)).rgb + texture2D(uMap, vUv + uPx * vec2(1., -1.)).rgb
        + texture2D(uMap, vUv + uPx * vec2(-1., 1.)).rgb + texture2D(uMap, vUv + uPx).rgb) * .25;
      float l = max(c.r, max(c.g, c.b));
      c = min(c, vec3(8.)) * (uCut > 0. ? smoothstep(uCut, uCut + .9, l) : 1.);
      gl_FragColor = vec4(c, 1.);
    }`,
  )
  const up = pass(
    { uMap: { value: null }, uPx: { value: new THREE.Vector2() } },
    /* glsl */ `
    varying vec2 vUv; uniform sampler2D uMap; uniform vec2 uPx;
    void main() {
      vec3 c = texture2D(uMap, vUv).rgb * 2.;
      c += texture2D(uMap, vUv + uPx * vec2(1., 0.)).rgb + texture2D(uMap, vUv - uPx * vec2(1., 0.)).rgb;
      c += texture2D(uMap, vUv + uPx * vec2(0., 1.)).rgb + texture2D(uMap, vUv - uPx * vec2(0., 1.)).rgb;
      gl_FragColor = vec4(c / 6., 1.);
    }`,
    { blending: THREE.AdditiveBlending, transparent: true },
  )
  const final = pass(
    {
      uMap: { value: null },
      uGlow: { value: mips[0].texture },
      uBloom: { value: 1 },
      uT: { value: 0 },
      uRadial: { value: 0 }, // 방사 흐림 (장면 전환·타격)
      uAberr: { value: 0 },
      uShock: { value: new THREE.Vector3(0.5, 0.45, 1) }, // xy 중심, z 진행(1 = 끝)
      uImpact: { value: 0 }, // 흑백 반전에 가까운 타격 프레임
      uFlash: { value: 0 },
      uBars: { value: 0 },
      uDawn: { value: 0 },
      uCalm: { value: 0 },
    },
    /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uMap, uGlow;
    uniform float uBloom, uT, uRadial, uAberr, uImpact, uFlash, uBars, uDawn, uCalm;
    uniform vec3 uShock;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    void main() {
      vec2 uv = vUv;
      const float AR = 720. / 1280.;
      if (uShock.z < 1.) {
        vec2 d = (uv - uShock.xy) * vec2(AR, 1.);
        float r = length(d), w = uShock.z * 1.1;
        float q = (r - w) * 14.;
        float k = exp(-q * q) * (1. - uShock.z) * smoothstep(.08, .34, r); // 한가운데(고양이)는 일그러지지 않게
        uv -= normalize(d + .0001) / vec2(AR, 1.) * k * .04;
      }
      vec2 c = uv - vec2(.5, .54);
      vec3 col = texture2D(uMap, uv).rgb;
      if (uRadial > .004) {
        float j = hash(gl_FragCoord.xy + uT) * .5;
        for (int i = 1; i < 8; i++) col += texture2D(uMap, uv - c * uRadial * (float(i) + j) / 8.).rgb;
        col /= 8.;
      }
      if (uAberr > .0005) {
        col.r = mix(col.r, texture2D(uMap, uv + c * uAberr).r, .85);
        col.b = mix(col.b, texture2D(uMap, uv - c * uAberr).b, .85);
      }
      col += texture2D(uGlow, uv).rgb * uBloom;
      // 색보정: 그림자는 남색, 밝은 곳은 주황으로 살짝 민다
      float l = dot(col, vec3(.3, .59, .11));
      col *= mix(vec3(.9, .92, 1.12), vec3(1.06, 1., .93), smoothstep(0., .7, l));
      col = aces(col * mix(.92, 1.02, uDawn));
      float vig = smoothstep(1.02, .3, length((vUv - .5) * vec2(.92, 1.06)));
      col *= mix(.28, 1., vig);
      // 자막 자리는 살짝 눌러서 글자가 항상 읽히게 한다
      // (음수의 pow 는 GLSL 에서 정의되지 않아 일부 휴대폰에서 화면이 검게 나올 수 있다 → 직접 곱한다)
      vec3 band = (vUv.y - vec3(.866, .134, .71)) * vec3(13., 11., 11.);
      band = exp(-band * band);
      float cap = band.x * .3 + band.y * .42;
      cap += uCalm * .4 * band.z; // 대기 화면의 안내 문구 자리
      col *= 1. - cap;
      if (uImpact > .01) {
        float b = smoothstep(.34, .42, dot(col, vec3(.3, .5, .2)));
        col = mix(col, mix(vec3(.03, .0, .004), vec3(.95, .82, .72), b), uImpact);
      }
      col += uFlash * (1. - uImpact) * (col * 1.6 + vec3(.14, .1, .08));
      col = pow(max(col, 0.), vec3(1. / 2.2));
      col += (hash(gl_FragCoord.xy * .7 + fract(uT) * 91.) - .5) * .035;
      float bar = uBars * .072;
      col *= smoothstep(bar - .0012, bar + .0012, vUv.y) * smoothstep(bar - .0012, bar + .0012, 1. - vUv.y);
      gl_FragColor = vec4(col, 1.);
    }`,
  )
  const tri = new THREE.BufferGeometry()
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  const quad = new THREE.Mesh(tri, final)
  quad.frustumCulled = false
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const run = (m, src, target) => {
    m.uniforms.uMap.value = src.texture
    m.uniforms.uPx?.value.set(1 / src.width, 1 / src.height)
    quad.material = m
    gl.setRenderTarget(target)
    gl.render(quad, cam)
  }
  let bloom = true
  return {
    u: final.uniforms,
    /** 화질 단계가 바뀔 때만 부른다 */
    configure(scale, samples, withBloom) {
      const pw = Math.round(w * scale)
      const ph = Math.round(h * scale)
      main?.dispose()
      main = new THREE.WebGLRenderTarget(pw, ph, { ...opt, depthBuffer: true, samples })
      mips.forEach((m, i) => m.setSize(Math.ceil(pw / (4 << i)), Math.ceil(ph / (4 << i))))
      bloom = withBloom
      final.uniforms.uBloom.value = bloom ? 0.62 : 0
    },
    render(scene, camera) {
      gl.setRenderTarget(main)
      gl.clear()
      gl.render(scene, camera)
      const auto = gl.autoClear
      if (bloom) {
        down.uniforms.uCut.value = 0.75
        run(down, main, mips[0])
        down.uniforms.uCut.value = 0
        for (let i = 1; i < mips.length; i++) run(down, mips[i - 1], mips[i])
        gl.autoClear = false
        for (let i = mips.length - 1; i > 0; i--) run(up, mips[i], mips[i - 1])
        gl.autoClear = auto
      }
      run(final, main, null)
    },
  }
}
