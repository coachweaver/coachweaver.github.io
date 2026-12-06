// The four energy warnings. Thresholds come from settings/app.energyRules.
import type { Segment } from './types.js'

export type EnergyRules = { openMin: number; closeMin: number; lowThreshold: number }
export type EnergyWarning = { kind: 'weakOpen' | 'weakClose' | 'infoPair' | 'lowPair'; message: string; segmentIds: string[] }

const id = (s: Segment, i: number) => s.id ?? String(i)

// Segments must already be in show order. A segment with no energy yet is skipped by the
// energy checks, so a half-written plan doesn't raise false alarms.
export function energyWarnings(segments: Segment[], rules: EnergyRules): EnergyWarning[] {
  const out: EnergyWarning[] = []
  if (segments.length === 0) return out
  const rated = (s: Segment) => Number.isInteger(s.energy)
  const first = segments[0]
  const last = segments[segments.length - 1]
  if (rated(first) && first.energy! < rules.openMin) {
    out.push({ kind: 'weakOpen', message: `It opens at energy ${first.energy}. Open at ${rules.openMin} or higher.`, segmentIds: [id(first, 0)] })
  }
  if (segments.length > 1 && rated(last) && last.energy! < rules.closeMin) {
    out.push({
      kind: 'weakClose',
      message: `It closes at energy ${last.energy}. Close at ${rules.closeMin} or higher.`,
      segmentIds: [id(last, segments.length - 1)],
    })
  }
  for (let i = 1; i < segments.length; i++) {
    const a = segments[i - 1]
    const b = segments[i]
    if (a.type === 'info' && b.type === 'info') {
      out.push({ kind: 'infoPair', message: `Two info segments in a row: ${a.title || 'untitled'} and ${b.title || 'untitled'}.`, segmentIds: [id(a, i - 1), id(b, i)] })
    }
    if (rated(a) && rated(b) && a.energy! <= rules.lowThreshold && b.energy! <= rules.lowThreshold) {
      out.push({
        kind: 'lowPair',
        message: `Two low-energy segments in a row: ${a.title || 'untitled'} and ${b.title || 'untitled'}.`,
        segmentIds: [id(a, i - 1), id(b, i)],
      })
    }
  }
  return out
}
