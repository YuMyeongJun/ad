import { motion } from 'motion/react'
import { CHARACTERS, fullBodyUrl } from './engine/characters'
import { VOICE_MODES } from './engine/voice'
import { SERVICE_NAME, SOCIAL_LINKS } from './config'
import ProButton from './components/ProButton'
import { PlayIcon, MicIcon, SPRING, SPRING_SOFT } from './components/icons'

const art = Object.fromEntries(CHARACTERS.map((c) => [c.id, [fullBodyUrl(c, 0), fullBodyUrl(c, 3)]]))

const EXAMPLES = [
  { charId: 'cat', voice: 'helium', len: '0:07' },
  { charId: 'dino', voice: 'chipmunk', len: '0:05' },
  { charId: 'alien', voice: 'alien', len: '0:09' },
]

const VALUES = [
  { icon: '🎈', title: '목소리 자동 변조', desc: '말만 하면 헬륨·다람쥐·외계인 목소리로 바뀌어요.' },
  { icon: '🕺', title: '춤추는 캐릭터', desc: '8비트 BGM 박자에 맞춰 입을 벌리고 춤을 춰요.' },
  { icon: '🎬', title: '9:16 영상 저장', desc: '쇼츠·릴스·틱톡에 바로 올릴 수 있는 세로 영상.' },
  { icon: '🔒', title: '내 목소리는 내 기기에만', desc: '녹음은 서버로 보내지 않고 브라우저 안에서만 처리해요.' },
]

const STEPS = [
  { title: '캐릭터 고르기', desc: '아기공룡, 직장냥이, 외계인 중 마음에 드는 친구를 골라요.' },
  { title: '10초 동안 말하기', desc: '버튼을 누르고 아무 말이나! 캐릭터가 실시간으로 반응해요.' },
  { title: '저장하고 공유하기', desc: '자막을 고치고 영상으로 저장하거나 친구에게 링크를 보내요.' },
]

const reveal = {
  initial: { opacity: 0, y: 28, scale: 0.97 },
  whileInView: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, margin: '-40px' },
  transition: SPRING_SOFT,
}

const SocialIcon = ({ id }) => {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...p}>
      {id === 'instagram' && (<><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17" cy="7" r=".8" fill="currentColor" /></>)}
      {id === 'youtube' && (<><rect x="2.5" y="5.5" width="19" height="13" rx="4.5" /><path d="M10.2 9.3v5.4l4.6-2.7z" fill="currentColor" /></>)}
      {id === 'tiktok' && <path d="M13.5 4v10.2a3.3 3.3 0 1 1-3.3-3.3M13.5 4c.3 2.4 1.9 4 4.5 4.3" />}
    </svg>
  )
}

function StartButton({ onClick, className = '' }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.94 }}
      whileHover={{ scale: 1.02 }}
      transition={SPRING}
      className={`flex h-[60px] w-full items-center justify-center gap-2 rounded-[22px] bg-gradient-to-r from-[#7C5CFF] via-[#5E7BFF] to-[#3B8CFF] text-[17px] font-extrabold text-white shadow-[0_14px_40px_rgba(100,90,255,.55),inset_0_1px_0_rgba(255,255,255,.4)] ${className}`}
    >
      <MicIcon size={20} /> 지금 바로 시작하기
    </motion.button>
  )
}

