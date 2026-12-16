export default function Toast({ message }) {
  if (!message) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <div key={message} className="pop-in rounded-full bg-zinc-900/95 px-4 py-2.5 text-sm font-bold text-white shadow-xl ring-1 ring-white/10">
        {message}
      </div>
    </div>
  )
}
