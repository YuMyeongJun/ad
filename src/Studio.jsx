import { useCallback, useEffect, useRef, useState } from 'react'
import { CHARACTER_MAP, buildSprites } from './engine/characters'
import { getAudioContext, startRecording, playReel, micErrorMessage, MAX_RECORD_SEC } from './engine/audio'
import { transformVoice, VOICE_MODES } from './engine/voice'
import { outroOf } from './engine/scenes'
import { buildShareUrl, pickVideoMime } from './engine/share'
import CharacterPicker from './components/CharacterPicker'
import ScenePicker from './components/ScenePicker'
import Stage from './components/Stage'
import VoiceOrb from './components/VoiceOrb'
import AdBanner from './components/AdBanner'
import ExportModal from './components/ExportModal'
import Toast from './components/Toast'
import StudioHeader from './components/StudioHeader'
import { AnimatePresence, motion } from 'motion/react'
import { FilmIcon, LinkIcon, PlayIcon, StopIcon, SPRING, SPRING_SOFT, TAP } from './components/icons'

/**
 * 녹음 스튜디오 화면.
 * @param {{charId?:string, top?:string, bottom?:string, voiceMode?:string, fromShare?:boolean}} initial 시작 설정
 * @param {() => void} onHome 랜딩 페이지로 돌아가기
 */
