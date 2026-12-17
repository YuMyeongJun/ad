import { motion } from 'motion/react'
import { SCENES } from '../engine/scenes'
import { SPRING, SPRING_SOFT, TAP } from './icons'

/** 3D 캐릭터의 연출 선택. 하단 자막과 무대 끝 사이(영상에서는 워터마크 자리)에 얹어 캐릭터를 가리지 않는다 */
export default function ScenePicker({ value, onChange }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={SPRING_SOFT}
      className="absolute inset-x-0 bottom-[1.2%] flex justify-center"
    >
      <div className="glass-dark flex gap-0.5 rounded-full p-0.5" role="radiogroup" aria-label="연출 선택">
        {SCENES.map((s) => (
          <motion.button
            key={s.id}
            role="radio"
            aria-checked={value === s.id}
            onClick={() => onChange(s.id)}
            whileTap={TAP}
            transition={SPRING}
            className="relative rounded-full px-3 py-0.5 text-[11px] font-bold"
          >
            {value === s.id && <motion.span layoutId="scene-active" transition={SPRING_SOFT} className="glass-strong absolute inset-0 rounded-full" />}
            <span className={`relative ${value === s.id ? 'text-white' : 'text-white/55'}`}>
              {s.emoji} {s.name}
            </span>
          </motion.button>
        ))}
      </div>
    </motion.div>
  )
}
