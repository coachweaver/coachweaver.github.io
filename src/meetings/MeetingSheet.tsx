import { useEffect, useState } from 'react'
import { deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { formatEventDate, formatTime } from '../lib/dates'
import { todayInSchool } from '../../shared/milestones'
import { checkMeeting, meetingFields, type Meeting, type MeetingDraft } from './meeting'
import { MeetingFields } from './MeetingFields'
import { EmailCrewSheet } from './EmailCrew'

type Mode = 'view' | 'edit' | 'delete' | 'email'

// One meeting. Everyone in the crew sees the details. Officers and sponsors can switch to
// edit mode or delete it. Sponsors can also email the crew. View mode has no edit controls for anyone else.
export function MeetingSheet({
  meeting,
  canEdit,
  canEmail,
  uid,
  userName,
  onClose,
}: {
  meeting: (Meeting & { id: string }) | null
  canEdit: boolean
  canEmail: boolean
  uid: string
  userName: string
  onClose: () => void
}) {
  const [mode, setMode] = useState<Mode>('view')
  const [d, setD] = useState<MeetingDraft | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    setMode('view')
    setTried(false)
    setError(undefined)
  }, [meeting?.id])

  const m = meeting
  const problems = d ? checkMeeting(d) : []

  function startEdit() {
    if (!m) return
    setD({ title: m.title, date: m.date, startTime: m.startTime, place: m.place, agenda: m.agenda ?? '' })
    setTried(false)
    setError(undefined)
    setMode('edit')
  }

  async function save() {
    if (!m || !d) return
    setTried(true)
    if (problems.length > 0) return
    setBusy(true)
    setError(undefined)
    try {
      await updateDoc(doc(db, 'meetings', m.id), meetingFields(d))
      setMode('view')
    } catch {
      setError('The meeting didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!m) return
    setBusy(true)
    setError(undefined)
    try {
      await deleteDoc(doc(db, 'meetings', m.id))
      onClose()
    } catch {
      setError('The meeting wasn’t deleted. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const agenda = (m?.agenda ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

  let footer
  if (mode === 'edit') {
    footer = (
      <>
        {tried && problems.length > 0 && (
          <ul className="problems" role="alert">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : 'Save meeting'}
        </button>
        <button className="button secondary" onClick={() => setMode('view')} disabled={busy}>
          Cancel
        </button>
      </>
    )
  } else if (mode === 'delete') {
    footer = (
      <>
        <p className="sheet-note">Delete this meeting for the whole crew? This can’t be undone.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button danger" onClick={remove} disabled={busy} aria-busy={busy}>
          {busy ? 'Deleting…' : 'Delete meeting'}
        </button>
        <button className="button secondary" onClick={() => setMode('view')} disabled={busy}>
          Keep it
        </button>
      </>
    )
  } else {
    footer = canEdit ? (
      <>
        {canEmail && m && m.date >= todayInSchool() && (
          <button className="button" onClick={() => setMode('email')}>
            Email the crew
          </button>
        )}
        <button className="button secondary" onClick={startEdit}>
          Edit meeting
        </button>
        <button className="text-button danger" onClick={() => setMode('delete')}>
          Delete meeting
        </button>
      </>
    ) : (
      <button className="button secondary" onClick={onClose}>
        Close
      </button>
    )
  }

  if (m && mode === 'email') {
    return <EmailCrewSheet meeting={m} uid={uid} fallbackName={userName} onBack={() => setMode('view')} onClose={onClose} />
  }

  return (
    <Sheet open={!!m} title={mode === 'edit' ? 'Edit meeting' : m?.title ?? 'Meeting'} onClose={onClose} busy={busy} footer={footer}>
      {m && mode === 'edit' && d && <MeetingFields d={d} set={(p) => setD({ ...d, ...p })} />}
      {m && mode !== 'edit' && (
        <dl className="facts">
          <div>
            <dt>When</dt>
            <dd>
              {formatEventDate(m.date)} · {formatTime(m.startTime)}
            </dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>{m.place}</dd>
          </div>
          {canEmail && m.lastSent && (
            <div>
              <dt>Emailed</dt>
              <dd>
                Last sent {m.lastSent.at ? m.lastSent.at.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'just now'} to {m.lastSent.count}{' '}
                {m.lastSent.count === 1 ? 'person' : 'people'}
              </dd>
            </div>
          )}
          <div>
            <dt>Agenda</dt>
            <dd>
              {agenda.length === 0 ? (
                <span className="muted">No agenda yet.</span>
              ) : (
                <ol className="agenda">
                  {agenda.map((a, i) => (
                    <li key={i}>{a.replace(/^\d+[.)]\s*|^[-•*]\s*/, '')}</li>
                  ))}
                </ol>
              )}
            </dd>
          </div>
        </dl>
      )}
    </Sheet>
  )
}
