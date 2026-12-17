import { AnimatePresence, motion } from 'motion/react'
import { SPRING_SOFT } from './icons'

export default function Toast({ message, z = 50 }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] flex justify-center px-5" style={{ zIndex: z }}>
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ y: -30, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0, scale: 0.95 }}
            transition={SPRING_SOFT}
            className="glass-dark glow-border rounded-3xl px-5 py-3 text-center text-[13px] leading-snug font-bold break-keep text-white shadow-[0_12px_40px_rgba(0,0,0,.5)]"
          >
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
