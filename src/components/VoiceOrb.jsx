import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { MAX_RECORD_SEC } from '../engine/audio'
import { MicIcon, StopIcon, SPRING, SPRING_SOFT } from './icons'

const SIZE = 92 // 캔버스 좌표 크기. 화면 크기는 아래 클래스(h/w)로 정하고, 짧은 화면에서는 축소해 보여준다
const R = 47
const C = 2 * Math.PI * R

const PALETTE = {
  idle: ['#7C5CFF', '#3BA7FF', '#E14DFF', '#35E0C8'],
  rec: ['#FF4D8D', '#FF8A5C', '#B45CFF', '#5CA8FF'],
}

/**
 * 녹음 버튼 겸 오디오 비주얼라이저.
 * 유리 구슬 안에서 여러 겹의 파형이 마이크/재생 음량(live.level)에 맞춰 일렁인다.
 */
export default function VoiceOrb({ live, recording, elapsed, disabled, onClick, label, max = MAX_RECORD_SEC, ariaLabel }) {
  const canvasRef = useRef(null)
  const glowRef = useRef(null)
  const recRef = useRef(recording)
  recRef.current = recording

  useEffect(() => {
    const canvas = canvasRef.current
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    canvas.width = SIZE * dpr
    canvas.height = SIZE * dpr
    const ctx = canvas.getContext('2d')
    const r = SIZE / 2
    let raf = 0
    let lvl = 0
    let phase = 0
    let last = performance.now()
    let mix = 0 // 0 = 보라/블루, 1 = 녹음(핑크/레드)

    const lerpColor = (a, b, k) => {
      const pa = parseInt(a.slice(1), 16)
      const pb = parseInt(b.slice(1), 16)
      const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k)
      return `${ch(16)},${ch(8)},${ch(0)}`
    }

    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const target = live.level || 0
      lvl += (target - lvl) * (target > lvl ? 0.35 : 0.1) // 부드럽게 따라가기
      mix += ((recRef.current ? 1 : 0) - mix) * 0.12
      phase += dt * (1.3 + lvl * 5)
      const amp = 0.13 + Math.sin(now / 900) * 0.03 + lvl * 0.8

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, SIZE, SIZE)
      ctx.save()
      ctx.beginPath()
      ctx.arc(r, r, r, 0, Math.PI * 2)
      ctx.clip()

      // 구슬 본체 (입체감)
      const body = ctx.createRadialGradient(r * 0.7, r * 0.5, 2, r, r, r)
      body.addColorStop(0, '#2c2e45')
      body.addColorStop(0.6, '#15161f')
      body.addColorStop(1, '#090a0e')
      ctx.fillStyle = body
      ctx.fillRect(0, 0, SIZE, SIZE)

      // 안쪽 발광
      const core = ctx.createRadialGradient(r, r, 0, r, r, r)
      const coreRgb = lerpColor('#7C5CFF', '#FF4D8D', mix)
      core.addColorStop(0, `rgba(${coreRgb},${0.3 + lvl * 0.45})`)
      core.addColorStop(1, `rgba(${coreRgb},0)`)
      ctx.fillStyle = core
      ctx.fillRect(0, 0, SIZE, SIZE)

      // 겹겹이 일렁이는 파형 (가산 혼합)
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 4; i++) {
        const rgb = lerpColor(PALETTE.idle[i], PALETTE.rec[i], mix)
        const A = r * amp * (1 - i * 0.13)
        const freq = 1.15 + i * 0.5
        const ph = phase * (1 + i * 0.35) + i * 1.9
        const wob = Math.sin(now / 700 + i * 2.1) * 0.35
        const yAt = (x) => {
          const u = (x - r) / r
          const env = Math.pow(1 - u * u, 2)
          return A * env * (Math.sin(freq * u * Math.PI + ph) + wob * Math.sin(freq * 2.3 * u * Math.PI - ph * 1.4))
        }
        ctx.beginPath()
        ctx.moveTo(0, r)
        for (let x = 0; x <= SIZE; x += 2) ctx.lineTo(x, r + yAt(x))
        for (let x = SIZE; x >= 0; x -= 2) ctx.lineTo(x, r - yAt(x) * 0.75)
        ctx.closePath()
        const g = ctx.createLinearGradient(0, 0, SIZE, 0)
        g.addColorStop(0, `rgba(${rgb},0)`)
        g.addColorStop(0.5, `rgba(${rgb},.82)`)
        g.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = g
        ctx.fill()
      }
      // 중심 하이라이트 라인
      const line = ctx.createLinearGradient(0, 0, SIZE, 0)
      line.addColorStop(0, 'rgba(255,255,255,0)')
      line.addColorStop(0.5, `rgba(255,255,255,${0.5 + lvl * 0.4})`)
      line.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = line
      ctx.fillRect(0, r - 0.6, SIZE, 1.2)
      ctx.globalCompositeOperation = 'source-over'

      // 유리 반사광
      const gloss = ctx.createLinearGradient(0, 0, 0, r * 1.1)
      gloss.addColorStop(0, 'rgba(255,255,255,.34)')
      gloss.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = gloss
      ctx.beginPath()
      ctx.ellipse(r, r * 0.42, r * 0.72, r * 0.36, 0, 0, Math.PI * 2)
      ctx.fill()
      const shade = ctx.createRadialGradient(r, r, r * 0.55, r, r, r)
      shade.addColorStop(0, 'rgba(0,0,0,0)')
      shade.addColorStop(1, 'rgba(0,0,0,.45)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, SIZE, SIZE)
      ctx.restore()

      // 바깥 글로우 + 음량에 따른 팽창
      const el = glowRef.current
      if (el) {
        el.style.transform = `scale(${1 + lvl * 0.1})`
        el.style.boxShadow = `0 0 ${22 + lvl * 46}px ${2 + lvl * 8}px rgba(${coreRgb},${0.38 + lvl * 0.45}), inset 0 0 0 1px rgba(255,255,255,.22)`
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [live])

  const prog = Math.min(1, elapsed / max)

  return (
    <div className="flex shrink-0 flex-col items-center gap-1.5 short:gap-1">
      <motion.button
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel || (recording ? '녹음 멈추기' : '녹음하기')}
        whileTap={{ scale: 0.88 }}
        animate={{ scale: recording ? 1.06 : 1 }}
        transition={SPRING}
        className="relative flex h-[108px] w-[108px] items-center short:h-[86px] short:w-[86px] justify-center rounded-full disabled:opacity-40"
      >
        {/* 10초 진행 링 */}
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <defs>
            <linearGradient id="orb-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FF7AA8" />
              <stop offset="1" stopColor="#B98CFF" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="2.5" />
          {recording && (
            <circle
              cx="50" cy="50" r={R} fill="none" stroke="url(#orb-ring)" strokeWidth="3.5" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - prog)}
              style={{ transition: 'stroke-dashoffset .1s linear', filter: 'drop-shadow(0 0 4px rgba(255,122,168,.9))' }}
            />
          )}
        </svg>
        <span ref={glowRef} className="relative block h-[92px] w-[92px] overflow-hidden rounded-full short:h-[73px] short:w-[73px]">
          <canvas ref={canvasRef} className="block h-full w-full" />
        </span>
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-white drop-shadow-[0_2px_6px_rgba(0,0,0,.6)]">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={recording ? 'stop' : 'mic'}
              initial={{ scale: 0.3, opacity: 0, rotate: -30 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.3, opacity: 0, rotate: 30 }}
              transition={SPRING}
            >
              {recording ? <StopIcon size={30} /> : <MicIcon size={30} />}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.button>
      <motion.span
        key={label}
        initial={{ y: 4, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={SPRING_SOFT}
        className={`text-[11px] font-bold ${recording ? 'text-[#FF8FB3]' : 'text-white/55'}`}
      >
        {label}
      </motion.span>
    </div>
  )
}
