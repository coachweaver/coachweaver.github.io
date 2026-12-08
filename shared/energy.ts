// The four energy warnings. Thresholds come from settings/app.energyRules.
import type { Segment } from './types.js'

export type EnergyRules = { openMin: number; closeMin: number; lowThreshold: number }
export type EnergyWarning = { kind: 'weakOpen' | 'weakClose' | 'infoPair' | 'lowPair'; message: string; segmentIds: string[] }

const id = (s: Segment, i: number) => s.id ?? String(i)
const COUNT: Record<number, string> = { 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six' }
const listTitles = (run: Segment[]) => {
  const t = run.map((s) => s.title || 'untitled')
  return t.length === 2 ? `${t[0]} and ${t[1]}` : `${t.slice(0, -1).join(', ')} and ${t[t.length - 1]}`
}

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
  // A run of three or more counts as one warning, so a long quiet stretch reads as one problem.
  const runs = (inRun: (s: Segment) => boolean, kind: 'infoPair' | 'lowPair', what: string) => {
    let i = 0
    while (i < segments.length) {
      let j = i
      while (j < segments.length && inRun(segments[j])) j++
      if (j - i >= 2) {
        const run = segments.slice(i, j)
        out.push({
          kind,
          message: `${COUNT[run.length] ?? run.length} ${what} in a row: ${listTitles(run)}.`,
          segmentIds: run.map((s, k) => id(s, i + k)),
        })
      }
      i = Math.max(j, i + 1)
    }
  }
  runs((s) => s.type === 'info', 'infoPair', 'info segments')
  runs((s) => rated(s) && s.energy! <= rules.lowThreshold, 'lowPair', 'low-energy segments')
  return out
}
