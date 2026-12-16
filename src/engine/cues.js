// 성대모사 챌린지 제시음 — 외부 파일 없이 Web Audio(오실레이터·노이즈·필터)로 합성한다.
// OfflineAudioContext 로 한 번 렌더링해 AudioBuffer 로 만들어 두고(즉시 재생 + 채점 기준 데이터로 사용) 재생한다.

function noiseSource(ctx, dur) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buf
  return src
}

const env = (g, points) => {
  g.gain.setValueAtTime(0.0001, 0)
  for (const [t, v, mode] of points) {
    if (mode === 'exp') g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t)
    else if (mode === 'set') g.gain.setValueAtTime(v, t)
    else g.gain.linearRampToValueAtTime(v, t)
  }
}

/* 🐮 억울한 젖소 — 저음 톱니파가 서서히 처지는 "음머어어~" */
function cow(ctx, out) {
  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(105, 0)
  osc.frequency.linearRampToValueAtTime(158, 0.35)
  osc.frequency.linearRampToValueAtTime(150, 1.0)
  osc.frequency.exponentialRampToValueAtTime(92, 2.7)
  // 끝으로 갈수록 떨리는(억울한) 비브라토
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 5.5
  const lfoG = ctx.createGain()
  lfoG.gain.setValueAtTime(0, 0)
  lfoG.gain.linearRampToValueAtTime(0, 1.2)
  lfoG.gain.linearRampToValueAtTime(9, 2.6)
  lfo.connect(lfoG).connect(osc.frequency)
  // "음→머→어" 포먼트 이동
  const f1 = ctx.createBiquadFilter()
  f1.type = 'bandpass'
  f1.Q.value = 3
  f1.frequency.setValueAtTime(280, 0)
  f1.frequency.linearRampToValueAtTime(700, 0.45)
  f1.frequency.linearRampToValueAtTime(560, 2.7)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1400
  const g = ctx.createGain()
  env(g, [[0.25, 0.5], [0.5, 1], [2.0, 0.85], [2.8, 0.0001, 'exp']])
  osc.connect(f1).connect(g)
  osc.connect(lp).connect(g)
  g.connect(out)
  osc.start(0); lfo.start(0); osc.stop(2.9); lfo.stop(2.9)
  return 2.9
}

/* 🚗 시동 안 걸리는 경운기 — "딸딸딸... 푸슉" */
function tractor(ctx, out) {
  let t = 0.05
  let gap = 0.2
  let i = 0
  while (t < 2.1) {
    const osc = ctx.createOscillator()
    osc.type = 'square'
    const f = 62 + (i % 3) * 9 + Math.sin(i * 12.9) * 6
    osc.frequency.setValueAtTime(f * 1.6, t)
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.06)
    const g = ctx.createGain()
    const v = 0.55 + 0.4 * Math.abs(Math.sin(i * 7.3))
    g.gain.setValueAtTime(0.0001, 0)
    g.gain.setValueAtTime(v, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    osc.connect(lp).connect(g).connect(out)
    osc.start(t); osc.stop(t + 0.1)
    const n = noiseSource(ctx, 0.05)
    const ng = ctx.createGain()
    ng.gain.setValueAtTime(0.0001, 0)
    ng.gain.setValueAtTime(0.25, t)
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.04)
    n.connect(ng).connect(out)
    n.start(t)
    // 불규칙하게 빨라지다가 힘이 빠진다
    gap = t < 1.3 ? Math.max(0.085, gap * 0.9) : gap * 1.22
    t += gap * (0.82 + 0.36 * Math.abs(Math.sin(i * 3.7)))
    i++
  }
  // 푸슉 — 꺼지는 소리
  const t1 = 2.3
  const n = noiseSource(ctx, 0.9)
  const bp = ctx.createBiquadFilter()
  bp.type = 'lowpass'
  bp.frequency.setValueAtTime(5000, t1)
  bp.frequency.exponentialRampToValueAtTime(180, t1 + 0.75)
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.0001, 0)
  ng.gain.setValueAtTime(0.9, t1)
  ng.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.8)
  n.connect(bp).connect(ng).connect(out)
  n.start(t1)
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(130, t1)
  osc.frequency.exponentialRampToValueAtTime(28, t1 + 0.6)
  const og = ctx.createGain()
  og.gain.setValueAtTime(0.0001, 0)
  og.gain.setValueAtTime(0.6, t1)
  og.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.65)
  osc.connect(og).connect(out)
  osc.start(t1); osc.stop(t1 + 0.7)
  return 3.2
}

