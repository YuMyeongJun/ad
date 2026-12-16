import { CHARACTERS, thumbnailUrl } from '../engine/characters'

const thumbs = Object.fromEntries(CHARACTERS.map((c) => [c.id, thumbnailUrl(c)]))

export default function CharacterPicker({ value, onChange, disabled }) {
  return (
    <div className="flex gap-2" role="radiogroup" aria-label="캐릭터 선택">
      {CHARACTERS.map((c) => {
        const active = c.id === value
        return (
          <button
            key={c.id}
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(c.id)}
            className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-2xl border px-2 py-1.5 text-left transition active:scale-95 disabled:opacity-50 ${
              active
                ? 'border-white bg-white text-zinc-900 shadow-[0_0_0_3px_rgba(255,255,255,.18)]'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
            }`}
          >
            <img src={thumbs[c.id]} alt="" className="h-8 w-8 shrink-0" draggable="false" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[10px] font-bold opacity-60">{c.emoji} {c.tag}</span>
              <span className="block truncate text-[12px] font-extrabold">{c.name}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
