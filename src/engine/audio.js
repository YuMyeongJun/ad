// 오디오 엔진: 마이크 녹음, 변조 음성 + BGM 재생, 영상 저장용 오디오 스트림
import { startBgm, beatDuration } from './bgm'

export const MAX_RECORD_SEC = 10
export const INTRO_BEATS = 2
export const OUTRO_BEATS = 3

let ctx = null
export function getAudioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    ctx = new AC({ latencyHint: 'interactive' })
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** 0~1 사이 음량 레벨 계산 (RMS) */
const tmp = new Float32Array(2048)
export function readLevel(analyser) {
  if (!analyser) return 0
  const buf = tmp.length >= analyser.fftSize ? tmp.subarray(0, analyser.fftSize) : new Float32Array(analyser.fftSize)
  analyser.getFloatTimeDomainData(buf)
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
  const rms = Math.sqrt(sum / buf.length)
  return Math.max(0, Math.min(1, (rms - 0.008) * 7))
}

export function micErrorMessage(err) {
  if (!window.isSecureContext) return 'HTTPS(또는 localhost) 환경에서만 마이크를 쓸 수 있어요.'
  if (!navigator.mediaDevices?.getUserMedia) return '이 브라우저는 마이크 녹음을 지원하지 않아요.'
  if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') return '마이크 권한을 허용해 주세요 🎤'
  if (err?.name === 'NotFoundError') return '마이크를 찾을 수 없어요.'
  return '마이크를 시작하지 못했어요. 다시 시도해 주세요.'
}

/**
 * 마이크 녹음 시작. PCM 을 직접 수집해 코덱/디코딩 호환성 문제를 피한다.
 * @returns {{ analyser, startedAt, stop: () => {pcm: Float32Array, sampleRate:number} }}
 */
export async function startRecording() {
  const ac = getAudioContext()
  await ac.resume()
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  })
  const source = ac.createMediaStreamSource(stream)
  const analyser = ac.createAnalyser()
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.3
  source.connect(analyser)

  const chunks = []
  let total = 0
  const maxSamples = Math.ceil(ac.sampleRate * (MAX_RECORD_SEC + 0.3))
  const proc = ac.createScriptProcessor(4096, 1, 1)
  proc.onaudioprocess = (e) => {
    if (total >= maxSamples) return
    const data = e.inputBuffer.getChannelData(0)
    chunks.push(new Float32Array(data))
    total += data.length
  }
  const mute = ac.createGain()
  mute.gain.value = 0
  source.connect(proc)
  proc.connect(mute).connect(ac.destination) // 처리 노드를 돌리기 위한 무음 연결 (스피커로 소리 안 나감)

  return {
    analyser,
    startedAt: performance.now(),
    stop() {
      proc.onaudioprocess = null
      try {
        source.disconnect()
        proc.disconnect()
        mute.disconnect()
      } catch {
        /* noop */
      }
      stream.getTracks().forEach((t) => t.stop())
      const pcm = new Float32Array(total)
      let off = 0
      for (const c of chunks) {
        pcm.set(c.subarray(0, Math.min(c.length, total - off)), off)
        off += c.length
        if (off >= total) break
      }
      return { pcm, sampleRate: ac.sampleRate }
    },
  }
}

/**
 * 변조된 목소리 + 8비트 BGM 재생.
 * @param {AudioBuffer} voice
 * @param {string} songId 캐릭터 id
 * @param {MediaStreamAudioDestinationNode} [recordDest] 영상 저장 시 오디오를 함께 보낼 노드
 * @param {number} [outroBeats] 목소리가 끝난 뒤 음악만 이어지는 박자 수
 */