/* 🚨 배터리 다 된 경찰차 — "삐용삐용~ 삐요오옹..." */
function siren(ctx, out) {
  const osc = ctx.createOscillator()
  osc.type = 'square'
  const dur = 3.3
  let t = 0
  let k = 0
  while (t < dur) {
    const droop = t < 1.2 ? 1 : Math.pow(0.42, (t - 1.2) / (dur - 1.2)) // 힘이 빠지며 음정이 처진다
    const half = (t < 1.2 ? 0.26 : 0.26 + (t - 1.2) * 0.16) // 점점 느려진다
    const hi = 960 * droop
    const lo = 700 * droop
    osc.frequency.setValueAtTime(k % 2 ? lo : hi * 0.86, t)
    osc.frequency.linearRampToValueAtTime(k % 2 ? lo * 0.94 : hi, t + half * 0.5)
    t += half
    k++
  }
  osc.frequency.linearRampToValueAtTime(190, dur)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 2600
  const g = ctx.createGain()
  env(g, [[0.03, 0.55], [1.4, 0.55], [2.6, 0.4], [dur, 0.0001, 'exp']])
  osc.connect(lp).connect(g).connect(out)
  osc.start(0); osc.stop(dur)
  return dur
}

/* 🐔 목 쉰 수탉 — "꼬끼오오~ 삑!" */
function rooster(ctx, out) {
  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  const f = osc.frequency
  f.setValueAtTime(430, 0) // 꼬
  f.linearRampToValueAtTime(520, 0.16)
  f.setValueAtTime(640, 0.24) // 끼
  f.linearRampToValueAtTime(760, 0.42)
  f.setValueAtTime(820, 0.5) // 오오~
  f.linearRampToValueAtTime(980, 0.8)
  f.linearRampToValueAtTime(1010, 1.55)
  f.setValueAtTime(1750, 1.58) // 삑! (삑사리)
  f.linearRampToValueAtTime(1500, 1.72)
  f.setValueAtTime(700, 1.76)
  f.exponentialRampToValueAtTime(330, 2.25)
  const lfo = ctx.createOscillator() // 쉰 목 떨림
  lfo.type = 'square'
  lfo.frequency.value = 31
  const lfoG = ctx.createGain()
  lfoG.gain.value = 22
  lfo.connect(lfoG).connect(f)
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1500
  bp.Q.value = 1.1
  const g = ctx.createGain()
  env(g, [[0.02, 0.8], [0.17, 0.8], [0.2, 0.05], [0.24, 0.9], [0.42, 0.9], [0.46, 0.08], [0.5, 1], [1.55, 1], [1.58, 0.5, 'set'], [1.72, 0.9], [1.76, 0.5, 'set'], [2.3, 0.0001, 'exp']])
  const rasp = noiseSource(ctx, 2.4)
  const rg = ctx.createGain()
  rg.gain.value = 0.12
  rasp.connect(rg).connect(bp)
  osc.connect(bp).connect(g).connect(out)
  osc.start(0); lfo.start(0); rasp.start(0); osc.stop(2.35); lfo.stop(2.35)
  return 2.4
}

