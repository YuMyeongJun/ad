// 캐릭터 SVG 일러스트 정의
// 모든 레이어는 같은 viewBox(0 0 400 500)를 공유하고, 캔버스에서 피벗 기준으로 회전/이동시켜 애니메이션한다.
// head 레이어는 [눈 깜빡임 0/1] × [입 모양 0~4] 조합으로 미리 만들어 둔다.

export const VB_W = 400
export const VB_H = 500

const svg = (inner, scale = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${VB_H}" width="${VB_W * scale}" height="${VB_H * scale}">${inner}</svg>`

// 공통 입 모양: level 0 은 캐릭터별 닫힌 입, 1~4 는 점점 크게 벌린 입
const MOUTH_SIZES = [null, [15, 8], [19, 13], [23, 19], [26, 26]]

function openMouth({ cx, cy, level, id, line, inside = '#6B1E2E', tongue = '#FF6F8B', tooth = false, teeth = false }) {
  const [w, h] = MOUTH_SIZES[level]
  const d = `M${cx - w} ${cy} L${cx + w} ${cy} Q${cx + w} ${cy + 2 * h} ${cx} ${cy + 2 * h} Q${cx - w} ${cy + 2 * h} ${cx - w} ${cy} Z`
  const clip = `m-${id}-${level}`
  return `
    <defs><clipPath id="${clip}"><path d="${d}"/></clipPath></defs>
    <path d="${d}" fill="${inside}"/>
    <g clip-path="url(#${clip})">
      <ellipse cx="${cx}" cy="${cy + 2 * h}" rx="${w * 0.75}" ry="${h * 0.85}" fill="${tongue}"/>
      ${tooth ? `<rect x="${cx - 7}" y="${cy - 2}" width="14" height="${Math.min(12, h + 2)}" rx="3" fill="#fff"/>` : ''}
      ${teeth ? `<rect x="${cx - w}" y="${cy - 2}" width="${w * 2}" height="${Math.min(7, h * 0.5 + 2)}" fill="#fff"/>` : ''}
    </g>
    <path d="${d}" fill="none" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>`
}

/* ------------------------------------------------------------------ */
/* 🦖 귀여운 아기공룡                                                    */
/* ------------------------------------------------------------------ */
const DINO = (() => {
  const L = '#2D3A2E'
  const body = '#7ED957'
  const belly = '#FFF3B0'
  const spike = '#FF9F43'
  const sw = (w) => `stroke="${L}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
  const s = sw(6)

  const bodyLayer = `
    <path d="M262 362 Q342 352 376 296 Q368 384 268 424 Z" fill="${body}" ${s}/>
    <path d="M318 336 l10 -18 l8 16 Z M346 318 l12 -16 l5 18 Z" fill="${spike}" ${sw(4)}/>
    <ellipse cx="152" cy="452" rx="40" ry="28" fill="${body}" ${s}/>
    <ellipse cx="248" cy="452" rx="40" ry="28" fill="${body}" ${s}/>
    <path d="M132 462 h8 M150 466 h8 M168 462 h8 M228 462 h8 M246 466 h8 M264 462 h8" stroke="${L}" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="200" cy="372" rx="96" ry="88" fill="${body}" ${s}/>
    <ellipse cx="200" cy="388" rx="60" ry="58" fill="${belly}"/>
    <path d="M168 360 q32 10 64 0 M164 388 q36 10 72 0 M170 416 q30 8 60 0" stroke="#E8D98A" stroke-width="4" fill="none" stroke-linecap="round"/>`

  const armL = `<ellipse cx="110" cy="360" rx="20" ry="32" transform="rotate(38 110 360)" fill="${body}" ${s}/>
    <path d="M90 378 l-6 6 M98 386 l-4 8" stroke="${L}" stroke-width="4" stroke-linecap="round"/>`
  const armR = `<ellipse cx="290" cy="360" rx="20" ry="32" transform="rotate(-38 290 360)" fill="${body}" ${s}/>
    <path d="M310 378 l6 6 M302 386 l4 8" stroke="${L}" stroke-width="4" stroke-linecap="round"/>`

  const head = (blink, level) => `
    <path d="M140 112 L160 62 L182 104 Z M182 100 L204 46 L226 100 Z M222 104 L246 60 L262 114 Z" fill="${spike}" ${s}/>
    <ellipse cx="200" cy="200" rx="120" ry="106" fill="${body}" ${s}/>
    <ellipse cx="200" cy="150" rx="60" ry="22" fill="#9BE77A" opacity=".7"/>
    ${blink
      ? `<path d="M136 194 Q155 210 174 194 M226 194 Q245 210 264 194" fill="none" ${s}/>`
      : `<ellipse cx="155" cy="190" rx="17" ry="23" fill="${L}"/>
         <ellipse cx="245" cy="190" rx="17" ry="23" fill="${L}"/>
         <circle cx="149" cy="181" r="7" fill="#fff"/><circle cx="161" cy="199" r="3.5" fill="#fff"/>
         <circle cx="239" cy="181" r="7" fill="#fff"/><circle cx="251" cy="199" r="3.5" fill="#fff"/>`}
    <ellipse cx="118" cy="232" rx="19" ry="11" fill="#FF8FAB" opacity=".75"/>
    <ellipse cx="282" cy="232" rx="19" ry="11" fill="#FF8FAB" opacity=".75"/>
    <circle cx="190" cy="226" r="3.5" fill="${L}"/><circle cx="210" cy="226" r="3.5" fill="${L}"/>
    ${level === 0
      ? `<path d="M178 246 Q200 266 222 246" fill="none" ${s}/>`
      : openMouth({ cx: 200, cy: 244, level, id: 'dino' + blink, line: L, teeth: false, tooth: true })}`

  return {
    id: 'dino',
    emoji: '🦖',
    name: '아기공룡',
    tag: '귀여운',
    full: '귀여운 아기공룡',
    layers: { body: bodyLayer, armL, armR, head },
    pivots: { armL: [128, 335], armR: [272, 335], neck: [200, 292] },
    bg: { top: '#0B1A24', bottom: '#12102A', glow: '70,230,190', glow2: '80,160,255', floor: '90,240,200' },
    particles: ['🍼', '⭐', '🌈', '🍭', '💖'],
    captions: { top: '우리 애기 옹알이 대폭발 🍼', bottom: '엄마 이거 들어봐요!!' },
  }
})()

/* ------------------------------------------------------------------ */
/* 🐱 킹받는 직장인 고양이                                                */
/* ------------------------------------------------------------------ */
const CAT = (() => {
  const L = '#262A35'
  const fur = '#B9C1CF'
  const stripe = '#7E889A'
  const suit = '#30405F'
  const sw = (w) => `stroke="${L}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
  const s = sw(6)

  const bodyLayer = `
    <path d="M276 420 Q346 420 336 352 Q330 318 352 302" fill="none" stroke="${L}" stroke-width="30" stroke-linecap="round"/>
    <path d="M276 420 Q346 420 336 352 Q330 318 352 302" fill="none" stroke="${fur}" stroke-width="18" stroke-linecap="round"/>
    <path d="M332 342 l12 4 M336 324 l12 2" stroke="${stripe}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="166" cy="466" rx="32" ry="15" fill="#1B1B22" ${s}/>
    <ellipse cx="234" cy="466" rx="32" ry="15" fill="#1B1B22" ${s}/>
    <path d="M152 410 L150 458 L192 458 L198 420 L202 420 L208 458 L250 458 L248 410 Z" fill="#232F48" ${s}/>
    <path d="M118 440 Q108 330 162 298 L238 298 Q292 330 282 440 Z" fill="${suit}" ${s}/>
    <path d="M168 300 L200 384 L232 300 Z" fill="#FFFFFF" ${sw(5)}/>
    <path d="M168 300 L186 350 L160 340 Z M232 300 L214 350 L240 340 Z" fill="#3C5078" ${sw(4)}/>
    <path d="M192 306 L208 306 L213 320 L205 372 L200 382 L195 372 L187 320 Z" fill="#E84855" ${sw(4)}/>
    <path d="M190 330 l20 -8 M188 346 l22 -8" stroke="#FFB3BC" stroke-width="3" stroke-linecap="round"/>
    <path d="M178 300 Q200 330 246 352" fill="none" stroke="#4DA3FF" stroke-width="4"/>
    <rect x="232" y="350" width="34" height="44" rx="5" fill="#fff" ${sw(4)}/>
    <rect x="238" y="356" width="22" height="16" rx="3" fill="#BFDFFF"/>
    <path d="M238 380 h22 M238 386 h14" stroke="#9AA3B5" stroke-width="3" stroke-linecap="round"/>`

  const armL = `
    <path d="M140 318 L116 398" stroke="${L}" stroke-width="38" stroke-linecap="round"/>
    <path d="M140 318 L116 398" stroke="${suit}" stroke-width="26" stroke-linecap="round"/>
    <circle cx="113" cy="408" r="17" fill="${fur}" ${sw(5)}/>`
  const armR = `
    <path d="M260 318 L288 390" stroke="${L}" stroke-width="38" stroke-linecap="round"/>
    <path d="M260 318 L288 390" stroke="${suit}" stroke-width="26" stroke-linecap="round"/>
    <path d="M288 346 q8 -12 -2 -24 M304 346 q8 -12 -2 -24" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".9"/>
    <path d="M276 362 L316 362 L312 412 L280 412 Z" fill="#fff" ${sw(5)}/>
    <rect x="272" y="354" width="48" height="12" rx="4" fill="#5B3A29" ${sw(4)}/>
    <rect x="279" y="378" width="35" height="14" fill="#C98B5A"/>
    <circle cx="288" cy="398" r="17" fill="${fur}" ${sw(5)}/>`

  const head = (blink, level) => `
    <path d="M108 146 L122 48 L188 108 Z" fill="${fur}" ${s}/>
    <path d="M292 146 L278 48 L212 108 Z" fill="${fur}" ${s}/>
    <path d="M128 128 L134 78 L168 110 Z M272 128 L266 78 L232 110 Z" fill="#FFB7C5"/>
    <ellipse cx="200" cy="200" rx="114" ry="96" fill="${fur}" ${s}/>
    <path d="M184 112 L187 138 M200 108 L200 138 M216 112 L213 138 M92 196 l22 4 M92 214 l20 0 M308 196 l-22 4 M308 214 l-20 0" stroke="${stripe}" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="200" cy="240" rx="50" ry="33" fill="#F4F5F8"/>
    ${blink
      ? `<path d="M130 196 L180 196 M220 196 L270 196" fill="none" ${s}/>`
      : `<defs>
           <clipPath id="ceL${level}"><ellipse cx="155" cy="196" rx="25" ry="19"/></clipPath>
           <clipPath id="ceR${level}"><ellipse cx="245" cy="196" rx="25" ry="19"/></clipPath>
         </defs>
         <ellipse cx="155" cy="196" rx="25" ry="19" fill="#FFF7C2"/>
         <ellipse cx="245" cy="196" rx="25" ry="19" fill="#FFF7C2"/>
         <g clip-path="url(#ceL${level})"><circle cx="166" cy="202" r="9" fill="${L}"/><rect x="120" y="170" width="70" height="24" fill="${fur}"/></g>
         <g clip-path="url(#ceR${level})"><circle cx="256" cy="202" r="9" fill="${L}"/><rect x="210" y="170" width="70" height="24" fill="${fur}"/></g>
         <ellipse cx="155" cy="196" rx="25" ry="19" fill="none" ${sw(5)}/>
         <ellipse cx="245" cy="196" rx="25" ry="19" fill="none" ${sw(5)}/>
         <path d="M129 194 L181 194 M219 194 L271 194" ${sw(6)}/>`}
    <path d="M128 158 L178 168 M222 170 L272 154" ${sw(7)}/>
    <path d="M138 220 Q155 228 172 220 M228 220 Q245 228 262 220" fill="none" stroke="#8E7CC3" stroke-width="4" stroke-linecap="round" opacity=".8"/>
    <path d="M191 222 L209 222 L200 233 Z" fill="#FF8FA3" ${sw(4)}/>
    <path d="M150 238 L94 228 M150 250 L94 256 M250 238 L306 228 M250 250 L306 256" stroke="${L}" stroke-width="3.5" stroke-linecap="round"/>
    ${level === 0
      ? `<path d="M178 240 Q189 254 200 240 Q211 254 222 240" fill="none" ${sw(5)}/>`
      : openMouth({ cx: 200, cy: 241, level, id: 'cat' + blink, line: L, teeth: true })}`

  return {
    id: 'cat',
    emoji: '🐱',
    name: '직장냥이',
    tag: '킹받는',
    full: '킹받는 직장인 고양이',
    layers: { body: bodyLayer, armL, armR, head },
    pivots: { armL: [140, 318], armR: [260, 318], neck: [200, 298] },
    bg: { top: '#1C1030', bottom: '#0F1024', glow: '255,110,170', glow2: '255,170,90', floor: '255,130,190' },
    particles: ['☕', '💼', '📎', '💸', '⏰'],
    captions: { top: '오늘도 칼퇴 기원합니다 🙏', bottom: '부장님 저 먼저 들어가보겠습니다' },
  }
})()

/* ------------------------------------------------------------------ */
/* 👽 병맛 외계인                                                       */
/* ------------------------------------------------------------------ */
const ALIEN = (() => {
  const L = '#24233A'
  const skin = '#A6F27C'
  const suit = '#8E5CF7'
  const sw = (w) => `stroke="${L}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
  const s = sw(6)

  const noodle = (d, w = 14) =>
    `<path d="${d}" fill="none" stroke="${L}" stroke-width="${w + 10}" stroke-linecap="round" stroke-linejoin="round"/>
     <path d="${d}" fill="none" stroke="${skin}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`

  const bodyLayer = `
    ${noodle('M184 420 Q170 444 174 470')}
    ${noodle('M216 420 Q236 444 230 470')}
    <ellipse cx="168" cy="474" rx="24" ry="12" fill="#5A35C4" ${sw(5)}/>
    <ellipse cx="238" cy="474" rx="24" ry="12" fill="#5A35C4" ${sw(5)}/>
    <path d="M158 432 Q146 334 200 318 Q254 334 242 432 Z" fill="${suit}" ${s}/>
    <path d="M152 404 Q200 416 248 404" fill="none" stroke="#FFE14D" stroke-width="8"/>
    <circle cx="200" cy="364" r="16" fill="#FFE14D" ${sw(4)}/>
    <path d="M190 366 q10 -12 20 0 M186 368 h28" stroke="${L}" stroke-width="3" fill="none" stroke-linecap="round"/>`

  const armL = `${noodle('M166 344 Q120 350 126 390 Q132 422 96 432', 13)}
    <circle cx="92" cy="434" r="13" fill="${skin}" ${sw(5)}/>
    <path d="M80 428 l-10 -6 M80 440 l-12 2 M90 448 l-4 10" stroke="${L}" stroke-width="5" stroke-linecap="round"/>`
  const armR = `${noodle('M234 344 Q282 336 290 300 Q296 272 320 262', 13)}
    <circle cx="324" cy="260" r="13" fill="${skin}" ${sw(5)}/>
    <path d="M330 248 l6 -10 M336 258 l11 -4 M334 270 l10 4" stroke="${L}" stroke-width="5" stroke-linecap="round"/>`

  const head = (blink, level) => `
    <path d="M168 112 Q150 80 140 42" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/>
    <path d="M234 110 Q258 70 272 32" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="138" cy="36" r="14" fill="#FF5FA2" ${sw(5)}/>
    <circle cx="273" cy="27" r="14" fill="#FFE14D" ${sw(5)}/>
    <path d="M200 96 C302 96 332 190 302 252 C276 302 236 318 200 318 C164 318 124 302 98 252 C68 190 98 96 200 96 Z" fill="${skin}" ${s}/>
    <path d="M150 128 Q200 108 250 128" fill="none" stroke="#C9FFAE" stroke-width="10" stroke-linecap="round" opacity=".8"/>
    ${blink
      ? `<path d="M164 184 Q200 204 236 184 M116 210 L146 210 M250 204 Q268 214 288 204" fill="none" ${s}/>`
      : `<ellipse cx="200" cy="182" rx="40" ry="44" fill="#fff" ${s}/>
         <circle cx="212" cy="192" r="19" fill="${L}"/><circle cx="218" cy="184" r="6" fill="#fff"/>
         <circle cx="131" cy="208" r="16" fill="#fff" ${sw(5)}/>
         <circle cx="125" cy="213" r="7" fill="${L}"/>
         <circle cx="268" cy="202" r="21" fill="#fff" ${sw(5)}/>
         <circle cx="277" cy="196" r="9" fill="${L}"/><circle cx="280" cy="193" r="3" fill="#fff"/>`}
    <path d="M110 240 q8 -8 16 0 q8 8 16 0 M258 240 q8 -8 16 0 q8 8 16 0" fill="none" stroke="#FF7DB0" stroke-width="4" stroke-linecap="round"/>
    ${level === 0
      ? `<path d="M168 266 Q178 276 188 266 Q198 256 208 266 Q218 276 230 264" fill="none" ${sw(5)}/>`
      : openMouth({ cx: 200, cy: 262, level, id: 'alien' + blink, line: L, inside: '#3B1B5A', tongue: '#FF5FA2', tooth: true })}`

  return {
    id: 'alien',
    emoji: '👽',
    name: '외계인',
    tag: '병맛',
    full: '병맛 외계인',
    layers: { body: bodyLayer, armL, armR, head },
    pivots: { armL: [166, 344], armR: [234, 344], neck: [200, 316] },
    bg: { top: '#150F38', bottom: '#0B1030', glow: '140,110,255', glow2: '70,200,255', floor: '150,130,255' },
    particles: ['🛸', '⭐', '🪐', '👾', '✨'],
    captions: { top: '지구 정복 브리핑 👽', bottom: '지구인... 생각보다 귀엽잖아?' },
  }
})()

/* 🐱 3D 직장냥이 — 그림은 cat3d.js 가 그리고, 자막·배경·파티클·BGM 은 직장냥이 것을 그대로 쓴다.
   3D 를 불러오는 동안이나 지원하지 않는 기기에서는 2D 직장냥이 그림(base)으로 보인다. */
const CAT3D = { ...CAT, id: 'cat3d', base: 'cat', is3d: true, tag: '입체', name: '3D 냥이', full: '3D 직장인 고양이' }

export const CHARACTERS = [DINO, CAT, CAT3D, ALIEN]
export const CHARACTER_MAP = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]))

