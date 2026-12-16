import { useCallback, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { readShared } from './engine/share'
import Landing from './Landing'
import Studio from './Studio'
import PricingModal from './components/PricingModal'
import PrivacyModal from './components/PrivacyModal'
import Toast from './components/Toast'

// 친구가 보낸 공유 링크(#c=...)로 들어오면 랜딩을 건너뛰고 바로 스튜디오로
const shared = readShared()

const page = {
  initial: { opacity: 0, y: 40, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -24, scale: 0.98 },
  transition: { type: 'spring', stiffness: 260, damping: 26 },
}

export default function App() {
  const [view, setView] = useState(shared ? 'studio' : 'landing')
  const [initial, setInitial] = useState(shared ? { ...shared, fromShare: true } : null)
  const [pricing, setPricing] = useState(false)
  const [privacy, setPrivacy] = useState(false)
  const [toast, setToast] = useState('')
  const timer = useRef(null)

  const showToast = useCallback((msg, ms = 3000) => {
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(''), ms)
  }, [])

  const start = (preset) => {
    setInitial(preset || null)
    setView('studio')
  }
  const goHome = () => {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    setView('landing')
  }
  // 결제 연동 지점: PG(토스페이먼츠·포트원 등) 결제창 호출로 교체하세요. 현재는 서버가 없어 결제를 받지 않습니다.
  const subscribe = () => showToast('PRO 결제는 정식 오픈 준비 중이에요. 조금만 기다려 주세요 🙏')

  return (
    <>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <AnimatePresence mode="wait" initial={false}>
        {view === 'landing' ? (
          <motion.div key="landing" {...page}>
            <Landing onStart={start} onPro={() => setPricing(true)} onPrivacy={() => setPrivacy(true)} />
          </motion.div>
        ) : (
          <motion.div key="studio" {...page}>
            <Studio initial={initial} onHome={goHome} onPro={() => setPricing(true)} />
          </motion.div>
        )}
      </AnimatePresence>
      <PricingModal open={pricing} onClose={() => setPricing(false)} onSubscribe={subscribe} />
      <PrivacyModal open={privacy} onClose={() => setPrivacy(false)} />
      <Toast message={toast} z={80} />
    </>
  )
}
