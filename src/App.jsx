import { useCallback, useEffect, useRef, useState } from 'react'
import { CHARACTER_MAP, buildSprites } from './engine/characters'
import { getAudioContext, startRecording, playReel, micErrorMessage, MAX_RECORD_SEC } from './engine/audio'
import { transformVoice, VOICE_MODES } from './engine/voice'
import { buildShareUrl, pickVideoMime, readShared } from './engine/share'
import CharacterPicker from './components/CharacterPicker'
import Stage from './components/Stage'
import RecordButton from './components/RecordButton'
import AdBanner from './components/AdBanner'
import ExportModal from './components/ExportModal'
import Toast from './components/Toast'

const shared = readShared()
const initialChar = shared?.charId || 'dino'

export default function App() {
  const [charId, setCharId] = useState(initialChar)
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

  useEffect(() => {
    buildSprites()
      .then(setSprites)
      .catch((e) => {
        console.error(e)
        showToast('캐릭터를 불러오지 못했어요. 새로고침 해주세요.', 5000)
      })
    if (shared) setTimeout(() => showToast('친구가 보낸 릴스 템플릿이에요! 녹음해서 따라해 보세요 🎤', 3500), 400)
  }, [showToast])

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
    const p = playReel(voice, live.charId)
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
  }, [])

  /* ---------------- 목소리 모드 ---------------- */
  const changeVoice = (mode) => {
    setVoiceMode(mode)
    if (rawRef.current && applyVoice(mode)) play()
  }

  /* ---------------- 영상 저장 ---------------- */
  const exportVideo = async () => {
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
    setExportProg(0)
    setPhase('exporting')
    recorder.start(250)
    await new Promise((r) => setTimeout(r, 150))
    const p = playReel(voiceRef.current, live.charId, dest)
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
    setExportResult({ url: URL.createObjectURL(blob), blob, ext, filename: `ttara-reels-${charId}-${stamp}.${ext}` })
  }

  const closeExport = () => {
    if (exportResult) URL.revokeObjectURL(exportResult.url)
    setExportResult(null)
  }

  /* ---------------- 링크 공유 ---------------- */
  const shareLink = async () => {
    const url = buildShareUrl({ charId, top: captions.top, bottom: captions.bottom, voiceMode })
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

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col gap-2 px-3 pt-[max(.5rem,env(safe-area-inset-top))] pb-[max(.5rem,env(safe-area-inset-bottom))] select-none">
      {/* 헤더 + 캐릭터 선택 */}
      <header className="shrink-0">
        <div className="mb-1.5 flex items-center justify-between">
          <h1 className="text-[15px] font-black tracking-tight">
            따라쟁이 릴스 <span className="text-[#FF2D55]">●</span>
          </h1>
          <span className="text-[11px] font-semibold text-white/45">말하면 따라해요 · 최대 {MAX_RECORD_SEC}초</span>
        </div>
        <CharacterPicker value={charId} onChange={selectChar} disabled={recording || busy} />
      </header>

      {/* 9:16 무대 */}
      <main ref={stageWrapRef} className="flex min-h-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
        <Stage sprites={sprites} live={live} captions={captions} onCaption={onCaption} hideCaptions={phase === 'exporting'}>
          {!sprites && (
            <div className="absolute inset-0 flex items-center justify-center text-sm text-white/60">캐릭터 불러오는 중…</div>
          )}

          {/* 목소리 모드 */}
          {!busy && !recording && (
            <div className="absolute inset-x-0 top-[19.5%] flex justify-center gap-1.5">
              {VOICE_MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => changeVoice(m.id)}
                  className={`rounded-full px-2 py-1 text-[11px] font-extrabold backdrop-blur transition active:scale-95 ${
                    voiceMode === m.id ? 'bg-white text-zinc-900' : 'bg-black/35 text-white/90'
                  }`}
                  aria-pressed={voiceMode === m.id}
                >
                  {m.emoji} {m.name}
                </button>
              ))}
            </div>
          )}

          {/* 상태 표시 */}
          {recording && (
            <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs font-black backdrop-blur">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF2D55]" /> REC {elapsed.toFixed(1)}s / {MAX_RECORD_SEC}s
            </div>
          )}
          {recording && (
            <div className="absolute inset-x-0 top-[26%] text-center text-sm font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,.6)]">
              지금 말해보세요! {char.emoji} 가 듣고 있어요
            </div>
          )}
          {phase === 'idle' && sprites && (
            <div className="pointer-events-none absolute inset-x-0 top-[27%] text-center text-[13px] font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,.6)]">
              👇 빨간 버튼을 누르고 말해보세요
              <div className="mt-0.5 text-[11px] font-semibold opacity-80">자막은 눌러서 바로 수정할 수 있어요 ✏️</div>
            </div>
          )}
          {phase === 'processing' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/45 backdrop-blur-[2px]">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" />
              <div className="text-sm font-black">{VOICE_MODES.find((m) => m.id === voiceMode)?.emoji} 목소리 변조 중…</div>
            </div>
          )}
          {phase === 'exporting' && (
            <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-xs font-black backdrop-blur">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF2D55]" /> 영상 만드는 중 {Math.round(exportProg * 100)}%
            </div>
          )}
          {phase === 'ready' && (
            <button
              onClick={play}
              aria-label="다시 보기"
              className="absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-2xl backdrop-blur transition active:scale-90"
            >
              ▶
            </button>
          )}
          {phase === 'playing' && (
            <button
              onClick={() => {
                stopPlayback()
                setPhase('ready')
              }}
              aria-label="정지"
              className="absolute top-4 right-3 rounded-full bg-black/40 px-2.5 py-1 text-xs font-black backdrop-blur"
            >
              ■ 정지
            </button>
          )}
        </Stage>
      </main>

      {/* 하단 컨트롤: 영상 저장 · 녹음 · 링크 공유 */}
      <section className="flex shrink-0 items-center justify-between gap-2">
        <button
          onClick={exportVideo}
          disabled={!hasVoice || busy || recording}
          className="flex h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-white text-zinc-900 transition active:scale-95 disabled:bg-white/15 disabled:text-white/40"
        >
          <span className="text-lg leading-none">🎬</span>
          <span className="mt-0.5 text-[11px] leading-tight font-black">릴스/쇼츠용<br />영상 저장</span>
        </button>

        <RecordButton
          recording={recording}
          elapsed={elapsed}
          disabled={!sprites || busy}
          onClick={onRecordClick}
          label={hasVoice ? '다시\n녹음' : '녹음하기'}
        />

        <button
          onClick={shareLink}
          disabled={busy}
          className="flex h-14 flex-1 flex-col items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15 transition active:scale-95 disabled:opacity-40"
        >
          <span className="text-lg leading-none">🔗</span>
          <span className="mt-0.5 text-[11px] leading-tight font-black">친구에게<br />링크 공유</span>
        </button>
      </section>

      {/* 광고 배너 영역 */}
      <footer className="shrink-0">
        <AdBanner />
      </footer>

      <ExportModal result={exportResult} onClose={closeExport} onToast={showToast} />
      <Toast message={toast} />
    </div>
  )
}
