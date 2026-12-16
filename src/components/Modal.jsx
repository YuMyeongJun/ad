import { AnimatePresence, motion } from 'motion/react'
import { CloseIcon, SPRING, TAP } from './icons'

/** 공용 바텀시트/모달 (글래스 + 스프링) */
export default function Modal({ open, onClose, title, subtitle, children, z = 50, dismissable = true }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 flex items-end justify-center bg-[#0d0e12]/70 backdrop-blur-md sm:items-center"
          style={{ zIndex: z }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismissable ? onClose : undefined}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="glass glow-border flex max-h-[92dvh] w-full max-w-[460px] flex-col rounded-t-[36px] bg-[#14151c]/80 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[36px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-white/25" />
            {(title || dismissable) && (
              <div className="mb-4 flex shrink-0 items-start justify-between gap-3">
                <div>
                  {title && <h2 className="text-lg font-extrabold">{title}</h2>}
                  {subtitle && <p className="mt-0.5 text-xs font-medium text-white/50">{subtitle}</p>}
                </div>
                {dismissable && (
                  <motion.button whileTap={TAP} transition={SPRING} onClick={onClose} className="glass rounded-full p-2 text-white/70" aria-label="닫기">
                    <CloseIcon size={18} />
                  </motion.button>
                )}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export const primaryBtn =
  'flex h-14 w-full items-center justify-center gap-2 rounded-[20px] bg-gradient-to-r from-[#7C5CFF] to-[#3B8CFF] text-[15px] font-extrabold text-white shadow-[0_10px_30px_rgba(100,90,255,.45),inset_0_1px_0_rgba(255,255,255,.35)] disabled:opacity-50'
export const ghostBtn = 'glass flex h-14 w-full items-center justify-center gap-2 rounded-[20px] text-[15px] font-extrabold text-white disabled:opacity-50'
