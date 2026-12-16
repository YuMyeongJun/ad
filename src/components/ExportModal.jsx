import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CloseIcon, DownloadIcon, ShareIcon, SPRING, SPRING_SOFT, TAP } from './icons'
import UnlockGate from './UnlockGate'

const FEATURES = {
  watermark: { title: '워터마크 제거하기', desc: '영상 우측 하단의 로고 없이 깔끔하게 저장해요' },
  upload: { title: '유튜브·인스타·틱톡 한 번에 올리기', desc: '완성한 영상을 3개 플랫폼에 바로 보내요' },
}

function Sheet({ result, onClose, onToast, onPro, onRemoveWatermark }) {
  const [sharing, setSharing] = useState(false)
  const [gate, setGate] = useState(null) // 'watermark' | 'upload' | null
  const { url, blob, ext, filename, watermark } = result
  const file = new File([blob], filename, { type: blob.type })
  const canShareFile = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })

  const shareFile = async () => {
    setSharing(true)
    try {
      await navigator.share({ files: [file], title: '따라쟁이 릴스', text: '#따라쟁이릴스 #쇼츠 #릴스' })
    } catch (e) {
      if (e?.name !== 'AbortError') onToast('공유를 지원하지 않는 환경이에요. 다운로드 해주세요!')
    } finally {
      setSharing(false)
    }
  }

  // 광고 시청 보상(1회 이용권) 사용
  const onReward = () => {
    const feature = gate
    setGate(null)
    if (feature === 'watermark') return onRemoveWatermark()
    // 3사 자동 업로드는 각 플랫폼 계정 연동(서버·API 심사)이 필요해, 현재는 기기의 공유 시트로 연결한다.
    if (canShareFile) return shareFile()
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    onToast('영상을 저장했어요. 계정 연동 자동 업로드는 정식 오픈 때 제공돼요!', 4000)
  }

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
        className="glass glow-border w-full max-w-[460px] rounded-t-[36px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[36px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25" />
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold">릴스 영상 완성! 🎉</h2>
            <p className="mt-0.5 text-xs font-medium text-white/50">720×1280 (9:16) 세로 영상이에요.</p>
          </div>
          <motion.button whileTap={TAP} transition={SPRING} onClick={onClose} className="glass rounded-full p-2 text-white/70" aria-label="닫기">
            <CloseIcon size={18} />
          </motion.button>
        </div>
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...SPRING_SOFT, delay: 0.08 }}
          className="glow-border mx-auto mb-5 aspect-[9/16] max-h-[38dvh] overflow-hidden rounded-3xl bg-black shadow-[0_0_50px_rgba(110,90,255,.3)]"
        >
          <video src={url} controls playsInline autoPlay loop className="h-full w-full object-contain" />
        </motion.div>
        <div className="grid gap-2.5">
          <motion.a
            href={url}
            download={filename}
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            className="flex h-14 items-center justify-center gap-2 rounded-[20px] bg-gradient-to-r from-[#7C5CFF] to-[#3B8CFF] text-[15px] font-extrabold text-white shadow-[0_10px_30px_rgba(100,90,255,.45),inset_0_1px_0_rgba(255,255,255,.35)]"
          >
            <DownloadIcon size={20} /> 기기에 저장하기 (.{ext})
          </motion.a>
          {canShareFile && (
            <motion.button
              onClick={shareFile}
              disabled={sharing}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              className="glass flex h-14 items-center justify-center gap-2 rounded-[20px] text-[15px] font-extrabold text-white disabled:opacity-60"
            >
              <ShareIcon size={20} /> 인스타·틱톡·카톡으로 보내기
            </motion.button>
          )}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <motion.button
            onClick={() => setGate('watermark')}
            disabled={!watermark}
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            className="glass flex h-[58px] flex-col items-center justify-center rounded-[20px] text-[12px] leading-tight font-bold text-white disabled:opacity-60"
          >
            <span className="mb-0.5 rounded bg-gradient-to-r from-[#8E6BFF] to-[#3B8CFF] px-1.5 text-[9px] font-black tracking-wider">PRO</span>
            {watermark ? '워터마크 제거하기' : '워터마크 제거됨 ✓'}
          </motion.button>
          <motion.button
            onClick={() => setGate('upload')}
            whileTap={{ scale: 0.96 }}
            transition={SPRING}
            className="glass flex h-[58px] flex-col items-center justify-center rounded-[20px] text-[12px] leading-tight font-bold text-white"
          >
            <span className="mb-0.5 rounded bg-gradient-to-r from-[#8E6BFF] to-[#3B8CFF] px-1.5 text-[9px] font-black tracking-wider">PRO</span>
            유튜브·인스타·틱톡 한 번에 올리기
          </motion.button>
        </div>
        {ext === 'webm' && (
          <p className="mt-3 text-center text-[11px] leading-relaxed text-white/40">
            이 브라우저는 webm 으로 저장돼요. 일부 앱은 mp4 변환이 필요할 수 있어요.
          </p>
        )}
      </motion.div>
      <div onClick={(e) => e.stopPropagation()}>
        <UnlockGate feature={gate ? FEATURES[gate] : null} onClose={() => setGate(null)} onReward={onReward} onSubscribe={onPro} />
      </div>
    </motion.div>
  )
}

export default function ExportModal({ result, ...rest }) {
  return <AnimatePresence>{result && <Sheet key="sheet" result={result} {...rest} />}</AnimatePresence>
}
