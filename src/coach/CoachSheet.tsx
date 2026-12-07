import { useState } from 'react'
import { collection, doc, orderBy, query, updateDoc, writeBatch, type Timestamp } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useLiveQuery } from '../lib/useFirestore'
import { callError } from '../lib/callError'
import { FIELD_LABELS } from '../../shared/readiness'
import { QUESTION_MAX, suggestionValue, unlabel, type Suggestion } from '../../shared/coach'
import type { MilestoneKey, PlanEvent, Segment } from '../../shared/types'
import { MILESTONE_LABELS } from '../lib/settingsDefaults'

export type CoachNote = {
  trigger: 'onDemand' | 'milestone' | 'postEvent'
  target: string
  segmentId: string | null
  askedBy?: string
  question?: string
  milestoneKey?: MilestoneKey
  message?: string
  questions: string[]
  hint: string | null
  suggestions: Suggestion[]
  labels?: Record<string, string>
  answers?: Record<string, string>
  createdAt?: Timestamp
}

const askCall = httpsCallable<{ eventId: string; segmentId?: string; question?: string }, { noteId: string }>(functions, 'askCoach')

export const useCoachNotes = (eventId: string, enabled: boolean) =>
  useLiveQuery<CoachNote>(enabled ? query(collection(db, 'events', eventId, 'coachNotes'), orderBy('createdAt', 'desc')) : null, [eventId, enabled])

const asText = (v: unknown) => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '')
const day = (t?: Timestamp) => (t ? t.toDate().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'Just now')

type Props = {
  open: boolean
  onClose: () => void
  eventId: string
  event: PlanEvent
  segments: (Segment & { id: string })[]
  focus: (Segment & { id: string }) | null
  notes: (CoachNote & { id: string })[]
  name: (uid?: string) => string
}