export function playReel(voice, songId, recordDest, outroBeats = OUTRO_BEATS) {
  const ac = getAudioContext()
  const master = ac.createGain()
  master.gain.value = 0.9
  master.connect(ac.destination)
  if (recordDest) master.connect(recordDest)

  const comp = ac.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.ratio.value = 4
  comp.connect(master)
  const bgmBus = ac.createGain()
  bgmBus.connect(comp)

  const voiceGain = ac.createGain()
  voiceGain.gain.value = 1.0
  const analyser = ac.createAnalyser()
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.25
  voiceGain.connect(analyser)
  voiceGain.connect(comp)

  const startAt = ac.currentTime + 0.12
  const beat = beatDuration(songId)
  const voiceAt = startAt + beat * INTRO_BEATS
  const endAt = voiceAt + voice.duration + beat * outroBeats
  const bgm = startBgm(ac, bgmBus, songId, startAt, endAt)

  // 목소리 나오는 동안은 BGM 을 살짝 줄인다(덕킹)
  const g = bgmBus.gain
  g.setValueAtTime(0.42, startAt)
  g.setValueAtTime(0.42, voiceAt - 0.05)
  g.linearRampToValueAtTime(0.22, voiceAt)
  g.setValueAtTime(0.22, voiceAt + voice.duration)
  g.linearRampToValueAtTime(0.42, voiceAt + voice.duration + 0.1)
  g.setValueAtTime(0.42, endAt - 0.5)
  g.linearRampToValueAtTime(0.0001, endAt)

  const src = ac.createBufferSource()
  src.buffer = voice
  src.connect(voiceGain)
  src.start(voiceAt)

  let finished = false
  let resolveDone
  const done = new Promise((r) => (resolveDone = r))
  const finish = () => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    bgm.stop()
    try {
      src.stop()
    } catch {
      /* noop */
    }
    master.gain.setTargetAtTime(0, ac.currentTime, 0.03)
    setTimeout(() => master.disconnect(), 300)
    resolveDone()
  }
  const timer = setTimeout(finish, (endAt - ac.currentTime) * 1000 + 80)

  // performance.now() 기준 시각으로 변환 (렌더러는 rAF 시간으로 동작)
  const toPerf = (t) => performance.now() + (t - ac.currentTime) * 1000
  return {
    analyser,
    beatDur: beat,
    startPerf: toPerf(startAt),
    voicePerf: toPerf(voiceAt),
    voiceEndPerf: toPerf(voiceAt + voice.duration),
    endPerf: toPerf(endAt),
    done,
    stop: finish,
  }
}

/**
 * AudioBuffer 하나를 재생한다. (제시음·녹음 다시듣기 공용)
 * @param {{gain?:number, delay?:number, dest?:AudioNode}} opts dest: 영상 저장용 오디오 노드
 */
export function playBuffer(buffer, { gain = 1, delay = 0.05, dest } = {}) {
  const ac = getAudioContext()
  const g = ac.createGain()
  g.gain.value = gain
  const analyser = ac.createAnalyser()
  analyser.fftSize = 1024
  analyser.smoothingTimeConstant = 0.25
  g.connect(analyser)
  g.connect(ac.destination)
  if (dest) g.connect(dest)
  const src = ac.createBufferSource()
  src.buffer = buffer
  src.connect(g)
  src.start(ac.currentTime + delay)
  let finished = false
  let resolveDone
  const done = new Promise((r) => (resolveDone = r))
  const finish = () => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    try {
      src.stop()
    } catch {
      /* noop */
    }
    setTimeout(() => g.disconnect(), 100)
    resolveDone()
  }
  const timer = setTimeout(finish, (delay + buffer.duration) * 1000 + 60)
  return { analyser, done, stop: finish }
}

/** PCM → AudioBuffer (피크 정규화) */
export function pcmToBuffer(pcm, sampleRate) {
  const ac = getAudioContext()
  let peak = 0
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]))
  const g = peak > 1e-4 ? Math.min(0.9 / peak, 10) : 1
  const buf = ac.createBuffer(1, Math.max(1, pcm.length), sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < pcm.length; i++) d[i] = pcm[i] * g
  return buf
}
