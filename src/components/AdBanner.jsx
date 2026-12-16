/**
 * 광고 배너 영역 플레이스홀더 (320×50 모바일 배너 규격)
 * 구글 애드센스 사용 시 아래 placeholder 를 <ins class="adsbygoogle" ...> 태그로 교체하고
 * index.html 에 애드센스 스크립트를 추가하세요.
 */
export default function AdBanner() {
  return (
    <aside
      aria-label="광고"
      data-ad-slot="bottom-banner"
      className="mx-auto flex h-[50px] w-full max-w-[320px] items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] text-[11px] font-semibold tracking-wide text-white/30 backdrop-blur-md"
    >
      <span className="rounded-md border border-white/20 px-1.5 py-px text-[9px] font-bold">AD</span>
      광고 배너 영역 · 320×50
    </aside>
  )
}