// The coach: ask about the whole event or one segment, and read what it said before.
export function CoachSheet({ open, onClose, eventId, event, segments, focus, notes, name }: Props) {
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const shown = focus ? notes.filter((n) => n.segmentId === focus.id) : notes
  const number = (id: string | null) => (id ? segments.findIndex((s) => s.id === id) + 1 : 0)

  async function ask() {
    setBusy(true)
    setError(undefined)
    try {
      await askCall({ eventId, ...(focus ? { segmentId: focus.id } : {}), ...(question.trim() ? { question: question.trim() } : {}) })
      setQuestion('')
    } catch (e) {
      setError(callError(e, 'Kevin didn’t answer. Check your connection and try again in a minute.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={focus ? `Kevin: ${focus.title || `segment ${number(focus.id)}`}` : 'Kevin the Crew Chief'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" onClick={ask} disabled={busy} aria-busy={busy}>
            {busy ? 'Kevin is thinking…' : 'Ask Kevin'}
          </button>
        </>
      }
    >
      <div className="coach">
        <label className="field">
          <span className="field-label">
            What do you want to talk through? <span className="optional">Optional</span>
          </span>
          <textarea
            className="input textarea"
            maxLength={QUESTION_MAX}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={focus ? 'Leave blank and Kevin looks at this segment' : 'Leave blank and Kevin looks at the whole plan'}
          />
        </label>
        <p className="hint">Kevin the Crew Chief is an artificial intelligence. He’s a nudger and encourager. He asks questions but won’t write the plan for us. He sees all of our plans, but doesn’t read our names. #security</p>

        {shown.length === 0 ? (
          <p className="hint">Nothing from Kevin yet{focus ? ' on this segment' : ''}.</p>
        ) : (
          <ol className="coach-notes">
            {shown.map((n) => (
              <NoteView key={n.id} note={n} eventId={eventId} event={event} segments={segments} name={name} number={number} />
            ))}
          </ol>
        )}
      </div>
    </Sheet>
  )
}

function NoteView({
  note: n,
  eventId,
  event,
  segments,
  name,
  number,
}: {
  note: CoachNote & { id: string }
  eventId: string
  event: PlanEvent
  segments: (Segment & { id: string })[]
  name: (uid?: string) => string
  number: (id: string | null) => number
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [answers, setAnswers] = useState<Record<string, string>>(n.answers ?? {})
  const [saved, setSaved] = useState(false)
  const text = (s: string) => unlabel(s, n.labels)
  const noteRef = doc(db, 'events', eventId, 'coachNotes', n.id)
  const locked = event.status === 'Locked'

  const who =
    n.trigger === 'milestone'
      ? `Check-in: ${MILESTONE_LABELS[n.milestoneKey!] ?? 'milestone'}`
      : n.trigger === 'postEvent'
        ? 'After the event'
        : `${name(n.askedBy)} asked${n.segmentId ? ` about segment ${number(n.segmentId)}` : ''}`

  async function decide(i: number, accept: boolean) {
    const s = n.suggestions[i]
    setBusy(true)
    setError(undefined)
    try {
      const batch = writeBatch(db)
      if (accept) batch.update(doc(db, 'events', eventId, 'segments', s.segmentId), { [s.field]: suggestionValue(s.field, text(s.after)) })
      batch.update(noteRef, { suggestions: n.suggestions.map((x, j) => (j === i ? { ...x, status: accept ? 'accepted' : 'rejected' } : x)) })
      await batch.commit()
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function saveAnswers() {
    setBusy(true)
    setError(undefined)
    try {
      await updateDoc(noteRef, { answers })
      setSaved(true)
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="coach-note">
      <p className="coach-who">
        {who} · {day(n.createdAt)}
      </p>
      {n.question && <p className="coach-asked">“{n.question}”</p>}
      {n.trigger === 'postEvent' ? (
        <div className="coach-answers">
          {n.questions.map((q, i) => (
            <label key={i} className="field">
              <span className="field-label">{q}</span>
              <textarea className="input textarea" maxLength={500} value={answers[i] ?? ''} onChange={(e) => { setSaved(false); setAnswers({ ...answers, [i]: e.target.value }) }} />
            </label>
          ))}
          <button className="button secondary" onClick={saveAnswers} disabled={busy}>
            {saved ? 'Saved' : 'Save answers'}
          </button>
        </div>
      ) : (
        <>
          {n.message && <p className="coach-message">{text(n.message)}</p>}
          {n.questions.length > 0 && (
            <ul className="coach-questions">
              {n.questions.map((q, i) => (
                <li key={i}>{text(q)}</li>
              ))}
            </ul>
          )}
        </>
      )}
      {n.hint && (
        <p className="coach-hint">
          <strong>Hint.</strong> {text(n.hint)}
        </p>
      )}
      {n.suggestions?.map((s, i) => {
        const seg = segments.find((x) => x.id === s.segmentId)
        const changed = !seg || asText((seg as Record<string, unknown>)[s.field]) !== s.before
        return (
          <div key={i} className="coach-suggestion">
            <p className="coach-who">
              Reformat {FIELD_LABELS[s.field]?.toLowerCase() ?? s.field} in segment {number(s.segmentId)}
            </p>
            <div className="coach-diff">
              <p>
                <span className="coach-diff-label">Now</span>
                {text(s.before)}
              </p>
              <p>
                <span className="coach-diff-label">Suggested</span>
                {text(s.after)}
              </p>
            </div>
            {s.status !== 'open' ? (
              <p className="hint">{s.status === 'accepted' ? 'Accepted. The plan was updated.' : 'Rejected.'}</p>
            ) : locked ? (
              <p className="hint">The run sheet is locked, so the plan can’t change.</p>
            ) : changed ? (
              <p className="hint">The plan changed since this suggestion, so it can’t be applied.</p>
            ) : (
              <div className="coach-decide">
                <button className="button" onClick={() => decide(i, true)} disabled={busy}>
                  Accept
                </button>
                <button className="button secondary" onClick={() => decide(i, false)} disabled={busy}>
                  Reject
                </button>
              </div>
            )}
          </div>
        )
      })}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </li>
  )
}
