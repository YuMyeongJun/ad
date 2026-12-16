// 셀카 필터용 SVG 스티커 (제시어별 귀·코·모자). 얼굴이 화면 중앙에 있다고 가정하고 400×400 박스에 맞춰 그린다.
// 박스 기준: 얼굴 중심 (200, 215), 얼굴 반지름 약 120.
import { svgDataUrl } from './characters'

const L = '#26263A'
const s = (w = 6) => `stroke="${L}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`
const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="800" height="800">${inner}</svg>`

const STICKERS = {
  // 🐮 젖소: 뿔 + 귀 + 분홍 주둥이
  cow: `
    <path d="M118 78 Q96 30 128 14 Q132 52 152 70 Z" fill="#FFF3D6" ${s()}/>
    <path d="M282 78 Q304 30 272 14 Q268 52 248 70 Z" fill="#FFF3D6" ${s()}/>
    <ellipse cx="62" cy="118" rx="48" ry="27" transform="rotate(-22 62 118)" fill="#fff" ${s()}/>
    <ellipse cx="60" cy="120" rx="28" ry="14" transform="rotate(-22 60 120)" fill="#FFB7C5"/>
    <ellipse cx="338" cy="118" rx="48" ry="27" transform="rotate(22 338 118)" fill="#2B2B36" ${s()}/>
    <ellipse cx="340" cy="120" rx="28" ry="14" transform="rotate(22 340 120)" fill="#FFB7C5"/>
    <ellipse cx="200" cy="262" rx="62" ry="40" fill="#FFB7C5" ${s()}/>
    <ellipse cx="178" cy="260" rx="9" ry="13" fill="${L}"/><ellipse cx="222" cy="260" rx="9" ry="13" fill="${L}"/>
    <ellipse cx="176" cy="238" rx="16" ry="6" fill="#fff" opacity=".6"/>`,
  // 🐔 수탉: 볏 + 부리 + 턱볏
  rooster: `
    <path d="M150 92 Q132 30 170 44 Q176 6 206 34 Q238 4 240 48 Q276 36 252 96 Z" fill="#FF3B4E" ${s()}/>
    <path d="M168 232 L232 232 L200 292 Z" fill="#FFC93C" ${s()}/>
    <path d="M172 246 L228 246" ${s(4)}/>
    <path d="M186 300 Q178 344 200 356 Q222 344 214 300 Z" fill="#FF3B4E" ${s()}/>`,
  // 🚨 경찰차: 경광등 달린 모자 + 콧수염
  siren: `
    <rect x="176" y="4" width="48" height="38" rx="14" fill="#FF3B4E" ${s()}/>
    <path d="M186 14 h10" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    <path d="M150 20 l-22 -10 M250 20 l22 -10 M144 44 l-26 0 M256 44 l26 0" stroke="#FFD84D" stroke-width="6" stroke-linecap="round"/>
    <path d="M96 100 Q100 38 200 38 Q300 38 304 100 Z" fill="#2B3F73" ${s()}/>
    <path d="M70 112 Q200 78 330 112 Q336 132 200 122 Q64 132 70 112 Z" fill="#17213F" ${s()}/>
    <path d="M200 56 l12 9 l-4 15 h-16 l-4 -15 Z" fill="#FFD84D" ${s(4)}/>
    <path d="M200 268 Q170 250 140 272 Q150 296 200 282 Q250 296 260 272 Q230 250 200 268 Z" fill="#3A2B22" ${s(5)}/>`,
  // 🚗 경운기: 밀짚모자 + 빨간 코
  tractor: `
    <path d="M40 104 Q200 62 360 104 Q372 130 200 120 Q28 130 40 104 Z" fill="#E9C46A" ${s()}/>
    <path d="M108 100 Q112 22 200 22 Q288 22 292 100 Q200 82 108 100 Z" fill="#F4D58D" ${s()}/>
    <path d="M110 88 Q200 68 290 88" fill="none" stroke="#E84855" stroke-width="12"/>
    <path d="M130 50 l16 16 M170 34 l10 20 M222 32 l-8 20 M262 48 l-16 16" stroke="#D4A94A" stroke-width="4" stroke-linecap="round"/>
    <circle cx="200" cy="252" r="30" fill="#FF4D4D" ${s()}/>
    <ellipse cx="190" cy="240" rx="10" ry="6" fill="#fff" opacity=".7"/>
    <path d="M300 300 q14 -16 0 -32 q-14 -16 0 -32" fill="none" stroke="#C9CCD6" stroke-width="7" stroke-linecap="round" opacity=".8"/>`,
  // 🛸 UFO: 더듬이 + 이마의 세 번째 눈
  ufo: `
    <path d="M150 96 Q126 56 112 22" fill="none" ${s(8)}/>
    <path d="M250 96 Q274 56 288 22" fill="none" ${s(8)}/>
    <circle cx="110" cy="18" r="17" fill="#FF5FA2" ${s()}/>
    <circle cx="290" cy="18" r="17" fill="#A6F27C" ${s()}/>
    <ellipse cx="200" cy="112" rx="38" ry="30" fill="#fff" ${s()}/>
    <circle cx="206" cy="116" r="15" fill="${L}"/><circle cx="211" cy="110" r="5" fill="#fff"/>
    <ellipse cx="200" cy="262" rx="20" ry="13" fill="#A6F27C" ${s()}/>
    <circle cx="193" cy="262" r="3" fill="${L}"/><circle cx="207" cy="262" r="3" fill="${L}"/>`,
}

export async function buildStickers() {
  const out = {}
  await Promise.all(
    Object.entries(STICKERS).map(
      ([id, inner]) =>
        new Promise((resolve, reject) => {
          const img = new Image()
          img.onload = () => {
            out[id] = img
            resolve()
          }
          img.onerror = reject
          img.src = svgDataUrl(wrap(inner))
        }),
    ),
  )
  return out
}
