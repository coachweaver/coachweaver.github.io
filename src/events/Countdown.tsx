import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { daysAwayText, formatEventDate } from '../lib/dates'
import { MILESTONE_LABELS } from '../lib/settingsDefaults'
import { useMode } from '../shell/ModeContext'
import { MILESTONE_ORDER, daysBetween, milestoneStatus, todayInSchool } from '../../shared/milestones'
import type { EventType, MilestoneKey } from '../../shared/types'
import type { Milestone } from './data'
import { StatusChip } from './StatusChip'

// What must be true at each milestone, from the spec.
const MUST: Record<EventType, Record<MilestoneKey, string>> = {
  pepRally: {
    kickoff: 'Theme set. 1 to 3 goals written. Segments outlined with owners.',
    drafts: 'Every segment has its universal fields. Outside asks sent.',
    ready: 'Every segment Ready. Clock fits. Outside partners confirmed.',
    rehearsal: 'One full run on the rehearsal timer.',
    lock: 'Final run sheet locked and printed. Only a sponsor can unlock.',
    debriefClose: 'Members have answered the debrief.',
  },
  homeGame: {
    kickoff: 'Theme set. 1 to 3 goals written. Segments outlined with owners.',
    drafts: 'Every segment has its universal fields. Outside asks sent.',
    ready: 'Every segment Ready. Every part fits its time box. Partners confirmed.',
    rehearsal: 'One walkthrough on the rehearsal timer.',
    lock: 'Final run sheet locked and printed. Only a sponsor can unlock.',
    debriefClose: 'Members have answered the debrief.',
  },
}

export function Countdown({ eventId, type, milestones }: { eventId: string; type: EventType; milestones: (Milestone & { id: string })[] }) {
  const mode = useMode()
  const today = todayInSchool()
  const byKey = new Map(milestones.map((m) => [m.key ?? m.id, m]))
  const canMark = mode.can('editPlan')

  async function toggle(m: Milestone & { id: string }) {
    const ref = doc(db, 'events', eventId, 'milestones', m.id)
    if (m.status === 'done') await updateDoc(ref, { status: milestoneStatus(m.dueDate, today, false), doneAt: null })
    else await updateDoc(ref, { status: 'done', doneAt: serverTimestamp() })
  }

  if (milestones.length === 0) {
    return <p className="hint">The countdown appears a moment after the event is created.</p>
  }

  return (
    <ol className="countdown">
      {MILESTONE_ORDER.map((key) => {
        const m = byKey.get(key)
        if (!m) return null
        const days = daysBetween(today, m.dueDate)
        return (
          <li key={key} className={`milestone milestone-${m.status}`}>
            <div className="milestone-head">
              <span className="milestone-name">{MILESTONE_LABELS[key]}</span>
              <StatusChip status={m.status} />
            </div>
            <p className="milestone-date">
              {formatEventDate(m.dueDate)} · {daysAwayText(days)}
            </p>
            <p className="milestone-must">{MUST[type][key]}</p>
            {canMark && (
              <label className="check">
                <input type="checkbox" checked={m.status === 'done'} onChange={() => toggle(m)} />
                <span>Done</span>
              </label>
            )}
          </li>
        )
      })}
    </ol>
  )
}
