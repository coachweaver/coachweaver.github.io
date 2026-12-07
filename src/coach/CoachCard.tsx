import { unlabel } from '../../shared/coach'
import { MILESTONE_LABELS } from '../lib/settingsDefaults'
import type { CoachNote } from './CoachSheet'

// Shows on the Plan tab only when Kevin the Crew Chief has something new: a fresh milestone check-in
// or the post-event questions. Otherwise "Ask Kevin" sits beside the run of show.
export function CoachCard({ notes, onOpen }: { notes: (CoachNote & { id: string })[]; onOpen: () => void }) {
  const latest = notes[0]
  const fresh = latest?.createdAt && Date.now() - latest.createdAt.toMillis() < 3 * 86400000
  let line = ''
  if (latest && latest.trigger === 'milestone' && fresh) {
    line = `New check-in for ${MILESTONE_LABELS[latest.milestoneKey!] ?? 'a milestone'}: ${unlabel(latest.message || latest.questions[0] || '', latest.labels)}`
  } else if (latest && latest.trigger === 'postEvent' && !Object.values(latest.answers ?? {}).some(Boolean)) {
    line = 'The event is over. Kevin has two questions for officers.'
  }
  if (!line) return null
  return (
    <section className="card coach-card" aria-labelledby="coach-heading">
      <div className="coach-card-text">
        <h2 id="coach-heading" className="card-title">
          Kevin the Crew Chief <span className="ai-tag">AI</span>
        </h2>
        <p className="hint">{line}</p>
      </div>
      <button className="button secondary" onClick={onOpen}>
        Ask Kevin
      </button>
    </section>
  )
}
