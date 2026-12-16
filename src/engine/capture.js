// 캔버스(+오디오) 녹화 공용 헬퍼
import { getAudioContext } from './audio'
import { pickVideoMime } from './share'

export const canRecordCanvas = (canvas) => !!canvas?.captureStream && typeof MediaRecorder !== 'undefined'

function makeRecorder(stream, bitrate) {
  const mime = pickVideoMime()
  try {
    return new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: bitrate, audioBitsPerSecond: 128_000 })
  } catch {
    return new MediaRecorder(stream)
  }
}

/** 영상만 녹화 시작 (도전 장면 클립용). stop() → Blob */
export function recordClip(canvas, fps = 30) {
  const stream = canvas.captureStream(fps)
  const rec = makeRecorder(stream, 2_500_000)
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise((r) => (rec.onstop = r))
  rec.start(200)
  return {
    async stop() {
      if (rec.state !== 'inactive') rec.stop()
      await stopped
      stream.getTracks().forEach((t) => t.stop())
      return new Blob(chunks, { type: (rec.mimeType || 'video/webm').split(';')[0] })
    },
  }
}

/**
 * 캔버스 화면 + 오디오를 하나의 영상 파일로 녹화한다.
 * @param {(dest: MediaStreamAudioDestinationNode) => Promise<void>} run  이 함수가 끝날 때까지 녹화
 * @returns {Promise<{blob: Blob, ext: string}>}
 */
export async function recordReel(canvas, run) {
  const ac = getAudioContext()
  await ac.resume()
  const dest = ac.createMediaStreamDestination()
  const vStream = canvas.captureStream(30)
  const stream = new MediaStream([...vStream.getVideoTracks(), ...dest.stream.getAudioTracks()])
  const rec = makeRecorder(stream, 5_000_000)
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise((r) => (rec.onstop = r))
  rec.start(250)
  await new Promise((r) => setTimeout(r, 150))
  try {
    await run(dest)
  } finally {
    await new Promise((r) => setTimeout(r, 250))
    rec.stop()
    await stopped
    stream.getTracks().forEach((t) => t.stop())
  }
  const type = (rec.mimeType || 'video/webm').split(';')[0]
  return { blob: new Blob(chunks, { type }), ext: type.includes('mp4') ? 'mp4' : 'webm' }
}

/** 녹화한 클립을 다시 재생할 <video> 준비 */
export function makeClipVideo(url) {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.src = url
    const ok = () => resolve(v)
    v.addEventListener('loadeddata', ok, { once: true })
    v.addEventListener('error', ok, { once: true })
    setTimeout(ok, 3000)
    v.load()
  })
}

export async function restartVideo(v, loop = false) {
  if (!v) return
  v.loop = loop
  try {
    v.currentTime = 0
  } catch {
    /* noop */
  }
  try {
    await v.play()
  } catch {
    /* 자동재생 차단 등 — 마지막 프레임이라도 보여준다 */
  }
}

export function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}
