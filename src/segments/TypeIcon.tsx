import type { SegmentType } from '../../shared/types'
import { TYPE_LABELS } from './segmentWrites'

// Each segment type has one colour and one glyph, used everywhere the type shows:
// game green with a die, hype pink with a megaphone, recognition purple with a star,
// info teal with an "i". The word always shows too, so colour never carries the meaning alone.

const PATHS: Record<SegmentType, React.ReactNode> = {
  game: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="8.5" cy="8.5" r="1.6" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </>
  ),
  hype: (
    <path
      d="M4 10v4a1 1 0 0 0 1 1h2l3 4h2l-1.6-4H11l7 4V5l-7 4H5a1 1 0 0 0-1 1Z M20.5 10.5v3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  ),
  recognition: (
    <path
      d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 11v5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="7.6" r="1.4" fill="currentColor" />
    </>
  ),
}

export function TypeIcon({ type, size = 16 }: { type: SegmentType; size?: number }) {
  return (
    <svg className="type-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PATHS[type]}
    </svg>
  )
}

// A small pill naming the type, in the type's ink on its tint.
export function TypeTag({ type, short }: { type: SegmentType; short?: boolean }) {
  return (
    <span className={`type-tag t-${type}`}>
      <TypeIcon type={type} size={14} />
      {short ? SHORT[type] : TYPE_LABELS[type]}
    </span>
  )
}

const SHORT: Record<SegmentType, string> = { game: 'Game', hype: 'Hype', recognition: 'Recognition', info: 'Info' }
