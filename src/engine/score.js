// 성대모사 싱크로율 채점 — 볼륨 커브 · 길이 · 음높이(주파수) 패턴을 제시음과 비교한다.
// (머신러닝 모델이 아닌 신호 분석 기반 유사도이며, 55~98점대가 잘 나오도록 보정한다)

const N = 32 // 비교용 리샘플 포인트 수

/** 자기상관으로 프레임의 기본 주파수 추정 (Hz, 실패 시 0) */
function framePitch(frame, sr) {
  const n = frame.length
  const minLag = Math.floor(sr / 1400)
  const maxLag = Math.min(n - 2, Math.floor(sr / 70))
  let e = 0
  for (let i = 0; i < n; i++) e += frame[i] * frame[i]
  if (e < 1e-4) return 0
  const acf = new Float32Array(maxLag + 2)
  for (let lag = 1; lag <= maxLag + 1; lag++) {
    let s = 0
    for (let i = 0; i + lag < n; i++) s += frame[i] * frame[i + lag]
    acf[lag] = (s / e) * (n / (n - lag)) // 겹치는 길이 보정
  }
  // lag 0 근처의 큰 값(자기 자신)을 지나 처음으로 충분히 내려간 뒤의 최고점이 주기
  let d = 1
  while (d <= maxLag && acf[d] > 0.25) d++
  if (d > maxLag) return 0
  let best = 0
  let bestLag = 0
  for (let lag = Math.max(d, minLag); lag <= maxLag; lag++) {
    if (acf[lag] > best) {
      best = acf[lag]
      bestLag = lag
    }
  }
  if (best < 0.55 || !bestLag) return 0
  // 2배·3배 주기 오인 방지: 최고점에 버금가는 첫 번째 봉우리를 택한다
  for (let lag = Math.max(d, minLag) + 1; lag < bestLag; lag++) {
    if (acf[lag] >= best * 0.9 && acf[lag] >= acf[lag - 1] && acf[lag] >= acf[lag + 1]) {
      bestLag = lag
      break
    }
  }
  // 포물선 보간으로 정밀도 향상
  const y0 = acf[bestLag - 1]
  const y1 = acf[bestLag]
  const y2 = acf[bestLag + 1]
  const den = y0 - 2 * y1 + y2
  const shift = Math.abs(den) > 1e-6 ? (0.5 * (y0 - y2)) / den : 0
  return sr / (bestLag + Math.max(-0.5, Math.min(0.5, shift)))
}

function resampleCurve(arr, n = N) {
  const out = new Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (arr.length - 1)
    const i0 = Math.floor(x)
    const f = x - i0
    out[i] = arr[i0] * (1 - f) + (arr[Math.min(arr.length - 1, i0 + 1)] ?? arr[i0]) * f
  }
  return out
}

function pearson(a, b) {
  const n = Math.min(a.length, b.length)
  let ma = 0
  let mb = 0
  for (let i = 0; i < n; i++) {
    ma += a[i]
    mb += b[i]
  }
  ma /= n
  mb /= n
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return da < 1e-9 || db < 1e-9 ? 0 : num / Math.sqrt(da * db)
}

/**
 * 음성 특징 추출
 * @returns {{duration:number, env:number[], contour:number[]|null, range:number, voicedRatio:number}|null} 무음이면 null
 */
