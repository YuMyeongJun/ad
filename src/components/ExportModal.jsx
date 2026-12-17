import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CloseIcon, DownloadIcon, ShareIcon, SPRING, SPRING_SOFT, TAP } from './icons'
import { ghostBtn, primaryBtn } from './Modal'
import UnlockGate from './UnlockGate'
import { PLANS, SHARE_CAPTION } from '../config'

const WATERMARK_FEATURE = { title: '워터마크 제거하기', desc: '영상 우측 하단의 로고 없이 깔끔하게 저장해요' }

// 웹에서는 인스타 릴스 작성 화면을 직접 열 수 없어, 저장 후 앱에서 올리는 순서를 안내한다
const HOW_TO = ['영상을 기기에 저장해요', '휴대폰에서 인스타그램 앱을 열어요', '새 릴스에서 저장한 영상을 골라요', '아래 캡션을 붙여넣어요']

function Sheet({ result, onClose, onToast, onPro, onRemoveWatermark }) {
  const [sharing, setSharing] = useState(false)
  const [shareFailed, setShareFailed] = useState(false)
  const [copied, setCopied] = useState(null) // null | true | false(복사 거부됨)
  const [gate, setGate] = useState(false)
  const { url, blob, ext, filename, watermark } = result
  const file = useMemo(() => new File([blob], filename, { type: blob.type }), [blob, filename])
  const canShareFile = useMemo(
    () => typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }),
    [file],
  )
  const showHowTo = !canShareFile || shareFailed

  const copyCaption = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_CAPTION)
      setCopied(true)
      onToast('캡션을 복사했어요. 인스타에서 붙여넣기 하세요 📋', 4000)
    } catch {
      setCopied(false)
      onToast('캡션을 복사하지 못했어요. 아래 캡션을 길게 눌러 복사해 주세요', 4000)
    }
  }

  const shareToInsta = async () => {
    setSharing(true)
    // 공유 창은 탭한 직후에만 열린다(iOS 사파리가 특히 엄격). 복사를 기다리면 그 권한이 사라질 수 있어
    // 복사는 시작만 해 두고 곧바로 share 를 부른다. 순서가 반대면 share 가 권한을 써버려 복사가 막힌다.
    copyCaption()
    try {
      // 글(text)을 함께 넘기면 영상만 받는 앱이 공유 목록에서 빠질 수 있어 파일만 넘긴다. 캡션은 클립보드로 전달
      await navigator.share({ files: [file] })
    } catch (e) {
      if (e?.name !== 'AbortError') {
        setShareFailed(true)
        onToast('공유 창을 열지 못했어요. 영상을 저장한 뒤 인스타 앱에서 올려주세요', 4000)
      }
    } finally {
      setSharing(false)
    }
  }

  const saveButton = (
    <motion.a href={url} download={filename} whileTap={{ scale: 0.97 }} transition={SPRING} className={canShareFile ? ghostBtn : primaryBtn}>
      <DownloadIcon size={20} /> 기기에 저장하기 (.{ext})
    </motion.a>
  )

  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#0d0e12]/70 backdrop-blur-md sm:items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        className="glass glow-border flex max-h-[94dvh] w-full max-w-[460px] flex-col rounded-t-[36px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[36px] short:px-5 short:pt-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-white/25 short:mb-3" />
        <div className="mb-4 flex shrink-0 items-center justify-between short:mb-3">
          <div>
            <h2 className="text-lg font-extrabold">릴스 영상 완성! 🎉</h2>
            <p className="mt-0.5 text-xs font-medium text-white/50">720×1280 (9:16) 세로 영상이에요.</p>
          </div>
          <motion.button whileTap={TAP} transition={SPRING} onClick={onClose} className="glass rounded-full p-2 text-white/70" aria-label="닫기">
            <CloseIcon size={18} />
          </motion.button>
        </div>
        {/* 작은 화면에서는 제목을 고정하고 내용만 스크롤 */}
        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...SPRING_SOFT, delay: 0.08 }}
            className="glow-border mx-auto mb-4 aspect-[9/16] h-[34dvh] overflow-hidden rounded-3xl bg-black shadow-[0_0_50px_rgba(110,90,255,.3)] short:h-[27dvh]"
          >
            <video src={url} controls playsInline autoPlay loop className="h-full w-full object-contain" />
          </motion.div>
          <div className="grid gap-2.5">
            {canShareFile && (
              <div>
                <motion.button onClick={shareToInsta} disabled={sharing} whileTap={{ scale: 0.97 }} transition={SPRING} className={primaryBtn}>
                  <ShareIcon size={20} /> 인스타에 올리기
                </motion.button>
                <p className="mt-1.5 text-center text-[11px] font-medium text-white/50">공유 창에서 Instagram 을 골라주세요. 틱톡·카톡도 돼요.</p>
              </div>
            )}
            {ext === 'webm' && (
              <p role="note" className="rounded-2xl border border-[#FFD84D]/30 bg-[#FFD84D]/10 px-3.5 py-2.5 text-[12px] leading-relaxed font-semibold text-[#FFE38A]">
                ⚠️ 이 브라우저에서는 webm 파일로 만들어져요. 인스타그램이 받지 않을 수 있으니, 안 올라가면 mp4 로 변환해 주세요.
              </p>
            )}
            {saveButton}
            <div className="glass rounded-[20px] p-3.5">
              {showHowTo && (
                <>
                  <h3 className="text-[13px] font-extrabold">인스타에 올리는 방법</h3>
                  <ol className="mt-2 mb-3 grid gap-1.5 text-[12px] font-medium text-white/70">
                    {HOW_TO.map((s, i) => (
                      <li key={s} className="flex items-center gap-2">
                        <span className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-black">{i + 1}</span> {s}
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <div className="flex items-center gap-3">
                <p className="min-w-0 flex-1 text-[12px] leading-relaxed font-medium break-keep whitespace-pre-line text-white/80 select-text">{SHARE_CAPTION}</p>
                <motion.button onClick={copyCaption} whileTap={TAP} transition={SPRING} className="glass-strong shrink-0 rounded-full px-3.5 py-2.5 text-[12px] font-bold">
                  {copied ? '복사됨 ✓' : '캡션 복사'}
                </motion.button>
              </div>
              {/* 토스트는 공유 창에 가려질 수 있어, 돌아왔을 때도 보이도록 같은 안내를 남겨 둔다 */}
              <p aria-live="polite" className="text-[11px] font-semibold text-white/55 [&:not(:empty)]:mt-2">
                {copied === true && '캡션이 복사돼 있어요. 인스타 캡션 칸에 붙여넣으세요.'}
                {copied === false && '자동 복사가 막혀 있어요. 위 캡션을 길게 눌러 복사해 주세요.'}
              </p>
            </div>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <motion.button
              onClick={() => setGate(true)}
              disabled={!watermark}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              className="glass flex h-[58px] flex-col items-center justify-center rounded-[20px] text-[12px] leading-tight font-bold text-white disabled:opacity-60"
            >
              <span className="mb-0.5 rounded bg-gradient-to-r from-[#8E6BFF] to-[#3B8CFF] px-1.5 text-[9px] font-black tracking-wider">PRO</span>
              {watermark ? '워터마크 제거하기' : '워터마크 제거됨 ✓'}
            </motion.button>
            {/* 아직 없는 기능이라 누를 수 없게 두고, 광고 시청도 시키지 않는다 */}
            {PLANS.pro.upcoming.map((f) => (
              <div key={f} className="flex h-[58px] flex-col items-center justify-center rounded-[20px] border border-dashed border-white/15 px-2 text-center text-[11px] leading-tight font-semibold break-keep text-white/45">
                <span className="mb-0.5 rounded border border-white/20 px-1.5 text-[9px] font-bold">준비 중</span>
                {f}
              </div>
            ))}
          </div>
        </div>
      </motion.div>
      <div onClick={(e) => e.stopPropagation()}>
        <UnlockGate feature={gate ? WATERMARK_FEATURE : null} onClose={() => setGate(false)} onReward={onRemoveWatermark} onSubscribe={onPro} />
      </div>
    </motion.div>
  )
}

export default function ExportModal({ result, ...rest }) {
  return <AnimatePresence>{result && <Sheet key="sheet" result={result} {...rest} />}</AnimatePresence>
}
