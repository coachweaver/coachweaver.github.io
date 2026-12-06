// Rehearsal run maths. A run is the start time plus one tap per segment change, all in ms.

export type RunSegment = { id: string; title: string; minutes: number }
export type SegmentTime = { segId: string; plannedSec: number; actualSec: number }

// taps[i] is when segment i ended. Segment i ran from the previous tap (or the start).
export function segmentTimes(segs: RunSegment[], startedAt: number, taps: number[]): SegmentTime[] {
  return taps.slice(0, segs.length).map((t, i) => ({
    segId: segs[i].id,
    plannedSec: Math.round((segs[i].minutes || 0) * 60),
    actualSec: Math.max(0, Math.round((t - (i === 0 ? startedAt : taps[i - 1])) / 1000)),
  }))
}

export function totals(times: SegmentTime[]) {
  const planned = times.reduce((s, t) => s + t.plannedSec, 0)
  const actual = times.reduce((s, t) => s + t.actualSec, 0)
  return { planned, actual, diff: actual - planned }
}

// 95 → "1:35". Negative values get a minus sign.
export function clock(sec: number): string {
  const s = Math.abs(Math.round(sec))
  return `${sec < 0 ? '−' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// "+0:20 over", "0:15 under", "On time" within 5 seconds.
export function diffText(diffSec: number): string {
  if (Math.abs(diffSec) <= 5) return 'On time'
  return diffSec > 0 ? `${clock(diffSec)} over` : `${clock(-diffSec)} under`
}
