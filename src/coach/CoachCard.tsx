import { unlabel } from '../../shared/coach'
import { MILESTONE_LABELS } from '../lib/settingsDefaults'
import type { CoachNote } from './CoachSheet'

// The Crew Chief's spot on the Plan tab: the latest note in one line, and the button that opens it.
export function CoachCard({ notes, onOpen }: { notes: (CoachNote & { id: string })[]; onOpen: () => void }) {
  const latest = notes[0]
  const fresh = latest?.createdAt && Date.now() - latest.createdAt.toMillis() < 3 * 86400000
  let line = 'An AI-powered planning partner. Ask about the whole plan or one segment, and it answers with questions that tie the plan to your goals.'
  if (latest && latest.trigger === 'milestone' && fresh) {
    line = `New check-in for ${MILESTONE_LABELS[latest.milestoneKey!] ?? 'a milestone'}: ${unlabel(latest.questions[0] ?? '', latest.labels)}`
  } else if (latest && latest.trigger === 'postEvent' && !Object.values(latest.answers ?? {}).some(Boolean)) {
    line = 'The event is over. The Chief has two questions for officers.'
  } else if (latest?.questions[0]) {
    line = `Last time: ${unlabel(latest.questions[0], latest.labels)}`
  }
  return (
    <section className="card coach-card" aria-labelledby="coach-heading">
      <div className="coach-card-text">
        <h2 id="coach-heading" className="card-title">
          Crew Chief <span className="ai-tag">AI</span>
        </h2>
        <p className="hint">{line}</p>
      </div>
      <button className="button secondary" onClick={onOpen}>
        Ask the Chief
      </button>
    </section>
  )
}
