import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { buildSprites } from './engine/characters'
import { buildStickers } from './engine/stickers'
import { CUES, CUE_MAP, renderCue } from './engine/cues'
import { analyze, syncScore, judgeComment } from './engine/score'
import { getAudioContext, startRecording, playBuffer, pcmToBuffer, micErrorMessage } from './engine/audio'
import { startBgm } from './engine/bgm'
import { createChallengeRenderer } from './engine/challengeRenderer'
import { canRecordCanvas, recordClip, recordReel, makeClipVideo, restartVideo, stamp } from './engine/capture'
import { buildChallengeUrl } from './engine/share'
import { STAGE_W, STAGE_H } from './engine/renderer'
import StudioHeader from './components/StudioHeader'
import VoiceOrb from './components/VoiceOrb'
import AdBanner from './components/AdBanner'
import ExportModal from './components/ExportModal'
import Toast from './components/Toast'
import { FilmIcon, CloseIcon, SPRING, SPRING_SOFT, TAP } from './components/icons'

const ROUND_SEC = 5
const REEL_SEC = 15
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const CAM_MODES = [
  { id: 'avatar', emoji: '🧸', prefix: '캐릭터 ', name: '아바타' },
  { id: 'selfie', emoji: '🤳', prefix: '내 얼굴 ', name: '셀카' },
]

/** 짧은 효과음 (카운트다운 삑 / 결과 팡파레) */
function blip(freq, dur = 0.09, when = 0, dest, type = 'square', vol = 0.12) {
  const ac = getAudioContext()
  const t = ac.currentTime + when
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g)
  g.connect(ac.destination)
  if (dest) g.connect(dest)
  o.start(t)
  o.stop(t + dur + 0.02)
}
function fanfare(score, dest) {
  const notes = score >= 85 ? [523, 659, 784, 1047, 1319] : score >= 70 ? [523, 659, 784] : [392, 370, 349, 330]
  notes.forEach((f, i) => blip(f, score >= 70 ? 0.16 : 0.3, i * (score >= 70 ? 0.11 : 0.24), dest, score >= 70 ? 'square' : 'sawtooth', 0.1))
}

/**
 * 🎭 얼굴 & 성대모사 듀엣 챌린지
 * @param {{cueId:string, score:number}|null} friend 도전장 링크로 들어온 친구 기록
 */
