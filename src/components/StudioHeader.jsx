import { motion } from 'motion/react'
import ProButton from './ProButton'
import { PlayIcon, SPRING, SPRING_SOFT, TAP } from './icons'
import { SERVICE_NAME } from '../config'

export const MODES = [
  { id: 'voice', label: '🎈 목소리 변조' },
  { id: 'challenge', label: '🎭 듀엣 챌린지' },
]

/** 스튜디오 공용 헤더: 로고(홈) · PRO 버튼 · 모드 전환 탭 */
export default function StudioHeader({ mode, onMode, onHome, onPro, disabled }) {
  return (
    <div>
      <div className="mb-2.5 flex items-center short:mb-1.5 justify-between px-1">
        <button onClick={onHome} aria-label="홈으로" className="flex items-center gap-2 text-[19px] font-extrabold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#8E6BFF] to-[#3B8CFF] shadow-[0_4px_16px_rgba(120,100,255,.6),inset_0_1px_0_rgba(255,255,255,.4)]">
            <PlayIcon size={15} />
          </span>
          <span className="text-aurora">{SERVICE_NAME}</span>
        </button>
        <ProButton onClick={onPro} />
      </div>
      <div className="glass-dark flex rounded-full p-1" role="tablist" aria-label="모드 전환">
        {MODES.map((m) => (
          <motion.button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            disabled={disabled}
            onClick={() => onMode(m.id)}
            whileTap={TAP}
            transition={SPRING}
            className="relative flex-1 rounded-full py-2 text-[13px] short:py-1.5 font-extrabold disabled:opacity-60"
          >
            {mode === m.id && <motion.span layoutId="mode-active" transition={SPRING_SOFT} className="glass-strong absolute inset-0 rounded-full" />}
            <span className={`relative ${mode === m.id ? 'text-white' : 'text-white/50'}`}>{m.label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}
