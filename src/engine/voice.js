// 목소리 변조 (순수 JS DSP — 백엔드/라이브러리 없음)

export const VOICE_MODES = [
  { id: 'helium', emoji: '🎈', name: '헬륨' },
  { id: 'chipmunk', emoji: '🐿️', name: '다람쥐' },
  { id: 'alien', emoji: '👾', name: '외계인' },
]

/**
 * 그레인 기반 피치 시프트 (Overlap-Add).
 * 길이(박자)는 그대로 두고 음높이만 ratio 배로 올린다.
 */
function granularPitchShift(input, sampleRate, ratio) {
  const grain = Math.round(sampleRate * 0.045)
  const hop = Math.round(grain / 4)
  const win = new Float32Array(grain)
  for (let i = 0; i < grain; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (grain - 1))

  const out = new Float32Array(input.length)
  const norm = new Float32Array(input.length)
  const last = input.length - 1
  // 그레인의 중심이 입력/출력에서 같은 시점이 되도록 읽기 시작점을 보정
  const centerShift = (grain * (ratio - 1)) / 2

  for (let pos = 0; pos < input.length; pos += hop) {
    const start = pos - centerShift
    for (let i = 0; i < grain; i++) {
      const o = pos + i
      if (o > last) break
      const src = start + i * ratio
      if (src < 0 || src >= last) continue
      const i0 = src | 0
      const f = src - i0
      out[o] += (input[i0] * (1 - f) + input[i0 + 1] * f) * win[i]
      norm[o] += win[i]
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = norm[i] > 0.05 ? out[i] / norm[i] : 0
  return out
}

/** 단순 리샘플(빨리감기) — 음높이와 속도가 함께 올라가는 다람쥐 효과 */
function resample(input, ratio) {
  const len = Math.floor(input.length / ratio)
  const out = new Float32Array(len)
  for (let i = 0; i < len; i++) {
    const src = i * ratio
    const i0 = src | 0
    const f = src - i0
    const a = input[i0] || 0
    const b = input[i0 + 1] || 0
    out[i] = a * (1 - f) + b * f
  }
  return out
}

/** 앞뒤 무음 잘라내기 */
function trimSilence(data, sampleRate, threshold = 0.02) {
  const block = Math.round(sampleRate * 0.02)
  const rmsAt = (start) => {
    let sum = 0
    const end = Math.min(data.length, start + block)
    for (let i = start; i < end; i++) sum += data[i] * data[i]
    return Math.sqrt(sum / Math.max(1, end - start))
  }
  let start = 0
  while (start < data.length && rmsAt(start) < threshold) start += block
  let end = data.length
  while (end > start && rmsAt(Math.max(0, end - block)) < threshold) end -= block
  if (end - start < sampleRate * 0.15) return null // 거의 무음
  const pad = Math.round(sampleRate * 0.08)
  return data.subarray(Math.max(0, start - pad), Math.min(data.length, end + pad))
}

function normalize(data, target = 0.92) {
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  if (peak < 1e-4) return data
  const g = Math.min(target / peak, 12)
  for (let i = 0; i < data.length; i++) data[i] *= g
  // 아주 짧은 페이드 인/아웃으로 클릭 노이즈 제거
  const fade = Math.min(400, data.length >> 2)
  for (let i = 0; i < fade; i++) {
    const k = i / fade
    data[i] *= k
    data[data.length - 1 - i] *= k
  }
  return data
}

/** 고음 강조(1차 프리엠퍼시스) — 헬륨 느낌의 '쨍한' 음색 */
function brighten(data, amount = 0.55) {
  let prev = 0
  for (let i = 0; i < data.length; i++) {
    const x = data[i]
    data[i] = x + amount * (x - prev)
    prev = x
  }
  return data
}

function ringMod(data, sampleRate, freq = 48, mix = 0.55) {
  for (let i = 0; i < data.length; i++) {
    const m = Math.sin((2 * Math.PI * freq * i) / sampleRate)
    data[i] = data[i] * (1 - mix) + data[i] * m * mix
  }
  return data
}

/**
 * 녹음된 PCM(Float32Array)을 변조해 AudioBuffer 로 돌려준다.
 * @returns {AudioBuffer|null} 무음이면 null
 */
export function transformVoice(ctx, pcm, sampleRate, mode = 'helium') {
  const trimmed = trimSilence(pcm, sampleRate)
  if (!trimmed) return null
  let out
  switch (mode) {
    case 'chipmunk':
      out = resample(trimmed, 1.6)
      break
    case 'alien':
      out = ringMod(granularPitchShift(trimmed, sampleRate, 1.3), sampleRate)
      break
    case 'helium':
    default:
      out = granularPitchShift(trimmed, sampleRate, 1.75)
  }
  normalize(out)
  if (mode === 'helium') normalize(brighten(out))
  const buffer = ctx.createBuffer(1, out.length, sampleRate)
  buffer.getChannelData(0).set(out)
  return buffer
}