export default function Challenge({ friend, onHome, onPro, onMode }) {
  const [cueId, setCueId] = useState(CUE_MAP[friend?.cueId] ? friend.cueId : 'cow')
  const [camMode, setCamMode] = useState('avatar')
  const [filter, setFilter] = useState(null)
  // idle | cue | countdown | recording | analyzing | exporting
  const [phase, setPhase] = useState('idle')
  const [r1, setR1] = useState(null)
  const [r2, setR2] = useState(null)
  const [duet, setDuet] = useState(null) // null | 'ready' | 'result'
  const [elapsed, setElapsed] = useState(0)
  const [assets, setAssets] = useState(null)
  const [toast, setToast] = useState('')
  const [exportResult, setExportResult] = useState(null)
  const [banner, setBanner] = useState(!!friend)

  const liveRef = useRef(null)
  if (!liveRef.current) liveRef.current = { cueId, camMode, filter: null, scene: 'perform', duet: null, analyser: null, level: 0, r1: null, r2: null }
  const live = liveRef.current
  live.cueId = cueId
  live.camMode = camMode
  live.filter = camMode === 'selfie' ? filter : null

  const canvasRef = useRef(null)
  const camRef = useRef(null) // { stream, video }
  const playRef = useRef(null)
  const recRef = useRef(null)
  const aliveRef = useRef(true)
  const toastTimer = useRef(null)
  const cue = CUE_MAP[cueId]

  const showToast = useCallback((msg, ms = 2800) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), ms)
  }, [])

  /* ---------------- 에셋 & 렌더러 ---------------- */
  useEffect(() => {
    aliveRef.current = true
    Promise.all([buildSprites(), buildStickers()])
      .then(([sprites, stickers]) => aliveRef.current && setAssets({ sprites, stickers }))
      .catch(() => showToast('리소스를 불러오지 못했어요. 새로고침 해주세요.', 5000))
    return () => {
      aliveRef.current = false
    }
  }, [showToast])

  useEffect(() => {
    if (!assets || !canvasRef.current) return
    return createChallengeRenderer(canvasRef.current, assets.sprites, assets.stickers, live)
  }, [assets, live])

  /* ---------------- 카메라 ---------------- */
  const stopCamera = useCallback(() => {
    camRef.current?.stream.getTracks().forEach((t) => t.stop())
    camRef.current = null
    live.camVideo = null
  }, [live])

  useEffect(() => {
    if (camMode !== 'selfie') {
      stopCamera()
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported')
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 1280 } },
          audio: false,
        })
        if (cancelled) return stream.getTracks().forEach((t) => t.stop())
        const video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.srcObject = stream
        await video.play().catch(() => {})
        // 재생을 기다리는 사이 아바타로 바꾸거나 화면을 나갔으면 카메라를 바로 끈다
        if (cancelled) return stream.getTracks().forEach((t) => t.stop())
        camRef.current = { stream, video }
        live.camVideo = video
      } catch (e) {
        if (cancelled) return
        console.error(e)
        showToast(e?.name === 'NotAllowedError' ? '카메라 권한을 허용해 주세요 📷' : '카메라를 켤 수 없어 아바타 모드로 진행해요.', 3500)
        setCamMode('avatar')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [camMode, live, showToast, stopCamera])

  const stopAudio = useCallback(() => {
    playRef.current?.stop()
    playRef.current = null
  }, [])

  const revoke = (r) => {
    if (r?.video) r.video.pause()
    if (r?.url) URL.revokeObjectURL(r.url)
  }

  useEffect(
    () => () => {
      stopAudio()
      recRef.current?.stop()
      stopCamera()
      revoke(live.r1)
      revoke(live.r2)
    },
    [live, stopAudio, stopCamera],
  )

  /* ---------------- 상태 초기화 ---------------- */
  const resetRounds = useCallback(() => {
    revoke(live.r1)
    revoke(live.r2)
    live.r1 = null
    live.r2 = null
    live.duet = null
    live.scene = 'perform'
    setR1(null)
    setR2(null)
    setDuet(null)
  }, [live])

  const selectCue = (id) => {
    if (id === cueId) return
    stopAudio()
    resetRounds()
    setCueId(id)
    setPhase('idle')
  }

  const baseScene = () => (live.duet ? 'duet' : live.r1 ? 'result' : 'perform')

  /* ---------------- 1) 제시음 듣기 ---------------- */
  const listen = async () => {
    stopAudio()
    const ac = getAudioContext()
    const buf = await renderCue(cueId, ac.sampleRate)
    live.scene = 'cue'
    setPhase('cue')
    const p = playBuffer(buf)
    playRef.current = p
    live.analyser = p.analyser
    await p.done
    if (playRef.current !== p) return
    playRef.current = null
    live.analyser = null
    live.scene = baseScene()
    setPhase('idle')
  }

  /* ---------------- 2) 5초 도전 녹화 + 채점 ---------------- */
  const startRound = async (which) => {
    stopAudio()
    live.analyser = null
    const ac = getAudioContext()
    let rec
    try {
      rec = await startRecording()
    } catch (e) {
      console.error(e)
      live.scene = baseScene()
      setPhase('idle')
      return showToast(micErrorMessage(e), 3500)
    }
    recRef.current = rec
    const refBuf = await renderCue(cueId, ac.sampleRate)

    if (which === 1) resetRounds()
    else {
      revoke(live.r2)
      live.r2 = null
      setR2(null)
      live.duet = 'ready'
      setDuet('ready')
      live.r1.video?.pause()
    }
    live.scene = which === 2 ? 'duet' : 'perform'
    setPhase('countdown')
    for (const n of [3, 2, 1]) {
      live.countdown = { n, at: performance.now() }
      blip(660, 0.08)
      await sleep(650)
    }
    live.countdown = null
    blip(990, 0.16)
    if (!aliveRef.current) return

    // 카운트다운 동안 들어온 소리는 채점에서 제외
    const offset = Math.round(((performance.now() - rec.startedAt) / 1000) * ac.sampleRate)
    const clip = canRecordCanvas(live.perfCanvas) ? recordClip(live.perfCanvas) : null
    const t0 = performance.now()
    live.rec = { startPerf: t0, dur: ROUND_SEC * 1000 }
    live.analyser = rec.analyser
    setElapsed(0)
    setPhase('recording')
    const timer = setInterval(() => setElapsed((performance.now() - t0) / 1000), 100)
    let friendPlay = null
    if (which === 2) {
      // 듀엣: 1P 영상·목소리를 틀어놓고 2P 가 동시에 따라한다
      restartVideo(live.r1.video)
      friendPlay = playBuffer(live.r1.audio, { gain: 0.5 })
    }
    await sleep(ROUND_SEC * 1000)
    clearInterval(timer)
    friendPlay?.stop()
    const { pcm, sampleRate } = rec.stop()
    recRef.current = null
    live.rec = null
    live.analyser = null
    if (!aliveRef.current) return
    setPhase('analyzing')
    const blob = clip ? await clip.stop() : null
    await sleep(500) // 심사위원 고민하는 척

    const user = pcm.subarray(Math.min(offset, pcm.length))
    const feat = analyze(user, sampleRate)
    const ref = analyze(refBuf.getChannelData(0), refBuf.sampleRate)
    if (!feat || !ref) {
      showToast('소리가 잘 안 들렸어요. 더 크게 따라해 볼까요? 🗣️', 3200)
      if (which === 2) restartVideo(live.r1.video, true)
      live.scene = baseScene()
      return setPhase('idle')
    }
    const { score } = syncScore(ref, feat, cue.pitched)
    const url = blob?.size ? URL.createObjectURL(blob) : null
    const result = {
      score,
      comment: judgeComment(cue, score),
      audio: pcmToBuffer(user, sampleRate),
      url,
      video: url ? await makeClipVideo(url) : null,
    }
    if (!aliveRef.current) return revoke(result)
    live.resultAt = performance.now()
    fanfare(score)
    if (which === 1) {
      live.r1 = result
      live.scene = 'result'
      setR1(result)
      if (friend && friend.cueId === cueId) {
        setTimeout(() => {
          if (score > friend.score) showToast(`🎉 친구 기록(${friend.score}점) 격파! 도전장을 되돌려 보내세요`, 4000)
          else showToast(`😤 친구 기록까지 ${friend.score - score + 1}점! 다시 도전?`, 4000)
        }, 1800)
      }
    } else {
      live.r2 = result
      live.duet = 'result'
      setR2(result)
      setDuet('result')
      restartVideo(live.r1.video, true)
      restartVideo(result.video, true)
    }
    setPhase('idle')
  }

  const enterDuet = () => {
    if (!live.r1) return
    stopAudio()
    live.duet = 'ready'
    live.scene = 'duet'
    setDuet('ready')
    restartVideo(live.r1.video, true) // 1P 영상 미리보기(무음 반복)
    if (camMode !== 'selfie') showToast('2P 는 셀카 모드로 찍으면 더 웃겨요 🤳', 3000)
  }

  const exitDuet = () => {
    stopAudio()
    revoke(live.r2)
    live.r2 = null
    live.duet = null
    live.scene = 'result'
    live.r1?.video?.pause()
    setR2(null)
    setDuet(null)
  }

  /* ---------------- 3) 릴스 저장 ---------------- */
  const exportReel = async ({ watermark = true } = {}) => {
    const canvas = canvasRef.current
    if (!live.r1) return showToast('먼저 도전 녹화를 해주세요 🎤')
    if (!canRecordCanvas(canvas) || !live.r1.video) return showToast('이 브라우저는 영상 저장을 지원하지 않아요 😢 (크롬/사파리 최신 버전 권장)', 3500)
    stopAudio()
    const ac = getAudioContext()
    const isDuet = live.duet === 'result' && !!live.r2?.video
    const cueBuf = await renderCue(cueId, ac.sampleRate)
    const cueEnd = cueBuf.duration + 0.8
    const clipEnd = cueEnd + ROUND_SEC + 0.2
    setPhase('exporting')
    live.r1.video.pause()
    live.r2?.video?.pause()
    let out
    try {
      out = await recordReel(canvas, async (dest) => {
        live.watermark = watermark
        live.reel = { t0: performance.now(), cueEnd, clipEnd, end: REEL_SEC, duet: isDuet }
        // ① 제시음 원본
        const c = playBuffer(cueBuf, { dest, delay: 0.35 })
        live.analyser = c.analyser
        await sleep(cueEnd * 1000)
        // ② 성대모사 (듀엣이면 두 사람 동시에)
        restartVideo(live.r1.video)
        const a1 = playBuffer(live.r1.audio, { dest, gain: isDuet ? 0.8 : 1 })
        live.analyser = a1.analyser
        if (isDuet) {
          restartVideo(live.r2.video)
          playBuffer(live.r2.audio, { dest, gain: 0.8 })
        }
        await sleep((clipEnd - cueEnd) * 1000)
        // ③ 점수 공개
        live.analyser = null
        fanfare(isDuet ? Math.max(live.r1.score, live.r2.score) : live.r1.score, dest)
        const bus = ac.createGain()
        const rest = REEL_SEC - clipEnd
        bus.gain.setValueAtTime(0.22, ac.currentTime)
        bus.gain.setValueAtTime(0.22, ac.currentTime + rest - 0.6)
        bus.gain.linearRampToValueAtTime(0.0001, ac.currentTime + rest)
        bus.connect(ac.destination)
        bus.connect(dest)
        const bgm = startBgm(ac, bus, cue.charId, ac.currentTime + 0.5, ac.currentTime + rest)
        await sleep(rest * 1000)
        bgm.stop()
        setTimeout(() => bus.disconnect(), 300)
      })
    } catch (e) {
      console.error(e)
    }
    live.reel = null
    live.watermark = true
    live.analyser = null
    live.resultAt = performance.now() - 5000 // 결과 화면은 애니메이션 끝난 상태로
    if (isDuet) {
      restartVideo(live.r1.video, true)
      restartVideo(live.r2.video, true)
    }
    setPhase('idle')
    if (!out?.blob.size) return showToast('영상 만들기에 실패했어요. 다시 시도해 주세요.')
    setExportResult({
      watermark,
      url: URL.createObjectURL(out.blob),
      blob: out.blob,
      ext: out.ext,
      filename: `ttara-${isDuet ? 'duet' : 'challenge'}-${cueId}-${stamp()}.${out.ext}`,
    })
  }

  const closeExport = () => {
    const url = exportResult?.url
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000)
    setExportResult(null)
  }

  /* ---------------- 도전장 링크 ---------------- */
  const sendChallenge = async () => {
    if (!r1) return
    const url = buildChallengeUrl(cueId, r1.score)
    let copied = false
    try {
      await navigator.clipboard.writeText(url)
      copied = true
      showToast('🔥 도전장 링크를 복사했어요! 친구에게 붙여넣기 하세요')
    } catch {
      /* 아래 공유 시트/프롬프트로 대체 */
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: '성대모사 도전장 🔥', text: `나 ${cue.emoji} ${cue.name} 싱크로율 ${r1.score}점 나왔다. 이 기록 깨봐!`, url })
      } catch {
        /* 취소 */
      }
    } else if (!copied) window.prompt('아래 링크를 복사해서 친구에게 보내세요', url)
  }

  /* ---------------- UI ---------------- */
  const recording = phase === 'recording'
  const busy = phase !== 'idle'
  const friendCue = friend && CUE_MAP[friend.cueId]
  const pop = { initial: { opacity: 0, scale: 0.8, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.85, y: 4 }, transition: SPRING_SOFT }
  const orbLabel = recording ? '녹화 중…' : phase === 'countdown' ? '준비!' : duet === 'ready' ? '듀엣 5초 도전' : duet === 'result' ? '2P 다시 도전' : r1 ? '다시 도전' : '5초 도전 녹화'
  const showSetup = !busy && assets && (duet === 'ready' || (!r1 && !duet))
  const winner = r1 && r2 ? (r1.score === r2.score ? '무승부' : r1.score > r2.score ? '1P 승리' : '2P 승리') : null

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col gap-3 px-5 pt-[max(.9rem,env(safe-area-inset-top))] pb-[max(.8rem,env(safe-area-inset-bottom))] select-none short:gap-2">
      {/* 도발 배너 */}
      <AnimatePresence>
        {banner && friendCue && (
          <motion.div
            initial={{ opacity: 0, y: -30, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -20, height: 0 }}
            transition={SPRING_SOFT}
            role="status"
            className="shrink-0 overflow-hidden"
          >
            <div className="glow-border flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF4D8D]/35 to-[#7C5CFF]/35 px-3.5 py-2.5 text-[12.5px] leading-snug short:py-1.5 short:text-[12px] font-bold backdrop-blur-xl">
              <span className="text-lg">🔥</span>
              <span className="flex-1">
                친구가 {friendCue.emoji} {friendCue.name} <b className="text-[#FFD84D]">{friend.score}점</b>을 기록했습니다!<span className="short:hidden"> 이 기록을 깨보세요!</span>
              </span>
              <button onClick={() => setBanner(false)} aria-label="배너 닫기" className="text-white/60"><CloseIcon size={16} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="shrink-0">
        <StudioHeader mode="challenge" onMode={onMode} onHome={onHome} onPro={onPro} disabled={busy} />
        {/* 제시음 선택 */}
        <div className="glass mt-2 flex gap-0.5 overflow-x-auto short:mt-1.5 rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="radiogroup" aria-label="제시음 선택">
          {CUES.map((c) => {
            const active = c.id === cueId
            return (
              <motion.button
                key={c.id}
                role="radio"
                aria-checked={active}
                aria-label={c.name}
                disabled={busy}
                onClick={() => selectCue(c.id)}
                whileTap={TAP}
                transition={SPRING}
                className="relative flex min-w-[52px] flex-1 items-center justify-center gap-1 rounded-2xl px-1 py-2 short:py-1.5 disabled:opacity-50"
              >
                {active && <motion.span layoutId="cue-active" transition={SPRING_SOFT} className="glass-strong glow-border absolute inset-0 rounded-full" />}
                <motion.span className="relative text-[17px] leading-none" animate={{ scale: active ? 1.15 : 0.9, rotate: active ? [0, -12, 10, 0] : 0 }} transition={{ ...SPRING_SOFT, rotate: { duration: 0.45 } }}>
                  {c.emoji}
                </motion.span>
                <span className={`relative text-[11px] font-extrabold whitespace-nowrap ${active ? 'text-white' : 'text-white/50'}`}>{c.short}</span>
              </motion.button>
            )
          })}
        </div>
      </header>

      {/* 무대 */}
      <main className="flex min-h-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
        <div className="glow-border @container relative aspect-[9/16] w-[min(100cqw,calc(100cqh*9/16))] overflow-hidden rounded-[30px] bg-[#0d0e12] shadow-[0_20px_60px_rgba(0,0,0,.55),0_0_60px_rgba(110,90,255,.18)]">
          <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="absolute inset-0 h-full w-full" />
          {!assets && <div className="absolute inset-0 flex items-center justify-center text-sm font-medium text-white/50">불러오는 중…</div>}
          <p className="sr-only" aria-live="polite" data-testid="judge">
            {r1 ? r1.comment : ''} {winner || ''}
          </p>

          <AnimatePresence>
            {/* 카메라 모드 & 필터 */}
            {showSetup && (
              <motion.div key="setup" {...pop} className={`absolute inset-x-0 flex flex-col items-center gap-1.5 tiny:gap-1 ${duet ? 'top-[53%]' : 'top-[12.5%]'}`}>
                <div className="glass-dark flex gap-0.5 rounded-full p-1" role="radiogroup" aria-label="화면 모드">
                  {CAM_MODES.map((m) => (
                    <motion.button key={m.id} role="radio" aria-checked={camMode === m.id} onClick={() => setCamMode(m.id)} whileTap={TAP} transition={SPRING} className="relative rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap">
                      {camMode === m.id && <motion.span layoutId="cam-active" transition={SPRING_SOFT} className="glass-strong absolute inset-0 rounded-full" />}
                      <span className={`relative ${camMode === m.id ? 'text-white' : 'text-white/55'}`}>{m.emoji} <span className="tiny:hidden">{m.prefix}</span>{m.name}</span>
                    </motion.button>
                  ))}
                </div>
                {camMode === 'selfie' && (
                  <motion.div {...pop} className="glass-dark flex gap-0.5 rounded-full p-1 tiny:rounded-[18px] tiny:p-0.5" aria-label="코믹 필터">
                    {[
                      { id: 'bulge', emoji: '👀', name: '왕방울' },
                      { id: 'sticker', emoji: cue.emoji, name: '스티커' },
                      { id: 'shake', emoji: '🔥', name: '킹받음' },
                    ].map((f) => (
                      <motion.button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(filter === f.id ? null : f.id)} whileTap={TAP} transition={SPRING} className="relative rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap tiny:rounded-2xl tiny:px-2 tiny:text-[10px] tiny:leading-[1.3]">
                        {filter === f.id && <motion.span layoutId="filter-active" transition={SPRING_SOFT} className="glass-strong absolute inset-0 rounded-[inherit]" />}
                        <span className={`relative ${filter === f.id ? 'text-white' : 'text-white/55'}`}>{f.emoji} <span className="tiny:block">{f.name}</span></span>
                      </motion.button>
                    ))}
                  </motion.div>
                )}
              </motion.div>
            )}

            {!busy && assets && !r1 && !duet && (
              <motion.div key="hint" {...pop} className="pointer-events-none absolute inset-x-4 bottom-[13%] flex justify-center tiny:inset-x-1 tiny:bottom-2">
                <span className="glass-dark rounded-2xl px-3 py-1.5 text-center text-[10.5px] leading-snug font-semibold whitespace-nowrap tiny:px-2 tiny:py-1 tiny:text-[9.5px] text-white/85">
                  ① 제시음 듣기 → ② 5초 따라하기<br />
                  <span className="text-white/50">AI 심사위원이 싱크로율 채점</span>
                </span>
              </motion.div>
            )}

            {phase === 'analyzing' && (
              <motion.div key="an" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0d0e12]/60 backdrop-blur-md">
                <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/15 border-t-[#9B7BFF]" />
                <div className="text-sm font-bold">🤖 AI 심사위원 채점 중…</div>
              </motion.div>
            )}
            {phase === 'exporting' && (
              <motion.div key="exp" {...pop} className="glass-dark absolute bottom-3.5 left-3.5 flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF4D8D] shadow-[0_0_8px_#FF4D8D]" /> {REEL_SEC}초 릴스 만드는 중…
              </motion.div>
            )}

            {/* 결과 액션 */}
            {!busy && r1 && !duet && (
              <motion.div key="res" {...pop} transition={{ ...SPRING_SOFT, delay: 1.6 }} className="absolute inset-x-3 bottom-3 grid gap-2 tiny:inset-x-2 tiny:bottom-2 tiny:gap-1.5">
                <motion.button onClick={enterDuet} whileTap={{ scale: 0.96 }} transition={SPRING} className="flex h-12 items-center justify-center rounded-[18px] whitespace-nowrap tiny:h-9 tiny:rounded-2xl bg-gradient-to-r from-[#FF4D8D] to-[#7C5CFF] text-[13.5px] tiny:text-[12px] font-extrabold shadow-[0_8px_24px_rgba(255,77,141,.4),inset_0_1px_0_rgba(255,255,255,.35)]">
                  👯 <span className="tiny:hidden">친구랑&nbsp;</span>2분할 듀엣 찍기
                </motion.button>
                <motion.button onClick={() => exportReel()} whileTap={{ scale: 0.96 }} transition={SPRING} className="glass-dark flex h-11 items-center justify-center gap-1.5 rounded-[18px] text-[13px] font-extrabold whitespace-nowrap tiny:h-8 tiny:rounded-2xl tiny:text-[12px]">
                  <FilmIcon size={18} /> {REEL_SEC}초 릴스로 저장
                </motion.button>
              </motion.div>
            )}
            {!busy && duet === 'ready' && (
              <motion.div key="dr" {...pop} className="absolute inset-x-3 bottom-3 flex items-center gap-2 tiny:inset-x-2 tiny:bottom-2 tiny:gap-1">
                <span className="glass-dark flex-1 rounded-2xl px-3 py-2 text-[11px] leading-snug font-semibold text-white/85 tiny:px-2 tiny:py-1.5 tiny:text-[9.5px]">
                  <span className="tiny:hidden">아래 버튼을 누르면 위쪽 1P 영상이 재생돼요.<br />웃음 참고 동시에 따라하기! 🤣</span>
                  <span className="hidden whitespace-nowrap tiny:inline">1P 영상이 재생되면<br />동시에 따라하기! 🤣</span>
                </span>
                <motion.button onClick={exitDuet} whileTap={TAP} transition={SPRING} className="glass-dark shrink-0 rounded-2xl px-3 py-2.5 text-[11px] font-bold tiny:px-2">취소</motion.button>
              </motion.div>
            )}
            {!busy && duet === 'result' && (
              <motion.div key="dres" {...pop} transition={{ ...SPRING_SOFT, delay: 1 }} className="absolute inset-x-3 bottom-3 flex gap-2 tiny:inset-x-2 tiny:bottom-2 tiny:gap-1">
                <motion.button onClick={() => exportReel()} whileTap={{ scale: 0.96 }} transition={SPRING} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-[18px] whitespace-nowrap tiny:h-10 tiny:gap-1 bg-gradient-to-r from-[#7C5CFF] to-[#3B8CFF] text-[13.5px] tiny:text-[11.5px] font-extrabold shadow-[0_8px_24px_rgba(100,90,255,.45),inset_0_1px_0_rgba(255,255,255,.35)]">
                  <FilmIcon size={18} /> 듀엣 릴스 저장
                </motion.button>
                <motion.button onClick={resetRounds} whileTap={TAP} transition={SPRING} className="glass-dark shrink-0 rounded-[18px] px-4 text-[12px] font-bold whitespace-nowrap tiny:px-2 tiny:text-[11px]">처음부터</motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* 하단 컨트롤 */}
      <section className="flex shrink-0 items-start justify-between gap-3">
        <motion.button onClick={listen} disabled={(busy && phase !== 'cue') || !assets} whileTap={TAP} transition={SPRING} className="glass mt-3.5 flex h-[76px] short:mt-2.5 short:h-[66px] flex-1 flex-col items-center justify-center gap-1 rounded-[24px] text-white disabled:opacity-45">
          <span className="text-[20px] leading-none">🔊</span>
          <span className="text-[11px] leading-tight font-bold">제시음 듣기</span>
        </motion.button>

        <VoiceOrb
          live={live}
          recording={recording}
          elapsed={elapsed}
          max={ROUND_SEC}
          disabled={!assets || ['countdown', 'analyzing', 'exporting'].includes(phase)}
          onClick={() => !recording && startRound(duet ? 2 : 1)}
          label={orbLabel}
          ariaLabel={orbLabel}
        />

        <motion.button
          onClick={sendChallenge}
          disabled={!r1 || busy}
          whileTap={TAP}
          transition={SPRING}
          className={`mt-3.5 flex h-[76px] short:mt-2.5 short:h-[66px] flex-1 flex-col items-center justify-center gap-1 rounded-[24px] text-white disabled:opacity-45 ${r1 ? 'glass-strong glow-border' : 'glass'}`}
        >
          <span className="text-[20px] leading-none">🔥</span>
          <span className="text-[11px] leading-tight font-bold">친구에게<br />도전장 보내기</span>
        </motion.button>
      </section>

      <footer className="shrink-0">
        <AdBanner />
      </footer>

      <ExportModal
        result={exportResult}
        onClose={closeExport}
        onToast={showToast}
        onPro={onPro}
        onRemoveWatermark={() => {
          closeExport()
          showToast('워터마크 없는 영상으로 다시 만드는 중이에요 ✨')
          exportReel({ watermark: false })
        }}
      />
      <Toast message={toast} />
    </div>
  )
}
