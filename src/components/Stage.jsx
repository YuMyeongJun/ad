import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRenderer, captionLayout, CAPTION, STAGE_W, STAGE_H, FONT_STACK } from '../engine/renderer'

/**
 * 9:16 무대. 캔버스가 캐릭터/배경을 그리고, 자막은 직접 수정 가능한 입력창으로 위에 겹친다.
 * (영상 저장 중에는 캔버스가 자막까지 그리므로 입력창을 숨긴다)
 */
export default function Stage({ sprites, live, captions, onCaption, hideCaptions, children }) {
  const canvasRef = useRef(null)
  const boxRef = useRef(null)
  const [k, setK] = useState(0) // 화면 px / 캔버스 px

  useEffect(() => {
    if (!sprites || !canvasRef.current) return
    return createRenderer(canvasRef.current, sprites, live)
  }, [sprites, live])

  useLayoutEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setK(el.clientWidth / STAGE_W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const top = captionLayout(captions.top, 'top')
  const bottom = captionLayout(captions.bottom, 'bottom')

  return (
    <div
      ref={boxRef}
      className="relative aspect-[9/16] w-[min(100cqw,calc(100cqh*9/16))] overflow-hidden rounded-[22px] bg-zinc-900 shadow-[0_10px_40px_rgba(0,0,0,.5)] ring-1 ring-white/10"
    >
      <canvas ref={canvasRef} width={STAGE_W} height={STAGE_H} className="absolute inset-0 h-full w-full" />

      {k > 0 && (
        <div className={`absolute inset-0 transition-opacity ${hideCaptions ? 'pointer-events-none opacity-0' : ''}`}>
          {/* 상단 자막 바 */}
          <label
            className="absolute left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[calc(var(--k)*18px)] bg-[rgba(15,15,22,.88)]"
            style={{
              '--k': k,
              top: top.cy * k,
              width: (Math.max(top.textW, 120) + CAPTION.top.padX * 2) * k,
              height: top.fs * 1.75 * k,
            }}
          >
            <span className="sr-only">상단 자막</span>
            <input
              value={captions.top}
              maxLength={40}
              onChange={(e) => onCaption('top', e.target.value)}
              placeholder="상단 자막 입력"
              className="w-full bg-transparent text-center font-black text-white outline-none placeholder:text-white/40"
              style={{ fontSize: top.fs * k, fontFamily: FONT_STACK }}
              enterKeyHint="done"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>

          {/* 하단 자막 */}
          <label
            className="absolute left-1/2 w-[92%] -translate-x-1/2 -translate-y-1/2"
            style={{ top: bottom.cy * k }}
          >
            <span className="sr-only">하단 자막</span>
            <input
              value={captions.bottom}
              maxLength={40}
              onChange={(e) => onCaption('bottom', e.target.value)}
              placeholder="하단 자막 입력"
              className="caption-outline w-full bg-transparent text-center font-black text-[#FFE14D] outline-none placeholder:text-[#FFE14D]/50"
              style={{ fontSize: bottom.fs * k, fontFamily: FONT_STACK }}
              enterKeyHint="done"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
        </div>
      )}

      {children}
    </div>
  )
}
