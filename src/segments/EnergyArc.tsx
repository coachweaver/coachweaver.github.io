import { energyWarnings, type EnergyRules } from '../../shared/energy'
import type { Segment } from '../../shared/types'
import { TypeTag } from './TypeIcon'

// The crowd's energy across the show, one point per segment, 1 (calm) to 5 (loudest).
// Unrated segments leave a gap rather than a fake value. Warnings are listed in words.
export function EnergyArc({ segments, rules }: { segments: (Segment & { id: string })[]; rules: EnergyRules }) {
  const warnings = energyWarnings(segments, rules)
  if (segments.length === 0) return null

  const W = 320
  const H = 120
  const padX = 16
  const padY = 14
  const x = (i: number) => (segments.length === 1 ? W / 2 : padX + (i * (W - padX * 2)) / (segments.length - 1))
  const y = (e: number) => padY + ((5 - e) * (H - padY * 2)) / 4

  // Break the line where a segment has no energy yet.
  const runs: string[] = []
  let current: string[] = []
  segments.forEach((s, i) => {
    if (Number.isInteger(s.energy)) current.push(`${x(i)},${y(s.energy!)}`)
    else if (current.length) {
      runs.push(current.join(' '))
      current = []
    }
  })
  if (current.length) runs.push(current.join(' '))
  const flagged = new Set(warnings.flatMap((w) => w.segmentIds))
  const rated = segments.filter((s) => Number.isInteger(s.energy)).length

  return (
    <section className="card" aria-labelledby="arc-heading">
      <h2 id="arc-heading" className="card-title">
        Energy arc
      </h2>
      <svg
        className="arc"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Energy by segment: ${segments.map((s, i) => `${i + 1}. ${s.energy ?? 'not rated'}`).join(', ')}`}
      >
        {[1, 3, 5].map((e) => (
          <g key={e}>
            <line x1={padX} x2={W - padX} y1={y(e)} y2={y(e)} className="arc-grid" />
          </g>
        ))}
        {/* The opening and closing thresholds, as dashed guides. */}
        <line x1={padX} x2={W / 2} y1={y(rules.openMin)} y2={y(rules.openMin)} className="arc-guide" />
        <line x1={W / 2} x2={W - padX} y1={y(rules.closeMin)} y2={y(rules.closeMin)} className="arc-guide" />
        {runs.map((pts, i) => (
          <polyline key={i} points={pts} className="arc-line" />
        ))}
        {segments.map((s, i) =>
          Number.isInteger(s.energy) ? (
            <circle key={s.id} cx={x(i)} cy={y(s.energy!)} r={flagged.has(s.id) ? 6 : 4.5} className={`arc-dot t-${s.type}${flagged.has(s.id) ? ' flagged' : ''}`} />
          ) : null,
        )}
      </svg>
      <div className="arc-axis" aria-hidden="true">
        <span>Open</span>
        <span>Close</span>
      </div>
      <div className="arc-key" aria-hidden="true">
        {[...new Set(segments.map((s) => s.type))].map((t) => (
          <TypeTag key={t} type={t} short />
        ))}
      </div>
      {rated < segments.length && <p className="hint">{segments.length - rated} of {segments.length} segments have no energy rating yet.</p>}
      {warnings.length === 0 ? (
        rated > 1 && <p className="hint">The order builds and ends strong. No warnings.</p>
      ) : (
        <ul className="warnings">
          {warnings.map((w, i) => (
            <li key={i}>{w.message}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
