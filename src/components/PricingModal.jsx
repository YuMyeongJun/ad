import { motion } from 'motion/react'
import Modal, { primaryBtn } from './Modal'
import { PLANS } from '../config'
import { SPRING, SPRING_SOFT } from './icons'

const Check = ({ on }) => (
  <span className={`mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${on ? 'bg-[#8E6BFF] text-white' : 'bg-white/10 text-white/50'}`}>✓</span>
)

export default function PricingModal({ open, onClose, onSubscribe }) {
  return (
    <Modal open={open} onClose={onClose} title="요금제 안내" subtitle="무료로 충분히 즐기고, 필요할 때 PRO 로" z={70}>
      <div className="grid gap-3">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING_SOFT, delay: 0.05 }} className="glass rounded-3xl p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-bold text-white/70">{PLANS.free.name}</span>
            <span className="text-xl font-extrabold">{PLANS.free.price}</span>
          </div>
          <ul className="mt-3 grid gap-2 text-[13px] font-medium text-white/65">
            {PLANS.free.features.map((f) => (
              <li key={f} className="flex gap-2"><Check /> {f}</li>
            ))}
          </ul>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...SPRING_SOFT, delay: 0.12 }} className="glass-strong glow-border rounded-3xl p-5">
          <div className="flex items-baseline justify-between">
            <span className="flex items-center gap-2 text-sm font-extrabold">
              <span className="rounded-md bg-gradient-to-r from-[#8E6BFF] to-[#3B8CFF] px-1.5 py-0.5 text-[10px] font-black tracking-wider">PRO</span>
              추천
            </span>
            <span className="text-aurora text-2xl font-black">{PLANS.pro.price}</span>
          </div>
          <ul className="mt-3 grid gap-2 text-[13px] font-semibold text-white/90">
            {PLANS.pro.features.map((f) => (
              <li key={f} className="flex gap-2"><Check on /> {f}</li>
            ))}
            {/* 아직 없는 기능은 체크 표시 없이 "준비 중"으로 구분한다 */}
            {PLANS.pro.upcoming.map((f) => (
              <li key={f} className="flex items-center gap-2 text-white/45">
                <span className="shrink-0 rounded-md border border-white/20 px-1.5 py-px text-[10px] font-bold">준비 중</span> {f}
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.button whileTap={{ scale: 0.97 }} transition={SPRING} onClick={onSubscribe} className={primaryBtn}>
          PRO 구독하기 · {PLANS.pro.price}
        </motion.button>
        <p className="text-center text-[11px] leading-relaxed text-white/40">
          부가세 포함 · 언제든 해지 가능. 결제는 정식 오픈 준비 중이고, 자동 업로드는 아직 제공되지 않아요.
        </p>
      </div>
    </Modal>
  )
}
