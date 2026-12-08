import { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { FEEDBACK_KINDS, FEEDBACK_MAX, kindInfo, type FeedbackKind } from './feedbackKinds'

// A small button in the corner of Plans, Library and My stuff. It opens a sheet where anyone in the club sends a bug,
// an idea or feedback about the app, with their name on it. Sponsors read it on their My stuff.
export function FeedbackButton({ uid }: { uid: string }) {
  const [open, setOpen] = useState(false)
  // A new key each time it opens, so the sheet starts empty after a send.
  const [round, setRound] = useState(0)
  return (
    <>
      <button
        className="feedback-fab"
        onClick={() => {
          setRound((r) => r + 1)
          setOpen(true)
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3.5V16H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
        </svg>
        <span>Feedback</span>
      </button>
      <FeedbackSheet key={round} open={open} uid={uid} onClose={() => setOpen(false)} />
    </>
  )
}

function FeedbackSheet({ open, uid, onClose }: { open: boolean; uid: string; onClose: () => void }) {
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string>()

  async function send() {
    const t = text.trim()
    if (!t) return setError('Write a sentence or two first.')
    setBusy(true)
    setError(undefined)
    try {
      await addDoc(collection(db, 'feedback'), { kind, text: t.slice(0, FEEDBACK_MAX), status: 'new', createdBy: uid, createdAt: serverTimestamp() })
      setSent(true)
    } catch {
      setError('That didn’t send. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={sent ? 'Sent' : 'Send feedback'}
      onClose={onClose}
      busy={busy}
      footer={
        sent ? (
          <div className="edit-actions">
            <button className="button" onClick={onClose} autoFocus>
              Done
            </button>
          </div>
        ) : (
          <div className="edit-actions">
            <button className="button" onClick={send} disabled={busy} aria-busy={busy}>
              {busy ? 'Sending…' : `Send ${kindInfo(kind).label.toLowerCase()}`}
            </button>
            <button className="button secondary" onClick={onClose} disabled={busy}>
              Cancel
            </button>
          </div>
        )
      }
    >
      {sent ? (
        <p className="feedback-sent">Thanks. The sponsors will see it on their My stuff page, with your name, so they can follow up.</p>
      ) : (
        <>
          <p className="sheet-note">Found a bug, have an idea, or want to tell the sponsors something about the app? It goes to them with your name on it.</p>
          <fieldset className="choices">
            <legend>What is it?</legend>
            <div className="play-kinds">
              {FEEDBACK_KINDS.map((k) => (
                <label key={k.key} className="chip">
                  <input type="radio" name="feedback-kind" checked={kind === k.key} onChange={() => setKind(k.key)} />
                  <span>{k.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label className="field-label" htmlFor="feedback-text">
              Tell us
            </label>
            <textarea
              id="feedback-text"
              className="input textarea"
              rows={6}
              maxLength={FEEDBACK_MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={kindInfo(kind).hint}
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </Sheet>
  )
}