function ExampleCard({ ex, onStart }) {
  const c = CHARACTERS.find((x) => x.id === ex.charId)
  const v = VOICE_MODES.find((x) => x.id === ex.voice)
  return (
    <motion.button
      onClick={() => onStart({ charId: c.id, voiceMode: ex.voice })}
      whileTap={{ scale: 0.95 }}
      whileHover={{ y: -6 }}
      transition={SPRING}
      aria-label={`${c.full} 예시로 시작하기`}
      className="glow-border relative aspect-[9/16] w-[62%] max-w-[240px] shrink-0 snap-center overflow-hidden rounded-[28px] text-left shadow-[0_20px_50px_rgba(0,0,0,.5)]"
      style={{ background: `linear-gradient(180deg, ${c.bg.top}, ${c.bg.bottom})` }}
    >
      <span className="absolute inset-0" style={{ background: `radial-gradient(70% 45% at 50% 58%, rgba(${c.bg.glow},.6), transparent 70%)` }} />
      <span className="absolute inset-x-3 top-2.5 h-[3px] overflow-hidden rounded-full bg-white/25"><span className="block h-full w-2/5 rounded-full bg-white" /></span>
      <span className="glass-dark glow-border absolute top-[11%] left-1/2 max-w-[88%] -translate-x-1/2 truncate rounded-full px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap">
        {c.captions.top}
      </span>
      <motion.img
        src={art[c.id][1]}
        alt={c.full}
        draggable="false"
        className="absolute bottom-[19%] left-1/2 w-[78%] -translate-x-1/2 drop-shadow-[0_12px_20px_rgba(0,0,0,.45)]"
        animate={{ y: [0, -8, 0], rotate: [-2, 2, -2] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
      />
      <span className="caption-outline absolute inset-x-2 bottom-[9.5%] text-center text-[13px] leading-tight font-black">{c.captions.bottom}</span>
      <span className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[10px] font-bold text-white/70">
        <span className="glass-dark rounded-full px-2 py-0.5">{v.emoji} {v.name} 목소리</span>
        <span className="flex items-center gap-0.5"><PlayIcon size={10} /> {ex.len}</span>
      </span>
    </motion.button>
  )
}

export default function Landing({ onStart, onPro, onPrivacy }) {
  return (
    <div className="h-[100dvh] overflow-x-hidden overflow-y-auto">
      <div className="mx-auto w-full max-w-[460px] px-5 pt-[max(.9rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* 헤더 */}
        <header className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2 text-[19px] font-extrabold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#8E6BFF] to-[#3B8CFF] shadow-[0_4px_16px_rgba(120,100,255,.6),inset_0_1px_0_rgba(255,255,255,.4)]">
              <PlayIcon size={15} />
            </span>
            <span className="text-aurora">{SERVICE_NAME}</span>
          </div>
          <ProButton onClick={onPro} />
        </header>

        {/* 히어로 */}
        <section className="pt-10 text-center">
          <motion.span {...reveal} className="glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-bold text-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7CF5C4] shadow-[0_0_8px_#7CF5C4]" /> 설치·가입 없이 10초 완성
          </motion.span>
          <motion.h1 {...reveal} transition={{ ...SPRING_SOFT, delay: 0.05 }} className="mt-5 text-[38px] leading-[1.18] font-black tracking-tight">
            말만 하면<br />
            <span className="text-aurora">캐릭터가 릴스로</span><br />
            따라해요
          </motion.h1>
          <motion.p {...reveal} transition={{ ...SPRING_SOFT, delay: 0.1 }} className="mx-auto mt-4 max-w-[320px] text-[15px] leading-relaxed font-medium text-white/60">
            10초만 녹음하면 헬륨 목소리와 8비트 BGM으로 춤추는 숏폼이 완성돼요.
          </motion.p>

          {/* 캐릭터 3종 */}
          <div className="relative mx-auto mt-8 h-[230px] max-w-[380px]">
            <div className="absolute inset-x-6 bottom-2 h-20 rounded-[100%] bg-[radial-gradient(closest-side,rgba(130,110,255,.55),transparent)] blur-md" />
            {[
              { id: 'dino', cls: 'left-0 bottom-2 w-[40%]', rot: -8, delay: 0 },
              { id: 'alien', cls: 'right-0 bottom-2 w-[40%]', rot: 8, delay: 0.3 },
              { id: 'cat', cls: 'left-1/2 bottom-0 w-[50%] -ml-[25%]', rot: 0, delay: 0.15 },
            ].map((h) => (
              <motion.div
                key={h.id}
                className={`absolute ${h.cls}`}
                initial={{ opacity: 0, y: 60, scale: 0.6, rotate: h.rot }}
                animate={{ opacity: 1, y: 0, scale: 1, rotate: h.rot }}
                transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.25 + h.delay }}
              >
                <motion.img
                  src={art[h.id][h.id === 'cat' ? 1 : 0]}
                  alt=""
                  draggable="false"
                  className="w-full drop-shadow-[0_16px_24px_rgba(0,0,0,.5)]"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 2.4 + h.delay, repeat: Infinity, ease: 'easeInOut', delay: h.delay }}
                />
              </motion.div>
            ))}
          </div>

          <motion.div {...reveal} className="mt-6">
            <StartButton onClick={() => onStart()} />
            <p className="mt-3 text-[12px] font-medium text-white/40">무료 · 마이크만 있으면 돼요</p>
          </motion.div>
        </section>

        {/* 핵심 가치 */}
        <section className="pt-16">
          <motion.h2 {...reveal} className="px-1 text-[22px] leading-snug font-extrabold tracking-tight">
            웃긴 숏폼, <span className="text-aurora">이제 말로 만드세요</span>
          </motion.h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {VALUES.map((v, i) => (
              <motion.div key={v.title} {...reveal} transition={{ ...SPRING_SOFT, delay: i * 0.06 }} className="glass rounded-[26px] p-4">
                <div className="glass flex h-11 w-11 items-center justify-center rounded-2xl text-xl">{v.icon}</div>
                <h3 className="mt-3 text-[14px] font-extrabold">{v.title}</h3>
                <p className="mt-1 text-[12px] leading-relaxed font-medium text-white/55">{v.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* 생성 예시 */}
        <section className="pt-16">
          <motion.div {...reveal} className="px-1">
            <h2 className="text-[22px] font-extrabold tracking-tight">이런 영상이 만들어져요</h2>
            <p className="mt-1 text-[13px] font-medium text-white/50">생성 예시 · 카드를 누르면 그 캐릭터로 바로 시작해요</p>
          </motion.div>
          <motion.div {...reveal} className="-mx-5 mt-5 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-5 pt-2 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {EXAMPLES.map((ex) => (
              <ExampleCard key={ex.charId} ex={ex} onStart={onStart} />
            ))}
          </motion.div>
        </section>

        {/* 3단계 사용법 */}
        <section className="pt-14">
          <motion.h2 {...reveal} className="px-1 text-[22px] font-extrabold tracking-tight">딱 3단계면 끝</motion.h2>
          <ol className="mt-5 grid gap-3">
            {STEPS.map((s, i) => (
              <motion.li key={s.title} {...reveal} transition={{ ...SPRING_SOFT, delay: i * 0.07 }} className="glass flex items-center gap-4 rounded-[26px] p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8E6BFF] to-[#3B8CFF] text-lg font-black shadow-[0_6px_20px_rgba(120,100,255,.5),inset_0_1px_0_rgba(255,255,255,.4)]">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-[15px] font-extrabold">{s.title}</h3>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed font-medium text-white/55">{s.desc}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </section>

        {/* 마지막 CTA */}
        <motion.section {...reveal} className="glass-strong glow-border mt-14 rounded-[32px] p-6 text-center">
          <h2 className="text-[22px] leading-snug font-extrabold tracking-tight">첫 릴스, 10초면 돼요</h2>
          <p className="mt-2 text-[13px] font-medium text-white/60">지금 한마디만 해보세요. 나머지는 캐릭터가 알아서 해요.</p>
          <StartButton onClick={() => onStart()} className="mt-5" />
        </motion.section>

        {/* 푸터 */}
        <footer className="mt-12 text-center">
          <div className="flex justify-center gap-3">
            {SOCIAL_LINKS.map((s) => (
              <motion.a
                key={s.id}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`공식 ${s.name}`}
                whileTap={{ scale: 0.88 }}
                whileHover={{ y: -3 }}
                transition={SPRING}
                className="glass flex h-11 w-11 items-center justify-center rounded-full text-white/75"
              >
                <SocialIcon id={s.id} />
              </motion.a>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-center gap-3 text-[12px] font-semibold text-white/45">
            <button onClick={onPrivacy} className="underline underline-offset-4">개인정보처리방침</button>
            <span aria-hidden="true">·</span>
            <button onClick={onPro} className="underline underline-offset-4">요금제</button>
          </div>
          <p className="mt-3 text-[11px] text-white/30">© 2026 {SERVICE_NAME}</p>
        </footer>
      </div>
    </div>
  )
}
