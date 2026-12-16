import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import Modal, { ghostBtn, primaryBtn } from './Modal'
import { PLANS, REWARD_AD_SECONDS } from '../config'
import { SPRING } from './icons'

/**
 * PRO 기능 잠금 해제 팝업: [짧은 광고 보고 1회 무료 이용] 또는 [PRO 구독하기]
 * @param {{title:string, desc:string}|null} feature  열려 있을 때의 기능 정보
 * @param {() => void} onReward   광고 시청 완료 → 1회 이용권 지급
 */
export default function UnlockGate({ feature, onClose, onReward, onSubscribe }) {
  const [watching, setWatching] = useState(false)
  const [left, setLeft] = useState(REWARD_AD_SECONDS)

  useEffect(() => {
    if (!feature) setWatching(false)
  }, [feature])

  useEffect(() => {
    if (!watching) return
    setLeft(REWARD_AD_SECONDS)
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [watching])

  return (
    <Modal
      open={!!feature}
      onClose={onClose}
      title={watching ? '광고 시청 중' : feature?.title}
      subtitle={watching ? '시청을 마치면 1회 무료 이용권이 지급돼요' : feature?.desc}
      z={60}
      dismissable={!watching}
    >
      {watching ? (
        <div className="grid gap-3">
          {/* 리워드 광고 자리표시자 — 실제 광고 SDK(예: Google Ad Manager 리워드) 플레이어를 이 영역에 연동 */}
          <div data-ad-slot="rewarded" className="relative flex aspect-video items-center justify-center overflow-hidden rounded-3xl border border-dashed border-white/20 bg-white/[0.04] text-center text-xs font-semibold text-white/40">
            <div>
              <span className="mb-2 inline-block rounded-md border border-white/20 px-1.5 py-px text-[9px] font-bold">AD</span>
              <div>리워드 광고 영역</div>
            </div>
            <motion.div
              className="absolute inset-x-0 bottom-0 h-1 origin-left bg-gradient-to-r from-[#7C5CFF] to-[#3B8CFF]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: REWARD_AD_SECONDS, ease: 'linear' }}
            />
          </div>
          <motion.button whileTap={{ scale: 0.97 }} transition={SPRING} disabled={left > 0} onClick={onReward} className={primaryBtn}>
            {left > 0 ? `${left}초 후 보상 받기` : '보상 받고 계속하기'}
          </motion.button>
        </div>
      ) : (
        <div className="grid gap-2.5">
          <motion.button whileTap={{ scale: 0.97 }} transition={SPRING} onClick={() => setWatching(true)} className={ghostBtn}>
            📺 짧은 광고 보고 1회 무료 이용
          </motion.button>
          <motion.button whileTap={{ scale: 0.97 }} transition={SPRING} onClick={onSubscribe} className={primaryBtn}>
            PRO 구독하기 · {PLANS.pro.price}
          </motion.button>
          <p className="mt-1 text-center text-[11px] text-white/40">PRO 는 광고 없이 무제한으로 이용할 수 있어요.</p>
        </div>
      )}
    </Modal>
  )
}
