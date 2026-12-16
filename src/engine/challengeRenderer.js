// 성대모사 챌린지 무대 렌더러 (720×1280)
// - perfCanvas: 도전자 화면(셀카+필터 또는 아바타). 이 캔버스를 따로 녹화해 듀엣/릴스에서 다시 재생한다.
// - 메인 캔버스: 장면(scene)에 따라 제시음 카드 / 도전 화면 / 점수 공개 / 2분할 듀엣 / 릴스 타임라인을 그린다.
import { CHARACTER_MAP } from './characters'
import { CUE_MAP } from './cues'
import { readLevel } from './audio'
import { STAGE_W, STAGE_H, FONT_STACK, EMOJI_FONT, roundRect, drawCharacter, idlePose, talkPose } from './renderer'

export const PERF_W = 540
export const PERF_H = 960
const FACE = { x: PERF_W / 2, y: PERF_H * 0.42 } // 셀카에서 얼굴이 있다고 가정하는 위치

const waveBuf = new Float32Array(1024)

function drawCover(ctx, src, sw, sh, dx, dy, dw, dh, focusY = 0.5) {
  if (!sw || !sh) return
  const scale = Math.max(dw / sw, dh / sh)
  const cw = dw / scale
  const ch = dh / scale
  const sx = (sw - cw) / 2
  const sy = Math.max(0, Math.min(sh - ch, sh * focusY - ch / 2))
  ctx.drawImage(src, sx, sy, cw, ch, dx, dy, dw, dh)
}

function wrapText(ctx, text, maxW) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    const test = line ? line + ' ' + word : word
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

