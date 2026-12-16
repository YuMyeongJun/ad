import { MAX_RECORD_SEC } from '../engine/audio'

const R = 44
const C = 2 * Math.PI * R

export default function RecordButton({ recording, elapsed, disabled, onClick, label }) {
  const prog = Math.min(1, elapsed / MAX_RECORD_SEC)
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={recording ? '녹음 멈추기' : '녹음하기'}
      className="group relative flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="6" />
        {recording && (
          <circle
            cx="50" cy="50" r={R} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - prog)}
            style={{ transition: 'stroke-dashoffset .1s linear' }}
          />
        )}
      </svg>
      <span
        className={`flex items-center justify-center bg-[#FF2D55] shadow-[0_6px_24px_rgba(255,45,85,.55)] transition-all duration-200 ${
          recording ? 'rec-pulse h-9 w-9 rounded-xl' : 'h-[66px] w-[66px] rounded-full'
        }`}
      >
        {!recording && <span className="whitespace-pre-line text-center text-[11px] font-black leading-tight text-white">{label}</span>}
      </span>
    </button>
  )
}
