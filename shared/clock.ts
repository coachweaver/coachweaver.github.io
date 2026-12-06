// Minutes math for the summary strip, and the event summary the onSegmentWrite function stores.
import type { EventSummary, Phase, PlanEvent, Segment } from './types.js'
import { PHASES } from './types.js'

const mins = (s: Segment) => (typeof s.minutes === 'number' && s.minutes > 0 ? s.minutes : 0)

export function pepRallyClock(segments: Segment[], showMin: number) {
  const used = segments.reduce((sum, s) => sum + mins(s), 0)
  return { used, available: showMin, over: used > showMin, left: showMin - used }
}

export type PhaseUse = { phase: Phase; used: number; box: number; over: boolean }

export function homeGamePhases(segments: Segment[], boxes: Partial<Record<Phase, number>>): PhaseUse[] {
  return PHASES.map((phase) => {
    const used = segments.filter((s) => s.phase === phase).reduce((sum, s) => sum + mins(s), 0)
    const box = boxes[phase] ?? 0
    return { phase, used, box, over: used > box }
  })
}

// Segments in show order: by phase for home games, then by order.
export function inShowOrder(segments: Segment[]): Segment[] {
  const phaseRank = (s: Segment) => (s.phase ? PHASES.indexOf(s.phase) : 0)
  return [...segments].sort((a, b) => phaseRank(a) - phaseRank(b) || a.order - b.order)
}

export function computeSummary(event: Pick<PlanEvent, 'type' | 'phaseBoxes'>, segments: Segment[], showMin: number): EventSummary {
  const minutesUsed = segments.reduce((sum, s) => sum + mins(s), 0)
  const overClock =
    event.type === 'pepRally'
      ? minutesUsed > showMin
      : homeGamePhases(segments, event.phaseBoxes ?? {}).some((p) => p.over)
  return {
    minutesUsed,
    segmentsReady: segments.filter((s) => s.status === 'ready' || s.status === 'locked').length,
    segmentsTotal: segments.length,
    overClock,
  }
}
