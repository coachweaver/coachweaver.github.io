import { homeGamePhases, pepRallyClock } from '../../shared/clock'
import type { PlanEvent, Segment } from '../../shared/types'

// Sticky progress line: minutes used against the clock, and segments ready.
// It turns red when the plan runs over, because then the event can't be Ready.
export function SummaryStrip({ event, segments, showMin }: { event: PlanEvent; segments: Segment[]; showMin: number }) {
  const ready = segments.filter((s) => s.status === 'ready').length
  const readyText = segments.length ? `${ready} of ${segments.length} ready` : 'No segments yet'

  if (event.type === 'pepRally') {
    const c = pepRallyClock(segments, showMin)
    const pct = Math.min(100, (c.used / c.available) * 100)
    return (
      <div className={`strip${c.over ? ' over' : ''}`} role="status">
        <div className="strip-line">
          <span>
            <strong>{c.used}</strong> of {c.available} min used{c.over ? `, ${c.used - c.available} over` : ''}
          </span>
          <span>{readyText}</span>
        </div>
        <div className="strip-bar" aria-hidden="true">
          {c.over ? (
            <span style={{ width: `${pct}%` }} />
          ) : (
            segments.map((sg, i) => (sg.minutes ? <span key={i} className={`t-${sg.type}`} style={{ width: `${(sg.minutes / c.available) * 100}%` }} /> : null))
          )}
        </div>
      </div>
    )
  }

  const phases = homeGamePhases(segments, event.phaseBoxes ?? {})
  const over = phases.some((p) => p.over)
  return (
    <div className={`strip${over ? ' over' : ''}`} role="status">
      <div className="strip-line">
        <span>{over ? 'A part of the game runs over' : 'Every part fits its time box'}</span>
        <span>{readyText}</span>
      </div>
      <ul className="strip-phases">
        {phases.map((p) => (
          <li key={p.phase} className={p.over ? 'over' : ''}>
            <span>{p.phase}</span>
            <span>
              <strong>{p.used}</strong>/{p.box}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
