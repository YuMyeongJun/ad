// 공유 링크: 캐릭터/자막/목소리 설정을 URL 해시에 담는다 (서버 불필요)
import { CHARACTER_MAP } from './characters'
import { VOICE_MODES } from './voice'
import { isScene } from './scenes'

export function readShared() {
  try {
    const p = new URLSearchParams(location.hash.slice(1))
    if (!p.has('c')) return null
    const c = CHARACTER_MAP[p.get('c')] ? p.get('c') : 'dino'
    const v = VOICE_MODES.some((m) => m.id === p.get('v')) ? p.get('v') : 'helium'
    const s = isScene(p.get('s')) ? p.get('s') : 'basic' // 예전 링크에는 없다
    return { charId: c, sceneId: s, top: (p.get('t') || '').slice(0, 40), bottom: (p.get('b') || '').slice(0, 40), voiceMode: v }
  } catch {
    return null
  }
}

export function buildShareUrl({ charId, sceneId, top, bottom, voiceMode }) {
  const p = new URLSearchParams({ c: charId, t: top, b: bottom, v: voiceMode })
  if (CHARACTER_MAP[charId].is3d && sceneId && sceneId !== 'basic') p.set('s', sceneId)
  return `${location.origin}${location.pathname}#${p.toString()}`
}

/** 녹화 포맷: 인스타/틱톡 업로드를 위해 mp4 우선, 안 되면 webm */
export function pickVideoMime() {
  if (typeof MediaRecorder === 'undefined') return null
  const list = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,opus',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]
  return list.find((m) => MediaRecorder.isTypeSupported?.(m)) || ''
}

/** 도전장 링크: ?challenge=cow&score=87 */
export function readChallenge() {
  try {
    const p = new URLSearchParams(location.search)
    const id = p.get('challenge')
    if (!id) return null
    const score = Math.max(0, Math.min(100, parseInt(p.get('score'), 10) || 0))
    return { cueId: id, score }
  } catch {
    return null
  }
}

export function buildChallengeUrl(cueId, score) {
  return `${location.origin}${location.pathname}?challenge=${encodeURIComponent(cueId)}&score=${score}`
}