export default function Studio({ initial, onHome, onPro, onMode }) {
  const shared = initial
  const initialChar = shared?.charId || 'dino'
  const [charId, setCharId] = useState(initialChar)
  const [sceneId, setSceneId] = useState(shared?.sceneId || 'basic') // 3D 캐릭터의 연출
  const [can3d, setCan3d] = useState(true)
  const [captions, setCaptions] = useState(() => ({
    top: shared?.top || CHARACTER_MAP[initialChar].captions.top,
    bottom: shared?.bottom || CHARACTER_MAP[initialChar].captions.bottom,
  }))
  const [edited, setEdited] = useState(() => ({ top: !!shared?.top, bottom: !!shared?.bottom }))
  const [voiceMode, setVoiceMode] = useState(shared?.voiceMode || 'helium')
  // idle | recording | processing | ready | playing | exporting
  const [phase, setPhase] = useState('idle')
  const [elapsed, setElapsed] = useState(0)
  const [hasVoice, setHasVoice] = useState(false)
  const [sprites, setSprites] = useState(null)
  const [toast, setToast] = useState('')
  const [exportProg, setExportProg] = useState(0)
  const [exportResult, setExportResult] = useState(null)

  // 렌더러(rAF 루프)와 공유하는 가변 상태
  const liveRef = useRef(null)
  if (!liveRef.current) {
    liveRef.current = { charId: initialChar, phase: 'idle', captions, drawCaptions: false, analyser: null, play: null, level: 0 }
  }
  const live = liveRef.current
  live.charId = charId
  live.sceneId = sceneId
  live.phase = phase
  live.captions = captions

  const recRef = useRef(null)
  const recTimerRef = useRef(null)
  const rawRef = useRef(null)
  const voiceRef = useRef(null)
  const stageWrapRef = useRef(null)
  const toastTimer = useRef(null)

  const showToast = useCallback((msg, ms = 2600) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), ms)
  }, [])

  live.onNotice = showToast
  live.on3d = (ok) => {
    live.failed3d = !ok
    setCan3d(ok)
  }
  live.onSceneFail = () => {
    setSceneId('basic')
    showToast('결투 장면을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 골라주세요.', 4000)
  }
  const selectScene = (id) => {
    setSceneId(id)
    if (id === 'duel' && id !== sceneId) showToast('⚡ 화면이 번쩍이고 흔들리는 장면이에요', 2600)
  }

  useEffect(() => {
    buildSprites()
      .then(setSprites)
      .catch((e) => {
        console.error(e)
        showToast('캐릭터를 불러오지 못했어요. 새로고침 해주세요.', 5000)
      })
    if (shared?.fromShare)
      setTimeout(() => {
        if (live.failed3d) return // 3D 를 못 불러왔다는 안내를 덮지 않는다
        showToast(`친구가 보낸 릴스 템플릿이에요! 녹음해서 따라해 보세요 🎤${shared.sceneId === 'duel' ? ' (번쩍이는 장면 주의 ⚡)' : ''}`, 3500)
      }, 400)
  }, [showToast]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- 캐릭터 / 자막 ---------------- */
  const selectChar = (id) => {
    setCharId(id)
    const preset = CHARACTER_MAP[id].captions
    setCaptions((c) => ({ top: edited.top ? c.top : preset.top, bottom: edited.bottom ? c.bottom : preset.bottom }))
  }
  const onCaption = (which, value) => {
    setCaptions((c) => ({ ...c, [which]: value }))
    setEdited((e) => ({ ...e, [which]: true }))
  }

  /* ---------------- 재생 ---------------- */
  const stopPlayback = useCallback(() => {
    const p = live.play
    live.play = null
    live.analyser = null
    p?.stop()
  }, [live])

  const play = useCallback(() => {
    const voice = voiceRef.current
    if (!voice) return
    stopPlayback()
    getAudioContext()
    const p = playReel(voice, live.charId, undefined, outroOf(CHARACTER_MAP[live.charId].is3d, live.sceneId))
    live.play = p
    live.analyser = p.analyser
    setPhase('playing')
    p.done.then(() => {
      if (live.play !== p) return
      live.play = null
      live.analyser = null
      setPhase('ready')
    })
  }, [live, stopPlayback])

  const applyVoice = useCallback(
    (mode) => {
      const raw = rawRef.current
      if (!raw) return false
      const buf = transformVoice(getAudioContext(), raw.pcm, raw.sampleRate, mode)
      if (!buf) return false
      voiceRef.current = buf
      return true
    },
    [],
  )

  /* ---------------- 녹음 ---------------- */
  const stopRecording = useCallback(async () => {
    const rec = recRef.current
    if (!rec) return
    recRef.current = null
    clearInterval(recTimerRef.current)
    const raw = rec.stop()
    live.analyser = null
    setPhase('processing')
    await new Promise((r) => setTimeout(r, 60)) // "변조 중" 화면이 그려질 시간
    const prevRaw = rawRef.current
    rawRef.current = raw
    if (!applyVoice(voiceMode)) {
      rawRef.current = prevRaw
      showToast('목소리가 잘 안 들렸어요. 조금 더 크게 말해볼까요? 🗣️')
      setPhase(voiceRef.current ? 'ready' : 'idle')
      return
    }
    setHasVoice(true)
    play()
  }, [applyVoice, live, play, showToast, voiceMode])

  const startRec = async () => {
    stopPlayback()
    try {
      const rec = await startRecording()
      recRef.current = rec
      live.analyser = rec.analyser
      setElapsed(0)
      setPhase('recording')
      recTimerRef.current = setInterval(() => {
        const s = (performance.now() - rec.startedAt) / 1000
        setElapsed(s)
        if (s >= MAX_RECORD_SEC) stopRecording()
      }, 100)
    } catch (e) {
      console.error(e)
      showToast(micErrorMessage(e), 3500)
      setPhase(voiceRef.current ? 'ready' : 'idle')
    }
  }

  const onRecordClick = () => {
    if (phase === 'recording') stopRecording()
    else startRec()
  }

  useEffect(() => () => {
    clearInterval(recTimerRef.current)
    recRef.current?.stop()
    stopPlayback() // 화면을 떠나면 소리도 멈춘다
  }, [stopPlayback])

  /* ---------------- 목소리 모드 ---------------- */
  const changeVoice = (mode) => {
    setVoiceMode(mode)
    if (rawRef.current && applyVoice(mode)) play()
  }

  /* ---------------- 영상 저장 ---------------- */
  const exportVideo = async ({ watermark = true } = {}) => {
    const canvas = stageWrapRef.current?.querySelector('canvas')
    const mime = pickVideoMime()
    if (!voiceRef.current) return showToast('먼저 녹음을 해주세요 🎤')
    if (!canvas?.captureStream || mime === null) return showToast('이 브라우저는 영상 저장을 지원하지 않아요 😢 (크롬/사파리 최신 버전 권장)', 3500)

    stopPlayback()
    const ac = getAudioContext()
    await ac.resume()
    const dest = ac.createMediaStreamDestination()
    const vStream = canvas.captureStream(30)
    const stream = new MediaStream([...vStream.getVideoTracks(), ...dest.stream.getAudioTracks()])
    let recorder
    try {
      recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 128_000 })
    } catch {
      recorder = new MediaRecorder(stream)
    }
    const chunks = []
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const stopped = new Promise((r) => (recorder.onstop = r))

    live.drawCaptions = true
    live.watermark = watermark
    setExportProg(0)
    setPhase('exporting')
    recorder.start(250)
    await new Promise((r) => setTimeout(r, 150))
    const p = playReel(voiceRef.current, live.charId, dest, outroOf(char.is3d, sceneId))
    live.play = p
    live.analyser = p.analyser
    const progTimer = setInterval(() => {
      setExportProg(Math.min(1, (performance.now() - p.startPerf) / (p.endPerf - p.startPerf)))
    }, 120)
    await p.done
    await new Promise((r) => setTimeout(r, 250))
    clearInterval(progTimer)
    recorder.stop()
    await stopped
    stream.getTracks().forEach((t) => t.stop())
    live.drawCaptions = false
    live.play = null
    live.analyser = null
    setPhase('ready')

    const type = (recorder.mimeType || mime || 'video/webm').split(';')[0]
    const blob = new Blob(chunks, { type })
    if (!blob.size) return showToast('영상 만들기에 실패했어요. 다시 시도해 주세요.')
    const ext = type.includes('mp4') ? 'mp4' : 'webm'
    const d = new Date()
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`
    setExportResult({ watermark, url: URL.createObjectURL(blob), blob, ext, filename: `ttara-reels-${charId}-${stamp}.${ext}` })
  }

  const closeExport = () => {
    const url = exportResult?.url
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000) // 닫힘 애니메이션 뒤 해제
    setExportResult(null)
  }

  /* ---------------- 링크 공유 ---------------- */
  const shareLink = async () => {
    const url = buildShareUrl({ charId, sceneId, top: captions.top, bottom: captions.bottom, voiceMode })
    const char = CHARACTER_MAP[charId]
    const data = { title: '따라쟁이 릴스 🎬', text: `${char.emoji} ${char.full}가 내 말을 따라해요 ㅋㅋ 너도 만들어봐!`, url }
    if (navigator.share) {
      try {
        await navigator.share(data)
        return
      } catch (e) {
        if (e?.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      showToast('링크를 복사했어요! 친구에게 붙여넣기 해주세요 🔗')
    } catch {
      window.prompt('아래 링크를 복사해서 공유하세요', url)
    }
  }

  /* ---------------- UI ---------------- */
  const busy = phase === 'processing' || phase === 'exporting'
  const recording = phase === 'recording'
  const char = CHARACTER_MAP[charId]
  const pop = {
    initial: { opacity: 0, scale: 0.8, y: 8 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.85, y: 4 },
    transition: SPRING_SOFT,
  }

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col gap-3 px-5 pt-[max(.9rem,env(safe-area-inset-top))] pb-[max(.8rem,env(safe-area-inset-bottom))] select-none short:gap-2">
      {/* 헤더 + 캐릭터 선택 */}
      <header className="shrink-0">
        <StudioHeader mode="voice" onMode={onMode} onHome={onHome} onPro={onPro} disabled={recording || busy} />
        <div className="h-2.5 short:h-1.5" />
        <CharacterPicker value={charId} onChange={selectChar} disabled={recording || busy} />
      </header>

      {/* 9:16 무대 */}
      <main ref={stageWrapRef} className="flex min-h-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
        <Stage sprites={sprites} live={live} captions={captions} onCaption={onCaption} hideCaptions={phase === 'exporting'}>
          {!sprites && (
            <div className="absolute inset-0 flex items-center justify-center text-sm font-medium text-white/50">캐릭터 불러오는 중…</div>
          )}

          <AnimatePresence>
            {/* 3D 연출 선택 */}
            {!busy && !recording && sprites && char.is3d && can3d && <ScenePicker key="scene" value={sceneId} onChange={selectScene} />}

            {/* 목소리 모드 */}
            {!busy && !recording && sprites && (
              <motion.div key="voice" {...pop} className="absolute inset-x-0 top-[20%] flex flex-col items-center gap-1.5 tiny:top-[17.5%] tiny:gap-1">
                <div className="glass-dark flex gap-0.5 rounded-full p-1 tiny:rounded-[18px] tiny:p-0.5">
                  {VOICE_MODES.map((m) => (
                    <motion.button
                      key={m.id}
                      onClick={() => changeVoice(m.id)}
                      whileTap={TAP}
                      transition={SPRING}
                      aria-pressed={voiceMode === m.id}
                      className="relative rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap tiny:rounded-2xl tiny:px-2 tiny:text-[10px] tiny:leading-[1.3]"
                    >
                      {voiceMode === m.id && (
                        <motion.span layoutId="voice-active" transition={SPRING_SOFT} className="glass-strong absolute inset-0 rounded-[inherit]" />
                      )}
                      <span className={`relative ${voiceMode === m.id ? 'text-white' : 'text-white/55'}`}>
                        {m.emoji} <span className="tiny:block">{m.name}</span>
                      </span>
                    </motion.button>
                  ))}
                </div>
                {/* 안내 문구는 선택 버튼과 같은 세로줄에 둔다: 위치를 %로 따로 잡으면 작은 화면에서 서로 겹친다 */}
                {phase === 'idle' && (
                  <div className="pointer-events-none text-center text-[12px] font-semibold whitespace-nowrap text-white/80 drop-shadow-[0_2px_6px_rgba(0,0,0,.7)] tiny:text-[10.5px]">
                    아래 버튼을 누르고 말해보세요<span className="tiny:hidden"> (최대 {MAX_RECORD_SEC}초)</span>
                    <div className="mt-0.5 text-[10.5px] font-medium text-white/50 tiny:hidden">자막은 눌러서 바로 수정할 수 있어요</div>
                  </div>
                )}
              </motion.div>
            )}

            {/* 작은 무대에서는 둘째 줄이 캐릭터 얼굴을 가려서, 하단 자막 아래 빈 곳으로 옮긴다 (3D 는 그 자리에 연출 선택이 있다) */}
            {phase === 'idle' && sprites && !(char.is3d && can3d) && (
              <motion.div key="idle-hint" {...pop} className="pointer-events-none absolute inset-x-0 bottom-2 hidden text-center text-[9.5px] font-medium whitespace-nowrap text-white/60 tiny:block">
                최대 {MAX_RECORD_SEC}초 · 자막은 눌러서 수정
              </motion.div>
            )}

            {/* 상태 표시 */}
            {recording && (
              <motion.div key="rec" {...pop} className="glass-dark absolute top-3.5 left-3.5 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold tabular-nums">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF4D8D] shadow-[0_0_8px_#FF4D8D]" /> REC {elapsed.toFixed(1)}s / {MAX_RECORD_SEC}s
              </motion.div>
            )}
            {recording && (
              <motion.div key="rec-hint" {...pop} className="absolute inset-x-0 top-[21%] flex justify-center">
                <span className="glass-dark rounded-full px-3.5 py-1.5 text-[12px] font-bold">지금 말해보세요! {char.emoji} 가 듣고 있어요</span>
              </motion.div>
            )}
            {phase === 'processing' && (
              <motion.div key="proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0d0e12]/55 backdrop-blur-md">
                <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/15 border-t-[#9B7BFF]" />
                <div className="text-sm font-bold">{VOICE_MODES.find((m) => m.id === voiceMode)?.emoji} 목소리 변조 중…</div>
              </motion.div>
            )}
            {phase === 'exporting' && (
              <motion.div key="exp" {...pop} className="glass-dark absolute top-3.5 left-3.5 flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold tabular-nums">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF4D8D] shadow-[0_0_8px_#FF4D8D]" /> 영상 만드는 중 {Math.round(exportProg * 100)}%
              </motion.div>
            )}
            {phase === 'ready' && (
              <motion.button
                key="replay"
                onClick={play}
                aria-label="다시 보기"
                initial={{ opacity: 0, scale: 0.4, x: '-50%', y: '-50%' }}
                animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
                exit={{ opacity: 0, scale: 0.6, x: '-50%', y: '-50%' }}
                whileTap={{ scale: 0.88, x: '-50%', y: '-50%' }}
                transition={SPRING}
                className="glass-strong glow-border absolute top-1/2 left-1/2 flex h-[68px] w-[68px] items-center justify-center rounded-full pl-1 text-white"
              >
                <PlayIcon size={30} />
              </motion.button>
            )}
            {phase === 'playing' && (
              <motion.button
                key="stop"
                {...pop}
                whileTap={TAP}
                onClick={() => {
                  stopPlayback()
                  setPhase('ready')
                }}
                aria-label="정지"
                className="glass-dark absolute top-5 right-3.5 flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold"
              >
                <StopIcon size={13} /> 정지
              </motion.button>
            )}
          </AnimatePresence>
        </Stage>
      </main>

      {/* 하단 컨트롤: 영상 저장 · 녹음 · 링크 공유 */}
      <section className="flex shrink-0 items-start justify-between gap-3">
        <motion.button
          onClick={() => exportVideo()}
          disabled={!hasVoice || busy || recording}
          whileTap={TAP}
          animate={{ scale: hasVoice && !busy && !recording ? 1 : 0.97 }}
          transition={SPRING}
          className={`mt-3.5 flex h-[76px] short:mt-2.5 short:h-[66px] flex-1 flex-col items-center justify-center gap-1 rounded-[24px] text-white transition-opacity disabled:opacity-45 ${
            hasVoice ? 'glass-strong glow-border' : 'glass'
          }`}
        >
          <FilmIcon size={22} />
          <span className="text-[11px] leading-tight font-bold">릴스/쇼츠용<br />영상 저장</span>
        </motion.button>

        <VoiceOrb
          live={live}
          recording={recording}
          elapsed={elapsed}
          disabled={!sprites || busy}
          onClick={onRecordClick}
          label={recording ? '탭해서 완료' : hasVoice ? '다시 녹음' : '녹음하기'}
        />

        <motion.button
          onClick={shareLink}
          disabled={busy}
          whileTap={TAP}
          transition={SPRING}
          className="glass mt-3.5 flex h-[76px] short:mt-2.5 short:h-[66px] flex-1 flex-col items-center justify-center gap-1 rounded-[24px] text-white disabled:opacity-45"
        >
          <LinkIcon size={22} />
          <span className="text-[11px] leading-tight font-bold">친구에게<br />링크 공유</span>
        </motion.button>
      </section>

      {/* 광고 배너 영역 */}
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
          exportVideo({ watermark: false })
        }}
      />
      <Toast message={toast} />
    </div>
  )
}
