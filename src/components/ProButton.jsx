import { motion } from 'motion/react'
import { SPRING, TAP } from './icons'

export default function ProButton({ onClick }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={TAP}
      transition={SPRING}
      className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#8E6BFF] to-[#3B8CFF] px-3.5 py-1.5 text-[12px] font-extrabold text-white shadow-[0_6px_20px_rgba(120,100,255,.5),inset_0_1px_0_rgba(255,255,255,.4)]"
    >
      <span aria-hidden="true">✦</span> PRO 업그레이드
    </motion.button>
  )
}
