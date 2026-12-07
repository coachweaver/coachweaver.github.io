import { useState } from 'react'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useMode } from '../shell/ModeContext'
import type { PlanEvent } from '../../shared/types'

// The event-level gate. It reads the summary the server keeps, the same numbers the
// security rules check, so the button never offers something the database will refuse.
export function ReadyCheck({ event, signedOffName, uid }: { event: PlanEvent & { id: string }; signedOffName: string; uid: string }) {
  const mode = useMode()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const s = event.summary ?? { segmentsReady: 0, segmentsTotal: 0, minutesUsed: 0, overClock: false }
  const checks = [
    { ok: s.segmentsTotal > 0 && s.segmentsReady === s.segmentsTotal, text: s.segmentsTotal === 0 ? 'Add segments' : `${s.segmentsReady} of ${s.segmentsTotal} segments ready` },
    { ok: s.segmentsTotal > 0 && !s.overClock, text: s.segmentsTotal === 0 ? 'Fit the clock' : s.overClock ? 'The plan runs over time' : 'The plan fits the clock' },
    { ok: event.goals.length > 0, text: event.goals.length > 0 ? 'Goals written' : 'Write at least one goal' },
  ]
  const allOk = checks.every((c) => c.ok)
  // While planning, the strip already shows the clock and what's ready. This card appears once
  // there's something to do here: mark the event ready, sign off or move it back.
  if (event.status === 'Planning' && !allOk) return null

  async function run(update: Record<string, unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await updateDoc(doc(db, 'events', event.id), update)
    } catch {
      setError('That didn’t save. The plan may have changed. Check the list above and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="ready-heading">
      <h2 id="ready-heading" className="card-title">
        {event.status === 'Ready' ? 'Event is ready' : 'Ready check'}
      </h2>
      <ul className="checks">
        {checks.map((c) => (
          <li key={c.text} className={c.ok ? 'ok' : 'todo'}>
            <span className="check-mark" aria-hidden="true">
              {c.ok ? '✓' : '•'}
            </span>
            <span>
              <span className="visually-hidden">{c.ok ? 'Done: ' : 'To do: '}</span>
              {c.text}
            </span>
          </li>
        ))}
      </ul>
      {event.status === 'Ready' && (
        <p className="hint">{event.signedOffBy ? `Signed off by ${signedOffName}.` : 'Waiting for a sponsor to sign off.'}</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {mode.can('editPlan') && event.status === 'Planning' && allOk && (
        <button className="button" disabled={busy} onClick={() => run({ status: 'Ready' })}>
          Mark event ready
        </button>
      )}
      {mode.can('signOff') && event.status === 'Ready' && !event.signedOffBy && (
        <button className="button" disabled={busy} onClick={() => run({ signedOffBy: uid, signedOffAt: serverTimestamp() })}>
          Sign off
        </button>
      )}
      {mode.can('editPlan') && event.status === 'Ready' && (
        <button className="button secondary" disabled={busy} onClick={() => run({ status: 'Planning', signedOffBy: null, signedOffAt: null })}>
          Move back to planning
        </button>
      )}
    </section>
  )
}