function pill(ctx, text, cx, cy, fs, { fill = 'rgba(13,14,18,.55)', stroke = 'rgba(255,255,255,.3)', color = '#fff', weight = 800 } = {}) {
  ctx.font = `${weight} ${fs}px ${FONT_STACK}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const w = ctx.measureText(text).width + fs * 1.5
  const h = fs * 1.9
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = stroke
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fillText(text, cx, cy + 1)
  return w
}

export function createChallengeRenderer(canvas, sprites, stickers, live) {
  canvas.width = STAGE_W
  canvas.height = STAGE_H
  const ctx = canvas.getContext('2d')
  const perf = document.createElement('canvas')
  perf.width = PERF_W
  perf.height = PERF_H
  const pctx = perf.getContext('2d')
  live.perfCanvas = perf

  let raf = 0
  let level = 0
  let nextBlink = performance.now() + 1500
  let blinkUntil = 0
  const bars = new Float32Array(40)

  /* ---------------- 도전자 화면 ---------------- */
  function drawAvatarScene(c, w, h, cue, t, lvl, now, talking) {
    const char = CHARACTER_MAP[cue.charId]
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, char.bg.top)
    g.addColorStop(1, char.bg.bottom)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const glow = c.createRadialGradient(w / 2, h * 0.56, 20, w / 2, h * 0.56, h * 0.5)
    glow.addColorStop(0, `rgba(${char.bg.glow},${0.6 + lvl * 0.25})`)
    glow.addColorStop(1, `rgba(${char.bg.glow},0)`)
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)
    if (now > nextBlink) {
      blinkUntil = now + 130
      nextBlink = now + 1800 + Math.random() * 3000
    }
    const pose = talking ? talkPose(t, lvl) : idlePose(t)
    drawCharacter(c, sprites[cue.charId], char, pose, now < blinkUntil ? 1 : 0, w / 2, h * 0.85, (w / 720) * 1.18)
  }

  function drawPerf(now, t, cue) {
    const c = pctx
    const lvl = level
    c.setTransform(1, 0, 0, 1, 0, 0)
    const v = live.camVideo
    if (live.camMode !== 'selfie') {
      drawAvatarScene(c, PERF_W, PERF_H, cue, t, lvl, now, true)
      return
    }
    c.fillStyle = '#0d0e12'
    c.fillRect(0, 0, PERF_W, PERF_H)
    if (!v || v.readyState < 2) {
      c.fillStyle = 'rgba(255,255,255,.5)'
      c.font = `600 26px ${FONT_STACK}`
      c.textAlign = 'center'
      c.fillText('카메라 켜는 중…', PERF_W / 2, PERF_H / 2)
      return
    }
    const filter = live.filter
    const drawCam = (scale = 1) => {
      c.save()
      c.translate(FACE.x, FACE.y)
      c.scale(-scale, scale) // 거울 모드
      c.translate(-FACE.x, -FACE.y)
      drawCover(c, v, v.videoWidth, v.videoHeight, 0, 0, PERF_W, PERF_H)
      c.restore()
    }

    c.save()
    if (filter === 'shake') {
      // 3) 킹받는 흔들림: 소리가 클수록 지진처럼 흔들린다
      const a = lvl * 34
      c.translate(PERF_W / 2 + (Math.random() - 0.5) * a, PERF_H / 2 + (Math.random() - 0.5) * a)
      c.rotate((Math.random() - 0.5) * lvl * 0.12)
      c.scale(1.1 + lvl * 0.08, 1.1 + lvl * 0.08)
      c.translate(-PERF_W / 2, -PERF_H / 2)
    }
    drawCam(1)
    if (filter === 'bulge') {
      // 1) 왕방울 확대: 중앙을 여러 겹의 원으로 잘라 안쪽일수록 더 크게 그려 볼록렌즈를 흉내낸다
      const R = 250
      const strength = 0.22 + lvl * 1.1
      const RINGS = 16
      for (let i = 1; i <= RINGS; i++) {
        const k = i / RINGS
        c.save()
        c.beginPath()
        c.arc(FACE.x, FACE.y, R * (1 - k * 0.82), 0, Math.PI * 2)
        c.clip()
        drawCam(1 + strength * Math.pow(k, 1.25))
        c.restore()
      }
    }
    c.restore()

    if (filter === 'sticker') {
      // 2) 제시어에 맞는 귀·코 스티커
      const img = stickers[cue.id]
      if (img) {
        const size = 430 * (1 + lvl * 0.16)
        c.save()
        c.translate(FACE.x, FACE.y + Math.sin(t * 3) * 5 - lvl * 14)
        c.rotate(Math.sin(t * 2.2) * 0.04 + (Math.random() - 0.5) * lvl * 0.08)
        c.drawImage(img, -size / 2, -size * 0.54, size, size)
        c.restore()
      }
    }
    if (filter === 'shake') {
      // 테두리 불꽃
      const edge = c.createRadialGradient(PERF_W / 2, PERF_H / 2, PERF_H * 0.3, PERF_W / 2, PERF_H / 2, PERF_H * 0.62)
      edge.addColorStop(0, 'rgba(255,80,0,0)')
      edge.addColorStop(1, `rgba(255,${60 + lvl * 80},0,${0.25 + lvl * 0.55})`)
      c.fillStyle = edge
      c.fillRect(0, 0, PERF_W, PERF_H)
      c.fillStyle = '#fff'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      const n = 9
      for (let i = 0; i < n; i++) {
        const fl = 0.6 + 0.4 * Math.sin(t * 9 + i * 1.7)
        const size = (46 + lvl * 70) * fl
        c.font = `${size}px ${EMOJI_FONT}`
        const x = ((i + 0.5) / n) * PERF_W
        c.globalAlpha = 0.55 + lvl * 0.45
        c.fillText('🔥', x, PERF_H - size * 0.38)
        c.fillText('🔥', x, size * 0.3)
        if (i % 2 === 0) {
          const y = ((i + 1) / (n + 1)) * PERF_H
          c.fillText('🔥', size * 0.3, y)
          c.fillText('🔥', PERF_W - size * 0.3, y)
        }
      }
      c.globalAlpha = 1
    }
  }

  /* ---------------- 공용 그리기 ---------------- */
  function drawWave(y, h, alpha = 1) {
    const an = live.analyser
    const n = bars.length
    if (an) {
      const buf = waveBuf.subarray(0, Math.min(waveBuf.length, an.fftSize))
      an.getFloatTimeDomainData(buf)
      const step = Math.floor(buf.length / n)
      for (let i = 0; i < n; i++) {
        let m = 0
        for (let j = 0; j < step; j++) m = Math.max(m, Math.abs(buf[i * step + j]))
        bars[i] += (Math.min(1, m * 2.4) - bars[i]) * 0.45
      }
    } else for (let i = 0; i < n; i++) bars[i] *= 0.85
    const W = 560
    const x0 = (STAGE_W - W) / 2
    const bw = W / n
    const g = ctx.createLinearGradient(x0, 0, x0 + W, 0)
    g.addColorStop(0, '#7C5CFF')
    g.addColorStop(0.5, '#FF4D8D')
    g.addColorStop(1, '#3BA7FF')
    ctx.fillStyle = g
    ctx.globalAlpha = alpha
    ctx.shadowColor = 'rgba(150,120,255,.9)'
    ctx.shadowBlur = 16
    for (let i = 0; i < n; i++) {
      const env = Math.sin(((i + 0.5) / n) * Math.PI)
      const bh = Math.max(6, bars[i] * h * (0.4 + env * 0.6))
      roundRect(ctx, x0 + i * bw + bw * 0.2, y - bh / 2, bw * 0.6, bh, bw * 0.3)
      ctx.fill()
    }
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }

  function cueChip(cue, y = 96) {
    pill(ctx, `${cue.emoji} ${cue.name}`, STAGE_W / 2, y, 34, { stroke: 'rgba(200,185,255,.8)' })
  }

  function watermark() {
    if (live.watermark === false) return
    ctx.font = `700 24px ${FONT_STACK}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.shadowColor = 'rgba(0,0,0,.6)'
    ctx.shadowBlur = 6
    ctx.fillText('🎬 따라쟁이 릴스', STAGE_W - 28, STAGE_H - 36)
    ctx.shadowBlur = 0
  }

  /* ---------------- 장면들 ---------------- */
  function sceneCue(cue, now, t, title) {
    drawAvatarScene(ctx, STAGE_W, STAGE_H, cue, t, level, now, true)
    if (title) pill(ctx, title, STAGE_W / 2, 96, 30, { fill: 'rgba(124,92,255,.5)', stroke: 'rgba(220,210,255,.9)' })
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff' // 이모지는 fillStyle 의 알파를 따라가므로 불투명색으로
    ctx.font = `150px ${EMOJI_FONT}`
    ctx.save()
    ctx.translate(STAGE_W / 2, 250)
    ctx.rotate(Math.sin(t * 6) * 0.08 * (0.3 + level))
    ctx.scale(1 + level * 0.25, 1 + level * 0.25)
    ctx.fillText(cue.emoji, 0, 0)
    ctx.restore()
    ctx.font = `900 50px ${FONT_STACK}`
    ctx.lineJoin = 'round'
    ctx.lineWidth = 12
    ctx.strokeStyle = '#0d0e12'
    ctx.strokeText(cue.name, STAGE_W / 2, 384, 660)
    ctx.fillStyle = '#fff'
    ctx.fillText(cue.name, STAGE_W / 2, 384, 660)
    ctx.font = `800 36px ${FONT_STACK}`
    ctx.fillStyle = 'rgba(255,255,255,.75)'
    ctx.fillText(`"${cue.sound}"`, STAGE_W / 2, 446, 660)
    drawWave(1150, 150)
  }

  function scenePerform(cue, now, { source = perf, sw = PERF_W, sh = PERF_H, label } = {}) {
    drawCover(ctx, source, sw, sh, 0, 0, STAGE_W, STAGE_H)
    const shade = ctx.createLinearGradient(0, 0, 0, 260)
    shade.addColorStop(0, 'rgba(13,14,18,.6)')
    shade.addColorStop(1, 'rgba(13,14,18,0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, STAGE_W, 260)
    if (label) pill(ctx, label, STAGE_W / 2, 96, 30, { fill: 'rgba(255,77,141,.5)', stroke: 'rgba(255,200,220,.9)' })
    else cueChip(cue)
    if (live.analyser) drawWave(1170, 130, 0.95)
  }

  function recOverlay(now) {
    const r = live.rec
    if (!r) return
    const k = Math.max(0, Math.min(1, (now - r.startPerf) / r.dur))
    ctx.fillStyle = 'rgba(255,255,255,.25)'
    roundRect(ctx, 28, 24, STAGE_W - 56, 8, 4)
    ctx.fill()
    ctx.fillStyle = '#FF4D8D'
    roundRect(ctx, 28, 24, Math.max(8, (STAGE_W - 56) * k), 8, 4)
    ctx.fill()
    const left = Math.max(0, (r.dur - (now - r.startPerf)) / 1000)
    pill(ctx, `● REC ${left.toFixed(1)}s`, 130, 170, 26, { fill: 'rgba(255,45,85,.6)', stroke: 'rgba(255,200,210,.8)' })
  }

  function countdownOverlay(now) {
    const cd = live.countdown
    if (!cd) return
    ctx.fillStyle = 'rgba(13,14,18,.45)'
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    const k = Math.min(1, (now - cd.at) / 500)
    const sc = 1.6 - 0.6 * (1 - Math.pow(1 - k, 3))
    ctx.save()
    ctx.translate(STAGE_W / 2, STAGE_H / 2)
    ctx.scale(sc, sc)
    ctx.font = `900 260px ${FONT_STACK}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(150,120,255,.95)'
    ctx.shadowBlur = 50
    ctx.fillStyle = '#fff'
    ctx.fillText(String(cd.n), 0, 0)
    ctx.restore()
    ctx.shadowBlur = 0
  }

  /** 점수 공개: since = 공개 시작 후 경과(ms) */
  function scoreReveal(cue, result, since) {
    ctx.fillStyle = 'rgba(13,14,18,.68)'
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    cueChip(cue)
    const k = Math.min(1, since / 1300)
    const eased = 1 - Math.pow(1 - k, 3)
    const shown = Math.round(result.score * eased)
    const cy = 470
    const R = 190
    ctx.lineWidth = 22
    ctx.strokeStyle = 'rgba(255,255,255,.12)'
    ctx.beginPath()
    ctx.arc(STAGE_W / 2, cy, R, 0, Math.PI * 2)
    ctx.stroke()
    const g = ctx.createLinearGradient(STAGE_W / 2 - R, cy - R, STAGE_W / 2 + R, cy + R)
    g.addColorStop(0, '#B98CFF')
    g.addColorStop(0.5, '#FF4D8D')
    g.addColorStop(1, '#3BA7FF')
    ctx.strokeStyle = g
    ctx.lineCap = 'round'
    ctx.shadowColor = 'rgba(170,120,255,.9)'
    ctx.shadowBlur = 30
    ctx.beginPath()
    ctx.arc(STAGE_W / 2, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (shown / 100))
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.lineCap = 'butt'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = 'rgba(255,255,255,.65)'
    ctx.font = `700 30px ${FONT_STACK}`
    ctx.fillText('싱크로율', STAGE_W / 2, cy - 92)
    const pop = k >= 1 ? 1 + Math.max(0, 0.12 - (since - 1300) / 2500) : 1
    ctx.save()
    ctx.translate(STAGE_W / 2, cy + 14)
    ctx.scale(pop, pop)
    ctx.fillStyle = '#fff'
    ctx.font = `900 150px ${FONT_STACK}`
    ctx.fillText(String(shown), -14, 0)
    ctx.font = `800 50px ${FONT_STACK}`
    ctx.fillStyle = 'rgba(255,255,255,.7)'
    const nw = (() => {
      ctx.font = `900 150px ${FONT_STACK}`
      const w = ctx.measureText(String(shown)).width
      ctx.font = `800 50px ${FONT_STACK}`
      return w
    })()
    ctx.fillText('%', nw / 2 + 16, 30)
    ctx.restore()
    if (k >= 1) {
      const a = Math.min(1, (since - 1300) / 400)
      ctx.globalAlpha = a
      ctx.font = `800 40px ${FONT_STACK}`
      const lines = wrapText(ctx, result.comment, 600)
      const boxH = lines.length * 56 + 56
      const y0 = 760
      roundRect(ctx, 44, y0, STAGE_W - 88, boxH, 36)
      ctx.fillStyle = 'rgba(255,255,255,.1)'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(200,185,255,.6)'
      ctx.stroke()
      ctx.fillStyle = '#fff'
      lines.forEach((ln, i) => ctx.fillText(ln, STAGE_W / 2, y0 + 56 + i * 56))
      ctx.font = `700 26px ${FONT_STACK}`
      ctx.fillStyle = 'rgba(255,255,255,.55)'
      ctx.fillText('🤖 AI 심사위원', STAGE_W / 2, y0 - 30)
      ctx.globalAlpha = 1
    }
  }

  /** 2분할 듀엣. bottom: {src, w, h} */
  function sceneDuet(cue, now, t, bottom, { showScores, since = 0 }) {
    const H = STAGE_H / 2
    const v1 = live.r1?.video
    ctx.fillStyle = '#0d0e12'
    ctx.fillRect(0, 0, STAGE_W, STAGE_H)
    if (v1 && v1.readyState >= 2) drawCover(ctx, v1, v1.videoWidth, v1.videoHeight, 0, 0, STAGE_W, H, 0.42)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, H, STAGE_W, H)
    ctx.clip()
    if (bottom.w) drawCover(ctx, bottom.src, bottom.w, bottom.h, 0, H, STAGE_W, H, 0.42)
    ctx.restore()

    const s1 = live.r1?.score
    const s2 = live.r2?.score
    const done = showScores && s2 != null
    const win1 = done && s1 >= s2
    const win2 = done && s2 >= s1
    if (done) {
      // 패자 쪽은 살짝 어둡게
      ctx.fillStyle = 'rgba(13,14,18,.5)'
      if (!win1) ctx.fillRect(0, 0, STAGE_W, H)
      if (!win2) ctx.fillRect(0, H, STAGE_W, H)
    }
    // 가운데 분할선 + VS
    const lg = ctx.createLinearGradient(0, 0, STAGE_W, 0)
    lg.addColorStop(0, '#7C5CFF')
    lg.addColorStop(0.5, '#FF4D8D')
    lg.addColorStop(1, '#3BA7FF')
    ctx.fillStyle = lg
    ctx.shadowColor = 'rgba(170,120,255,.9)'
    ctx.shadowBlur = 20
    ctx.fillRect(0, H - 4, STAGE_W, 8)
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(STAGE_W / 2, H, 46, 0, Math.PI * 2)
    ctx.fillStyle = '#0d0e12'
    ctx.fill()
    ctx.lineWidth = 5
    ctx.strokeStyle = lg
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.font = `900 34px ${FONT_STACK}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('VS', STAGE_W / 2, H + 2)

    const badge = (label, score, y, win) => {
      const txt = score != null ? `${label} · ${score}%` : `${label} · ?`
      pill(ctx, txt, 150, y, 32, win
        ? { fill: 'rgba(255,200,60,.85)', stroke: '#fff', color: '#1a1300', weight: 900 }
        : { stroke: 'rgba(255,255,255,.45)' })
    }
    badge('1P', s1, 70, win1)
    badge('2P', done ? s2 : null, H + 80, win2)
    pill(ctx, `${cue.emoji} ${cue.short}`, STAGE_W - 120, 70, 28)

    if (done) {
      const k = Math.min(1, since / 700)
      const drop = 1 - Math.pow(1 - k, 3)
      const crown = (cy) => {
        ctx.save()
        ctx.translate(STAGE_W / 2, cy - 150 * (1 - drop) + Math.sin(t * 4) * 8)
        ctx.rotate(Math.sin(t * 3) * 0.08)
        ctx.globalAlpha = drop
        ctx.fillStyle = '#fff'
        ctx.font = `170px ${EMOJI_FONT}`
        ctx.shadowColor = 'rgba(255,210,80,.95)'
        ctx.shadowBlur = 50
        ctx.fillText('👑', 0, 0)
        ctx.shadowBlur = 0
        ctx.font = `900 54px ${FONT_STACK}`
        ctx.lineWidth = 12
        ctx.lineJoin = 'round'
        ctx.strokeStyle = '#0d0e12'
        ctx.strokeText(win1 && win2 ? '무승부!' : 'WINNER', 0, 120)
        ctx.fillStyle = '#FFD84D'
        ctx.fillText(win1 && win2 ? '무승부!' : 'WINNER', 0, 120)
        ctx.restore()
        ctx.globalAlpha = 1
      }
      if (win1) crown(H * 0.42)
      if (win2) crown(H + H * 0.42)
    }
  }

  /* ---------------- 프레임 ---------------- */
  function frame(now) {
    const t = now / 1000
    const cue = CUE_MAP[live.cueId] || CUE_MAP.cow
    const target = live.analyser ? readLevel(live.analyser) : 0
    level += (target - level) * (target > level ? 0.65 : 0.2)
    live.level = level

    drawPerf(now, t, cue)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.shadowBlur = 0

    const reel = live.reel
    if (reel) {
      const el = (now - reel.t0) / 1000
      const v1 = live.r1?.video
      const v2 = live.r2?.video
      if (el < reel.cueEnd) sceneCue(cue, now, t, '🔊 제시음 원본')
      else if (!reel.duet) {
        if (v1) scenePerform(cue, now, { source: v1, sw: v1.videoWidth, sh: v1.videoHeight, label: el < reel.clipEnd ? '🎤 내 성대모사' : null })
        if (el >= reel.clipEnd) scoreReveal(cue, live.r1, (el - reel.clipEnd) * 1000)
      } else {
        sceneDuet(cue, now, t, { src: v2, w: v2?.videoWidth, h: v2?.videoHeight }, { showScores: el >= reel.clipEnd, since: (el - reel.clipEnd) * 1000 })
        if (el < reel.clipEnd && live.analyser) drawWave(STAGE_H / 2 + 560, 90, 0.9)
      }
      watermark()
    } else if (live.scene === 'cue') sceneCue(cue, now, t)
    else if (live.scene === 'duet') {
      const r2done = live.duet === 'result'
      const v2 = live.r2?.video
      const bottom = r2done && v2 ? { src: v2, w: v2.videoWidth, h: v2.videoHeight } : { src: perf, w: PERF_W, h: PERF_H }
      sceneDuet(cue, now, t, bottom, { showScores: r2done, since: now - (live.resultAt || now) })
      recOverlay(now)
      countdownOverlay(now)
    } else {
      scenePerform(cue, now)
      if (live.scene === 'result' && live.r1) scoreReveal(cue, live.r1, now - (live.resultAt || now))
      recOverlay(now)
      countdownOverlay(now)
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}
