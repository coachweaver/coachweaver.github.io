import { collection, deleteField, doc, serverTimestamp, updateDoc, type Timestamp } from 'firebase/firestore'
import { useState } from 'react'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { usePeople } from '../events/data'
import { kindInfo } from './feedbackKinds'

type Raw = { kind: string; text: string; status: 'new' | 'done'; createdBy: string; createdAt?: Timestamp | null }

const when = (t?: Timestamp | null) =>
  t ? t.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' }) : 'Just now'

// Sponsors only: what the crew sent from the Feedback button, newest first. Mark each one done.
export function FeedbackList({ uid }: { uid: string }) {
  const live = useLiveQuery<Raw>(collection(db, 'feedback'), [])
  const people = usePeople()
  const [error, setError] = useState<string>()
  if (live.status !== 'ready') return null
  const all = [...live.data].sort((a, b) => (b.createdAt?.toMillis() ?? Infinity) - (a.createdAt?.toMillis() ?? Infinity))
  const fresh = all.filter((f) => f.status !== 'done')
  const done = all.filter((f) => f.status === 'done')

  async function mark(id: string, status: 'new' | 'done') {
    setError(undefined)
    try {
      await updateDoc(doc(db, 'feedback', id), status === 'done' ? { status, doneBy: uid, doneAt: serverTimestamp() } : { status, doneBy: deleteField(), doneAt: deleteField() })
    } catch {
      setError('That didn’t save. Try again.')
    }
  }

  const item = (f: (typeof all)[number]) => {
    const k = kindInfo(f.kind)
    return (
      <li key={f.id} className={`feedback-item ${k.tone}`}>
        <span className="feedback-kind">{k.label}</span>
        <p className="feedback-text">{f.text}</p>
        <div className="feedback-foot">
          <span className="task-meta">
            {people.name(f.createdBy)} · {when(f.createdAt)}
          </span>
          {f.status === 'done' ? (
            <button className="text-button" onClick={() => mark(f.id, 'new')}>
              Move back to new
            </button>
          ) : (
            <button className="button secondary" onClick={() => mark(f.id, 'done')}>
              Mark done
            </button>
          )}
        </div>
      </li>
    )
  }

  return (
    <section className="segments" aria-labelledby="my-feedback">
      <h2 id="my-feedback" className="section-title">
        Crew feedback{fresh.length > 0 ? ` (${fresh.length} new)` : ''}
      </h2>
      {fresh.length === 0 ? (
        <p className="muted">Nothing new. When someone taps Feedback to send a bug, idea or note about the app, it shows up here.</p>
      ) : (
        <ul className="feedback-list">{fresh.map(item)}</ul>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {done.length > 0 && (
        <details className="more">
          <summary>Done ({done.length})</summary>
          <ul className="feedback-list">{done.map(item)}</ul>
        </details>
      )}
    </section>
  )
}
