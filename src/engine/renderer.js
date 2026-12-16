// 9:16 캔버스 무대 렌더러 — 미리보기와 영상 저장이 같은 그림을 쓰도록 한 곳에서 그린다.
import { CHARACTER_MAP } from './characters'
import { readLevel } from './audio'

export const STAGE_W = 720
export const STAGE_H = 1280
export const FONT_STACK = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui, sans-serif'
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const CHAR_X = STAGE_W / 2
const CHAR_BASE_Y = 1010
const CHAR_SCALE = 1.32

/* ------------------------------ 자막 레이아웃 ------------------------------ */
// DOM 입력창과 캔버스 자막이 같은 크기·위치를 쓰도록 캔버스 좌표계로 계산한다.
export const CAPTION = {
  top: { cy: 172, base: 46, min: 26, maxW: 600, padX: 28, color: '#fff' },
  bottom: { cy: 1094, base: 56, min: 30, maxW: 640, color: '#FFE14D' },
}
let measureCtx = null
export function captionLayout(text, which) {
  const c = CAPTION[which]
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d')
  let fs = c.base
  const t = text || ' '
  let w
  for (;;) {
    measureCtx.font = `900 ${fs}px ${FONT_STACK}`
    w = measureCtx.measureText(t).width
    if (w <= c.maxW || fs <= c.min) break
    fs -= 2
  }
  return { fs, textW: Math.min(w, c.maxW), cy: c.cy }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawCaptions(ctx, captions) {
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (captions.top?.trim()) {
    const { fs, textW, cy } = captionLayout(captions.top, 'top')
    const bw = textW + CAPTION.top.padX * 2
    const bh = fs * 1.75
    ctx.fillStyle = 'rgba(15,15,22,.88)'
    roundRect(ctx, CHAR_X - bw / 2, cy - bh / 2, bw, bh, 18)
    ctx.fill()
    ctx.font = `900 ${fs}px ${FONT_STACK}`
    ctx.fillStyle = '#fff'
    ctx.fillText(captions.top, CHAR_X, cy + 2, CAPTION.top.maxW)
  }
  if (captions.bottom?.trim()) {
    const { fs, cy } = captionLayout(captions.bottom, 'bottom')
    ctx.font = `900 ${fs}px ${FONT_STACK}`
    ctx.lineJoin = 'round'
    ctx.lineWidth = fs * 0.24
    ctx.strokeStyle = '#000'
    ctx.shadowColor = 'rgba(0,0,0,.45)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 5
    ctx.strokeText(captions.bottom, CHAR_X, cy, CAPTION.bottom.maxW)
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = CAPTION.bottom.color
    ctx.fillText(captions.bottom, CHAR_X, cy, CAPTION.bottom.maxW)
  }
}

/* ------------------------------ 렌더러 ------------------------------ */
const deg = (d) => (d * Math.PI) / 180
const mouthFromLevel = (l) => (l < 0.06 ? 0 : l < 0.2 ? 1 : l < 0.4 ? 2 : l < 0.62 ? 3 : 4)

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} sprites buildSprites() 결과
 * @param {object} live    React 와 공유하는 가변 상태(ref.current)
 */
