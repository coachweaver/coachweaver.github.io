// One small mark per sport, in the brand's slanted tile. The ball or object is the same for
// both teams of a sport. The tile tells them apart: girls teams are cyan, boys teams are
// navy (both with white lines), and teams for everyone (cross country, swimming) are pale
// columbia blue.
import type { ReactElement } from 'react'
import { sportKind, sportTeam, type SportKind } from './sportKinds'

const GLYPHS: Record<SportKind, ReactElement> = {
  basketball: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17M3.5 12h17M6.4 5.6c2.4 2.2 2.4 10.6 0 12.8M17.6 5.6c-2.4 2.2-2.4 10.6 0 12.8" />
    </>
  ),
  soccer: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8.7l3 2.2-1.1 3.6h-3.8l-1.1-3.6zM12 8.7V3.6M15 10.9l4.9-1.5M13.9 14.5l3 4.2M10.1 14.5l-3 4.2M9 10.9l-4.9-1.5" />
    </>
  ),
  volleyball: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 12c-2-2.4-2.6-5.4-1.6-8.4M12 12c3.1-.5 6 .5 8.1 2.8M12 12c-1 3-3.3 5.1-6.4 5.8" />
    </>
  ),
  tennis: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M5.6 6.4c3.3 3 3.3 8.2 0 11.2M18.4 6.4c-3.3 3-3.3 8.2 0 11.2" />
    </>
  ),
  golf: (
    <>
      <path d="M9.5 19.5V3.5l8 3.3-8 3.3" />
      <ellipse cx="11" cy="19.5" rx="6.5" ry="1.5" />
    </>
  ),
  running: (
    <path d="M3.5 17.5h15a2.5 2.5 0 0 0 2.5-2.5c0-1-.7-1.9-1.7-2.1l-4.6-1.1-2.6-4.3H8.6L7.4 9H4.8zM10.4 10l1.8-.5M11.6 12l1.8-.5M3.5 20.5h17" />
  ),
  swimming: (
    <>
      <circle cx="17" cy="6.5" r="1.8" />
      <path d="M4.5 12.5l4.8-3.4 3.4 2.4 3.8-1.9M3 16.5c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1M3 20c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1" />
    </>
  ),
  football: (
    <>
      <path d="M5 19c-1.2-5.2 2.4-12.2 9.2-14.2 2-.6 3.9-.4 4.8.5s1.1 2.8.5 4.8C17.5 16.9 10.2 20.3 5 19z" />
      <path d="M9.6 14.4l4.8-4.8M10.6 11.6l1.8 1.8M12.4 9.8l1.8 1.8" />
    </>
  ),
  baseball: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M7.2 5c1.9 2 1.9 12 0 14M16.8 5c-1.9 2-1.9 12 0 14" />
    </>
  ),
  other: <path d="M6 7h12M5 12h12M4 17h12" />,
}

// The glyph alone, with no tile: the faint watermark on a game card's header.
export function SportGlyph({ sport, className }: { sport: string; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {GLYPHS[sportKind(sport)]}
    </svg>
  )
}

export function SportIcon({ sport, size = 'md' }: { sport: string; size?: 'sm' | 'md' }) {
  const team = sportTeam(sport)
  return (
    <span className={`sport-icon ${team} ${size}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[sportKind(sport)]}
      </svg>
    </span>
  )
}
