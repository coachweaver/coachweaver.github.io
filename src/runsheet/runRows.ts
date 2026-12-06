import type { LogisticsBlock } from '../lib/settingsDefaults'
import type { Segment } from '../../shared/types'

export type RunRow =
  | { kind: 'block'; name: string; min: number; startMin: number }
  | { kind: 'segment'; seg: Segment & { id: string }; number: number; startMin: number }

// The pep rally in clock order: the first logistics block (arrival) before the show,
// the segments, then the remaining blocks (dismissal). startMin counts from the start time.
export function pepRallyRows(segs: (Segment & { id: string })[], blocks: LogisticsBlock[]): RunRow[] {
  const rows: RunRow[] = []
  let t = 0
  const [first, ...rest] = blocks
  if (first) {
    rows.push({ kind: 'block', name: first.name, min: first.min, startMin: t })
    t += first.min
  }
  segs.forEach((seg, i) => {
    rows.push({ kind: 'segment', seg, number: i + 1, startMin: t })
    t += seg.minutes ?? 0
  })
  for (const b of rest) {
    rows.push({ kind: 'block', name: b.name, min: b.min, startMin: t })
    t += b.min
  }
  return rows
}

// "14:30" plus 7 minutes is "2:37". Without a start time, "+0:07" from the top.
export function clockAt(startTime: string | undefined, plusMin: number): string {
  if (!startTime || !/^\d{1,2}:\d{2}$/.test(startTime)) return `+${Math.floor(plusMin / 60)}:${String(plusMin % 60).padStart(2, '0')}`
  const [h, m] = startTime.split(':').map(Number)
  const total = h * 60 + m + plusMin
  const hh = Math.floor(total / 60) % 24
  return `${((hh + 11) % 12) + 1}:${String(total % 60).padStart(2, '0')}`
}
