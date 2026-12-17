// 8비트 칩튠 배경음악 — Web Audio 오실레이터로 실시간 합성
// 16분음표 단위 스텝 시퀀서(룩어헤드 스케줄러)

const n = null
// 캐릭터별 곡: 멜로디는 8분음표 32스텝(4마디), bass 는 마디별 근음, chord 는 아르페지오용 화음 구성음(반음)
export const SONGS = {
  dino: {
    bpm: 132,
    melody: [72, 76, 79, 76, 72, 76, 79, 84, 69, 72, 77, 72, 69, 72, 77, 81, 67, 71, 74, 79, 77, 74, 71, 74, 72, 67, 72, 76, 79, n, 84, n],
    bass: [48, 41, 43, 48],
    chord: [[0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
    kick: [0, 8],
    snare: [4, 12],
  },
  cat: {
    bpm: 118,
    melody: [69, n, 72, 69, 76, n, 74, 72, 65, n, 69, 72, 77, 76, 72, 69, 67, n, 71, 74, 79, n, 77, 74, 76, 76, n, 76, 80, n, 76, n],
    bass: [45, 41, 43, 40],
    chord: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
    kick: [0, 6, 10],
    snare: [4, 12],
  },
  alien: {
    bpm: 150,
    melody: [72, 78, 72, 78, 74, 80, 74, 80, 71, 77, 71, 77, 73, 79, 73, 79, 72, 73, 74, 75, 76, 77, 78, 79, 84, n, 72, n, 60, n, 84, 84],
    bass: [48, 47, 46, 36],
    chord: [[0, 6, 10], [0, 6, 10], [0, 4, 8], [0, 6, 12]],
    kick: [0, 4, 8, 12],
    snare: [4, 12, 14],
  },
}

SONGS.cat3d = SONGS.cat

export const beatDuration = (songId) => 60 / (SONGS[songId] || SONGS.dino).bpm

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12)

const pulseWaveCache = new WeakMap()
function pulseWave(ctx, duty) {
  let map = pulseWaveCache.get(ctx)
  if (!map) pulseWaveCache.set(ctx, (map = {}))
  if (map[duty]) return map[duty]
  // 듀티비가 있는 펄스파(패미컴 느낌)를 푸리에 급수로 생성
  const N = 64
  const real = new Float32Array(N)
  const imag = new Float32Array(N)
  for (let k = 1; k < N; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)
  return (map[duty] = ctx.createPeriodicWave(real, imag))
}

const noiseCache = new WeakMap()
function noiseBuffer(ctx) {
  if (noiseCache.has(ctx)) return noiseCache.get(ctx)
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  noiseCache.set(ctx, buf)
  return buf
}

function tone(ctx, dest, { t, freq, dur, type, duty, vol, slideTo }) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  if (duty) osc.setPeriodicWave(pulseWave(ctx, duty))
  else osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.005)
  g.gain.setValueAtTime(vol, t + dur * 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(dest)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noise(ctx, dest, { t, dur, vol, hp }) {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  const f = ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = hp
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(dest)
  src.start(t, Math.random() * 0.5)
  src.stop(t + dur + 0.02)
}

/**
 * BGM 재생 시작. stop() 을 호출하거나 endTime 에 도달하면 멈춘다.
 */
export function startBgm(ctx, dest, songId, startTime, endTime) {
  const song = SONGS[songId] || SONGS.dino
  const step = 60 / song.bpm / 4 // 16분음표 길이
  let stepIndex = 0
  let nextTime = startTime
  let stopped = false

  const scheduleStep = (i, t) => {
    const s16 = i % 16
    const bar = Math.floor(i / 16) % 4
    // 드럼
    if (song.kick.includes(s16)) tone(ctx, dest, { t, freq: 150, slideTo: 40, dur: 0.14, type: 'sine', vol: 0.9 })
    if (song.snare.includes(s16)) noise(ctx, dest, { t, dur: 0.12, vol: 0.35, hp: 1800 })
    if (s16 % 2 === 0) noise(ctx, dest, { t, dur: 0.035, vol: 0.12, hp: 7000 })
    // 베이스 (8분음표, 옥타브 왕복)
    if (s16 % 2 === 0) {
      const root = song.bass[bar] + (s16 % 4 === 2 ? 12 : 0)
      tone(ctx, dest, { t, freq: mtof(root), dur: step * 1.8, type: 'triangle', vol: 0.45 })
    }
    // 아르페지오 (16분음표, 아주 작게)
    const ch = song.chord[bar]
    tone(ctx, dest, { t, freq: mtof(song.bass[bar] + 24 + ch[s16 % ch.length]), dur: step * 0.9, duty: 0.125, vol: 0.05 })
    // 멜로디 (8분음표)
    if (s16 % 2 === 0) {
      const m = song.melody[(Math.floor(i / 2)) % song.melody.length]
      if (m != null) tone(ctx, dest, { t, freq: mtof(m), dur: step * 1.7, duty: 0.25, vol: 0.16 })
    }
  }

  const tick = () => {
    if (stopped) return
    const horizon = ctx.currentTime + 0.15
    while (nextTime < horizon && nextTime < endTime) {
      scheduleStep(stepIndex, nextTime)
      stepIndex++
      nextTime += step
    }
    if (nextTime >= endTime) stopped = true
  }
  tick()
  const timer = setInterval(tick, 25)

  return {
    beatDur: step * 4,
    stop() {
      stopped = true
      clearInterval(timer)
    },
  }
}