/* 🛸 고장 난 UFO 착륙음 — 떨리는 비브라토와 급강하 */
function ufo(ctx, out) {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  const f = osc.frequency
  f.setValueAtTime(620, 0)
  f.linearRampToValueAtTime(980, 0.5)
  f.linearRampToValueAtTime(900, 1.5)
  f.setValueAtTime(1200, 1.55) // 덜컹
  f.setValueAtTime(840, 1.65)
  f.exponentialRampToValueAtTime(70, 2.75) // 급강하
  const lfo = ctx.createOscillator()
  lfo.frequency.setValueAtTime(8, 0)
  lfo.frequency.linearRampToValueAtTime(17, 2.6)
  const lfoG = ctx.createGain()
  lfoG.gain.setValueAtTime(50, 0)
  lfoG.gain.linearRampToValueAtTime(90, 1.6)
  lfoG.gain.linearRampToValueAtTime(12, 2.7)
  lfo.connect(lfoG).connect(f)
  const osc2 = ctx.createOscillator() // 금속성 배음
  osc2.type = 'triangle'
  // osc2 는 osc 와 같은 궤적을 2배음으로 따라간다
  osc2.frequency.setValueAtTime(620 * 2.01, 0)
  osc2.frequency.linearRampToValueAtTime(980 * 2.01, 0.5)
  osc2.frequency.linearRampToValueAtTime(900 * 2.01, 1.5)
  osc2.frequency.exponentialRampToValueAtTime(70 * 2.01, 2.75)
  const g2 = ctx.createGain()
  g2.gain.value = 0.25
  const g = ctx.createGain()
  env(g, [[0.08, 0.7], [2.5, 0.75], [2.78, 0.0001, 'exp']])
  osc.connect(g)
  osc2.connect(g2).connect(g)
  g.connect(out)
  // 쿵 — 착륙(추락)
  const n = noiseSource(ctx, 0.4)
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 400
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.0001, 0)
  ng.gain.setValueAtTime(0.9, 2.78)
  ng.gain.exponentialRampToValueAtTime(0.0001, 3.1)
  n.connect(lp).connect(ng).connect(out)
  n.start(2.78)
  osc.start(0); osc2.start(0); lfo.start(0); osc.stop(2.8); osc2.stop(2.8); lfo.stop(2.8)
  return 3.15
}

export const CUES = [
  { id: 'cow', emoji: '🐮', name: '억울한 젖소', short: '젖소', sound: '음머어어~', charId: 'dino', pitched: true, wrong: '배고픈 아저씨', synth: cow },
  { id: 'tractor', emoji: '🚗', name: '시동 안 걸리는 경운기', short: '경운기', sound: '딸딸딸... 푸슉', charId: 'cat', pitched: false, wrong: '기침하는 부장님', synth: tractor },
  { id: 'siren', emoji: '🚨', name: '배터리 다 된 경찰차', short: '경찰차', sound: '삐용삐용~ 삐요오옹...', charId: 'cat', pitched: true, wrong: '모기', synth: siren },
  { id: 'rooster', emoji: '🐔', name: '목 쉰 수탉', short: '수탉', sound: '꼬끼오오~ 삑!', charId: 'dino', pitched: true, wrong: '문 삐걱거리는', synth: rooster },
  { id: 'ufo', emoji: '🛸', name: '고장 난 UFO', short: 'UFO', sound: '위이이잉~ 쿵!', charId: 'alien', pitched: true, wrong: '고장 난 청소기', synth: ufo },
]
export const CUE_MAP = Object.fromEntries(CUES.map((c) => [c.id, c]))

const cache = new Map()
/** 제시음을 AudioBuffer 로 렌더링 (캐시) */
export async function renderCue(id, sampleRate = 44100) {
  const key = `${id}@${sampleRate}`
  if (cache.has(key)) return cache.get(key)
  const cue = CUE_MAP[id]
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext
  const ctx = new OAC(1, Math.ceil(sampleRate * 3.6), sampleRate)
  const master = ctx.createGain()
  master.gain.value = 0.8
  const comp = ctx.createDynamicsCompressor()
  master.connect(comp).connect(ctx.destination)
  const dur = cue.synth(ctx, master)
  const full = await ctx.startRendering()
  // 실제 길이만큼 잘라내기
  const len = Math.min(full.length, Math.ceil(dur * sampleRate))
  const buf = new AudioBuffer({ length: len, sampleRate, numberOfChannels: 1 })
  buf.getChannelData(0).set(full.getChannelData(0).subarray(0, len))
  cache.set(key, buf)
  return buf
}
