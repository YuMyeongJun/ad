import { motion } from 'motion/react'
import { CHARACTERS, thumbnailUrl } from '../engine/characters'
import { SPRING, SPRING_SOFT, TAP } from './icons'

const thumbs = Object.fromEntries(CHARACTERS.map((c) => [c.id, thumbnailUrl(c)]))

export default function CharacterPicker({ value, onChange, disabled }) {
  return (
    <div className="glass flex gap-1 rounded-[26px] p-1.5 short:p-1" role="radiogroup" aria-label="캐릭터 선택">
      {CHARACTERS.map((c) => {
        const active = c.id === value
        return (
          <motion.button
            key={c.id}
            role="radio"
            aria-checked={active}
            aria-label={`${c.tag} ${c.name}`}
            disabled={disabled}
            onClick={() => onChange(c.id)}
            whileTap={TAP}
            transition={SPRING}
            className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[20px] px-1 py-1.5 short:gap-0.5 short:py-1 disabled:opacity-50"
          >
            {active && (
              <motion.span layoutId="char-active" transition={SPRING_SOFT} className="glass-strong glow-border absolute inset-0 rounded-[20px]" />
            )}
            <motion.img
              src={thumbs[c.id]}
              alt=""
              draggable="false"
              className="relative h-7 w-7 shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,.4)]"
              animate={{ scale: active ? 1.12 : 0.92, rotate: active ? [0, -10, 8, 0] : 0, opacity: active ? 1 : 0.7 }}
              transition={{ ...SPRING_SOFT, rotate: { duration: 0.45 } }}
            />
            <span className={`relative max-w-full truncate text-[12px] leading-tight font-extrabold ${active ? 'text-white' : 'text-white/60'}`}>{c.name}</span>
          </motion.button>
        )
      })}
    </div>
  )
}
