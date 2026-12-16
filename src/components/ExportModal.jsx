import { useState } from 'react'

export default function ExportModal({ result, onClose, onToast }) {
  const [sharing, setSharing] = useState(false)
  if (!result) return null
  const { url, blob, ext, filename } = result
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

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="pop-in w-full max-w-[430px] rounded-t-3xl bg-zinc-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] ring-1 ring-white/10 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-black">🎉 릴스 영상 완성!</h2>
          <button onClick={onClose} className="rounded-full px-2 py-1 text-white/60 hover:bg-white/10" aria-label="닫기">✕</button>
        </div>
        <div className="mx-auto mb-3 aspect-[9/16] max-h-[52dvh] overflow-hidden rounded-2xl bg-black">
          <video src={url} controls playsInline autoPlay loop className="h-full w-full object-contain" />
        </div>
        <div className="grid gap-2">
          <a
            href={url}
            download={filename}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white font-black text-zinc-900 active:scale-[.98]"
          >
            ⬇️ 기기에 저장하기 (.{ext})
          </a>
          {canShareFile && (
            <button
              onClick={shareFile}
              disabled={sharing}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] font-black text-white active:scale-[.98] disabled:opacity-60"
            >
              📲 인스타·틱톡·카톡으로 보내기
            </button>
          )}
        </div>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-white/45">
          720×1280 (9:16) 세로 영상이에요.
          {ext === 'webm' && <><br />이 브라우저는 webm 으로 저장돼요. 일부 앱은 mp4 변환이 필요할 수 있어요.</>}
        </p>
      </div>
    </div>
  )
}