export function analyze(pcm, sampleRate) {
  // 연산량을 줄이기 위해 약 11kHz 로 다운샘플
  const step = Math.max(1, Math.round(sampleRate / 11025))
  const sr = sampleRate / step
  const data = new Float32Array(Math.floor(pcm.length / step))
  for (let i = 0; i < data.length; i++) data[i] = pcm[i * step]

  const win = Math.round(sr * 0.046)
  const hop = Math.round(sr * 0.023)
  const rms = []
  const pitch = []
  for (let p = 0; p + win <= data.length; p += hop) {
    const frame = data.subarray(p, p + win)
    let s = 0
    for (let i = 0; i < win; i++) s += frame[i] * frame[i]
    rms.push(Math.sqrt(s / win))
    pitch.push(framePitch(frame, sr))
  }
  if (!rms.length) return null
  const peak = Math.max(...rms)
  if (peak < 0.012) return null
  const th = Math.max(0.01, peak * 0.12)
  let a = rms.findIndex((v) => v > th)
  let b = rms.length - 1
  while (b > a && rms[b] <= th) b--
  if (b - a < 4) return null

  const envRaw = rms.slice(a, b + 1).map((v) => v / peak)
  // 소리가 충분히 큰 프레임의 음높이만 신뢰한다
  const pRaw = pitch.slice(a, b + 1).map((v, i) => (rms[a + i] > th * 2 ? v : 0))
  const voiced = pRaw.filter((v) => v > 0)
  let contour = null
  let range = 0
  if (voiced.length >= 4) {
    // 무성 구간은 앞뒤 값으로 메우고, 로그 스케일(음정)로 변환
    const filled = []
    let last = voiced[0]
    for (const v of pRaw) {
      if (v > 0) last = v
      filled.push(Math.log2(last))
    }
    // 튀는 값 완화(3점 중앙값)
    const sm = filled.map((v, i) => {
      const w = [filled[Math.max(0, i - 1)], v, filled[Math.min(filled.length - 1, i + 1)]].sort((x, y) => x - y)
      return w[1]
    })
    contour = resampleCurve(sm)
    const sorted = [...sm].sort((x, y) => x - y)
    range = sorted[Math.floor(sorted.length * 0.9)] - sorted[Math.floor(sorted.length * 0.1)] // 옥타브 단위 음역 폭
  }
  return {
    duration: ((b - a + 1) * hop) / sr,
    env: resampleCurve(envRaw),
    contour,
    range,
    voicedRatio: voiced.length / pRaw.length,
  }
}

/**
 * 제시음(ref)과 사용자 음성(user) 특징을 비교해 싱크로율 점수를 계산한다.
 * @returns {{score:number, parts:{volume:number,length:number,pitch:number}}}
 */
export function syncScore(ref, user, pitched = true) {
  const volume = Math.max(0, pearson(ref.env, user.env))
  const length = Math.max(0, 1 - Math.abs(user.duration - ref.duration) / ref.duration)
  let pitch
  if (pitched && ref.contour && user.contour) {
    const shape = (pearson(ref.contour, user.contour) + 1) / 2 // 음정이 오르내리는 모양
    const rangeSim = 1 - Math.min(1, Math.abs(ref.range - user.range) / Math.max(0.4, ref.range))
    pitch = shape * 0.7 + rangeSim * 0.3
  } else if (!pitched) {
    // 엔진 소리처럼 음정이 없는 제시음: 끊어지는 리듬(볼륨 요동)을 본다
    const rough = (e) => e.slice(1).reduce((s, v, i) => s + Math.abs(v - e[i]), 0) / (e.length - 1)
    pitch = 1 - Math.min(1, Math.abs(rough(ref.env) - rough(user.env)) / Math.max(0.05, rough(ref.env)))
  } else {
    pitch = 0.3
  }
  const raw = volume * 0.35 + length * 0.25 + pitch * 0.4
  // 너무 박하지 않게 55~98 구간으로 보정
  const score = Math.round(Math.max(55, Math.min(98, 55 + 43 * Math.pow(raw, 0.75))))
  return { score, parts: { volume, length, pitch } }
}

/** 점수대별 킹받는 AI 심사평 */
export function judgeComment(cue, score) {
  if (score >= 85) return `미쳤다! 전생에 ${cue.short}${hasBatchim(cue.short) ? '이셨나요' : '셨나요'}? 싱크로율 ${score}%!`
  if (score >= 70) return `얼추 비슷한데 목에 가래가 낀 것 같네요. 싱크로율 ${score}%`
  return `이건 ${cue.short}${hasBatchim(cue.short) ? '이' : '가'} 아니라 ${cue.wrong} 소리인데요? 싱크로율 ${score}%`
}

function hasBatchim(word) {
  const c = word.charCodeAt(word.length - 1)
  if (c < 0xac00 || c > 0xd7a3) return /[LMNR]$/i.test(word) // UFO 등 영문은 대략 처리
  return (c - 0xac00) % 28 !== 0
}