export function svgString(char, layer, scale = 1, blink = 0, level = 0) {
  const inner = layer === 'head' ? char.layers.head(blink, level) : char.layers[layer]
  return svg(inner, scale)
}

export function svgDataUrl(markup) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup)
}

/** 미리보기용 썸네일(머리만) */
export function thumbnailUrl(char) {
  const inner = `<g transform="translate(0 -10)">${char.layers.head(0, 0)}</g>`
  const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 20 280 310">${inner}</svg>`
  return svgDataUrl(markup)
}

/** 랜딩 페이지용 전신 일러스트 (모든 레이어를 합친 정적 SVG) */
export function fullBodyUrl(char, level = 0) {
  const L = char.layers
  return svgDataUrl(svg(`${L.body}${L.armL}${L.armR}${L.head(0, level)}`))
}

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/** SVG 레이어를 오프스크린 캔버스로 래스터화 (매 프레임 SVG 재해석을 피해 성능 확보) */
async function rasterize(markup, scale) {
  const img = await loadImage(svgDataUrl(markup))
  const c = document.createElement('canvas')
  c.width = VB_W * scale
  c.height = VB_H * scale
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  return c
}

let spriteCache = null
/** 모든 캐릭터 스프라이트 (한 번만 만들어 재사용) */
export function buildSprites(scale = 1.6) {
  if (!spriteCache) spriteCache = buildSpritesOnce(scale).catch((e) => {
    spriteCache = null
    throw e
  })
  return spriteCache
}

async function buildSpritesOnce(scale) {
  const out = {}
  await Promise.all(
    CHARACTERS.filter((c) => !c.base).map(async (char) => {
      const [body, armL, armR] = await Promise.all(
        ['body', 'armL', 'armR'].map((l) => rasterize(svgString(char, l, scale), scale)),
      )
      const head = [[], []]
      await Promise.all(
        [0, 1].flatMap((blink) =>
          [0, 1, 2, 3, 4].map(async (level) => {
            head[blink][level] = await rasterize(svgString(char, 'head', scale, blink, level), scale)
          }),
        ),
      )
      out[char.id] = { body, armL, armR, head }
    }),
  )
  for (const c of CHARACTERS) if (c.base) out[c.id] = out[c.base]
  return out
}