export function createRenderer(canvas, sprites, live) {
  canvas.width = STAGE_W
  canvas.height = STAGE_H
  const ctx = canvas.getContext('2d')
  const particles = []
  const stars = Array.from({ length: 46 }, () => ({
    x: Math.random() * STAGE_W,
    y: Math.random() * STAGE_H * 0.8,
    r: 1 + Math.random() * 2.5,
    p: Math.random() * Math.PI * 2,
  }))
  let raf = 0
  let last = performance.now()
  let nextBlink = last + 1500
  let blinkUntil = 0
  let lastBeat = -1
  let ambientTimer = 0
  let level = 0

  const spawn = (char, x, y, burst) => {
    const a = burst ? Math.random() * Math.PI * 2 : 0
    const sp = burst ? 220 + Math.random() * 260 : 0
    particles.push({
      e: char.particles[(Math.random() * char.particles.length) | 0],
      x,
      y,
      vx: burst ? Math.cos(a) * sp : (Math.random() - 0.5) * 30,
      vy: burst ? Math.sin(a) * sp - 120 : -(50 + Math.random() * 60),
      g: burst ? 380 : 0,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 4,
      size: burst ? 44 + Math.random() * 30 : 30 + Math.random() * 26,
      life: burst ? 1.6 : 9,
      age: 0,
      alpha: burst ? 1 : 0.55,
    })
    if (particles.length > 70) particles.shift()
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const t = now / 1000
    const char = CHARACTER_MAP[live.charId]
    const sp = sprites[live.charId]
    const bg = char.bg

    // 음량 레벨 (빠른 어택, 느린 릴리즈)
    const target = live.analyser ? readLevel(live.analyser) : 0
    level += (target - level) * (target > level ? 0.65 : 0.2)
    live.level = level

    const play = live.play
    const playing = play && now >= play.startPerf && now <= play.endPerf
    const beats = playing ? (now - play.startPerf) / 1000 / play.beatDur : 0
    const phi = beats % 1
    const recording = live.phase === 'recording'

    /* ---------- 배경 ---------- */
    const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H)
    grad.addColorStop(0, bg.top)
    grad.addColorStop(1, bg.bottom)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)

    if (live.charId === 'alien') {
      for (const s of stars) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.5 + s.p))
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // 회전하는 집중선(선버스트)
    const rayRot = t * 0.12 + (playing ? beats * 0.12 : 0)
    const RAYS = 16
    ctx.save()
    ctx.translate(CHAR_X, 640)
    ctx.rotate(rayRot)
    ctx.fillStyle = bg.ray
    for (let i = 0; i < RAYS; i++) {
      const a0 = (i / RAYS) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 1200, a0, a0 + Math.PI / RAYS)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()

    // 비트 링 / 녹음 링
    if (playing) {
      const pulse = 1 - phi
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * pulse})`
      ctx.lineWidth = 10 * pulse + 2
      ctx.beginPath()
      ctx.arc(CHAR_X, 700, 200 + phi * 260, 0, Math.PI * 2)
      ctx.stroke()
    } else if (recording) {
      for (let i = 0; i < 3; i++) {
        const k = (t * 0.9 + i / 3) % 1
        ctx.strokeStyle = `rgba(255,70,100,${(1 - k) * (0.25 + level * 0.6)})`
        ctx.lineWidth = 6 + level * 14
        ctx.beginPath()
        ctx.arc(CHAR_X, 700, 180 + k * 260 + level * 60, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // 무대 바닥
    ctx.fillStyle = bg.floor
    ctx.beginPath()
    ctx.ellipse(CHAR_X, 1060, 420, 96, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,.18)'
    ctx.beginPath()
    ctx.ellipse(CHAR_X, 1046, 330, 58, 0, 0, Math.PI * 2)
    ctx.fill()

    /* ---------- 파티클 ---------- */
    ambientTimer -= dt
    if (ambientTimer <= 0) {
      ambientTimer = playing ? 0.35 : 0.9
      spawn(char, 40 + Math.random() * (STAGE_W - 80), STAGE_H + 30, false)
    }
    if (playing) {
      const bi = Math.floor(beats)
      if (bi !== lastBeat) {
        lastBeat = bi
        const n = now < play.voicePerf || now > play.voiceEndPerf ? 2 : 3
        for (let i = 0; i < n; i++) spawn(char, CHAR_X + (Math.random() - 0.5) * 200, 620, true)
      }
    } else lastBeat = -1

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.age += dt
      if (p.age > p.life || p.y < -80) {
        particles.splice(i, 1)
        continue
      }
      p.vy += p.g * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.rot += p.vr * dt
      const fade = Math.min(1, (p.life - p.age) / 0.5)
      ctx.globalAlpha = p.alpha * fade
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot * 0.3)
      ctx.font = `${p.size}px ${EMOJI_FONT}`
      ctx.fillText(p.e, 0, 0)
      ctx.restore()
    }
    ctx.globalAlpha = 1

    /* ---------- 캐릭터 애니메이션 파라미터 ---------- */
    let x = 0
    let y = 0
    let rot = 0
    let sx = 1
    let sy = 1
    let armL = 0
    let armR = 0
    let head = 0
    let headY = 0
    let mouth = 0

    if (playing) {
      const swing = Math.sin(beats * Math.PI)
      const bounce = Math.abs(Math.sin(phi * Math.PI))
      const hit = Math.pow(1 - phi, 4)
      y = -bounce * 42
      rot = deg(swing * 8)
      sy = 1 - hit * 0.09 + level * 0.05
      sx = 1 + hit * 0.07
      armL = deg(25 + swing * 50 + level * 20)
      armR = deg(-25 + swing * 50 - level * 20)
      head = deg(-swing * 9 + (Math.random() - 0.5) * level * 6)
      headY = -level * 10
      x = Math.sin(beats * Math.PI * 0.5) * 30
      const speaking = now >= play.voicePerf && now <= play.voiceEndPerf + 120
      mouth = speaking ? mouthFromLevel(level) : bounce > 0.6 ? 1 : 0
    } else if (recording) {
      x = (Math.random() - 0.5) * level * 28
      y = -level * 26 + Math.sin(t * 3) * 4
      rot = deg(Math.sin(t * 24) * level * 7)
      sy = 1 + level * 0.1
      sx = 1 - level * 0.04
      armL = deg(level * 65 + Math.sin(t * 9) * level * 15)
      armR = deg(-level * 65 - Math.sin(t * 9) * level * 15)
      head = deg(Math.sin(t * 17) * level * 7)
      headY = -level * 8
      mouth = mouthFromLevel(level)
    } else {
      y = Math.sin(t * 2.2) * 5
      rot = deg(Math.sin(t * 1.3) * 2)
      sy = 1 + Math.sin(t * 2.2) * 0.015
      armL = deg(Math.sin(t * 1.6) * 9)
      armR = deg(-Math.sin(t * 1.6 + 0.6) * 9)
      head = deg(Math.sin(t * 1.1) * 3)
    }

    // 눈 깜빡임
    if (now > nextBlink) {
      blinkUntil = now + 130
      nextBlink = now + 1800 + Math.random() * 3200
    }
    const blink = now < blinkUntil ? 1 : 0

    /* ---------- 그림자 + 캐릭터 ---------- */
    ctx.fillStyle = 'rgba(0,0,0,.2)'
    ctx.beginPath()
    ctx.ellipse(CHAR_X + x, CHAR_BASE_Y + 6, 150 * (1 + y / 160), 24 * (1 + y / 200), 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(CHAR_X + x, CHAR_BASE_Y + y)
    ctx.rotate(rot)
    ctx.scale(CHAR_SCALE * sx, CHAR_SCALE * sy)
    // 이 아래부터 SVG viewBox 좌표계(발 아래 = (200, 480) 이 원점)
    const OX = -200
    const OY = -480
    const layer = (img, pivot, angle, dy = 0) => {
      ctx.save()
      if (pivot) {
        const px = pivot[0] + OX
        const py = pivot[1] + OY + dy
        ctx.translate(px, py)
        ctx.rotate(angle)
        ctx.translate(-px, -py)
      }
      ctx.drawImage(img, OX, OY + dy, 400, 500)
      ctx.restore()
    }
    layer(sp.body)
    layer(sp.armL, char.pivots.armL, armL)
    layer(sp.armR, char.pivots.armR, armR)
    layer(sp.head[blink][mouth], char.pivots.neck, head, headY)
    ctx.restore()

    /* ---------- 오버레이 ---------- */
    if (playing) {
      // 비트 플래시
      ctx.fillStyle = `rgba(255,255,255,${Math.pow(1 - phi, 6) * 0.1})`
      ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    }
    if (recording) {
      const a = 0.25 + level * 0.5
      const vg = ctx.createRadialGradient(CHAR_X, 640, 420, CHAR_X, 640, 860)
      vg.addColorStop(0, 'rgba(255,40,80,0)')
      vg.addColorStop(1, `rgba(255,40,80,${a})`)
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    }

    if (live.drawCaptions) {
      drawCaptions(ctx, live.captions)
      ctx.font = `800 26px ${FONT_STACK}`
      ctx.textAlign = 'right'
      ctx.fillStyle = 'rgba(255,255,255,.85)'
      ctx.shadowColor = 'rgba(0,0,0,.5)'
      ctx.shadowBlur = 6
      ctx.fillText('🎬 따라쟁이 릴스', STAGE_W - 28, STAGE_H - 40)
      ctx.shadowColor = 'transparent'
    }

    // 재생 진행 바 (스토리/릴스 스타일)
    if (play && now <= play.endPerf + 200) {
      const prog = Math.max(0, Math.min(1, (now - play.startPerf) / (play.endPerf - play.startPerf)))
      ctx.fillStyle = 'rgba(255,255,255,.35)'
      roundRect(ctx, 28, 24, STAGE_W - 56, 7, 4)
      ctx.fill()
      ctx.fillStyle = '#fff'
      roundRect(ctx, 28, 24, Math.max(7, (STAGE_W - 56) * prog), 7, 4)
      ctx.fill()
    }

    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}
