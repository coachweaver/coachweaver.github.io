import { EDITABLE } from '../segments/segmentWrites'
import type { Segment } from '../../shared/types'

// People change between events, so a template keeps the plan and drops who does it.
const PEOPLE = ['ownerUid', 'setupResetOwnerUid', 'presenterUid'] as const

export type SegmentSnapshot = Omit<Segment, 'status' | 'order'>

// The content of one segment, without status, stamps or overrides.
function content(seg: Segment): SegmentSnapshot {
  const out: Record<string, unknown> = { type: seg.type }
  for (const k of EDITABLE) {
    const v = (seg as Record<string, unknown>)[k]
    if (v !== undefined && v !== null) out[k] = structuredClone(v)
  }
  return out as SegmentSnapshot
}

// For a template or a copied event: content only, in show order, no people.
export function snapshotSegments(segments: Segment[]): SegmentSnapshot[] {
  return [...segments]
    .sort((a, b) => a.order - b.order)
    .map((s) => {
      const c = content(s) as Record<string, unknown>
      for (const k of PEOPLE) delete c[k]
      if (Array.isArray(c.supplies)) c.supplies = (c.supplies as NonNullable<Segment['supplies']>).map((x) => ({ ...x, bringerUid: '' }))
      return c as SegmentSnapshot
    })
}

// Turn a snapshot back into new segments. Everything starts Not ready: the gate runs again.
export function segmentsFromSnapshot(snap: SegmentSnapshot[], keepPhases: boolean): Segment[] {
  return snap.map((s, i) => {
    const seg = { ...structuredClone(s), order: i + 1, status: 'notReady' as const } as Segment
    if (!keepPhases) delete seg.phase
    return seg
  })
}

// Copy one segment inside the same event: same people, new place at the end, Not ready.
export function copyOfSegment(seg: Segment, order: number): Segment {
  const c = content(seg)
  return { ...c, title: seg.title ? `${seg.title} (copy)` : '', order, status: 'notReady' } as Segment
}
