const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
const I = ({ children, size = 22, ...p }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" {...base} {...p}>{children}</svg>
)
export const MicIcon = (p) => (
  <I {...p}><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></I>
)
export const FilmIcon = (p) => (
  <I {...p}><rect x="3.5" y="5" width="17" height="14" rx="4" /><path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor" /></I>
)
export const LinkIcon = (p) => (
  <I {...p}><path d="M10 14a4.5 4.5 0 0 0 6.4 0l2.8-2.8a4.5 4.5 0 0 0-6.4-6.4L11.5 6.1" /><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-2.8 2.8a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" /></I>
)
export const PlayIcon = (p) => <I {...p}><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></I>
export const StopIcon = (p) => <I {...p}><rect x="6.5" y="6.5" width="11" height="11" rx="3" fill="currentColor" stroke="none" /></I>
export const DownloadIcon = (p) => <I {...p}><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 19.5h14" /></I>
export const ShareIcon = (p) => <I {...p}><path d="M12 15V4m0 0L8 8m4-4l4 4M5 13v4.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V13" /></I>
export const CloseIcon = (p) => <I {...p}><path d="M6 6l12 12M18 6L6 18" /></I>

/** Framer Motion 스프링 프리셋 */
export const SPRING = { type: 'spring', stiffness: 520, damping: 22, mass: 0.8 }
export const SPRING_SOFT = { type: 'spring', stiffness: 260, damping: 20 }
export const TAP = { scale: 0.92 }
