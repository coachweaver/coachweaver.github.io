import { useEffect, useMemo, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { doc } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { callError } from '../lib/callError'
import { NOTE_MAX, firstNameOf, meetingMail } from '../../shared/meetingMail'
import { todayInSchool } from '../../shared/milestones'
import type { Meeting } from './meeting'

type Mode = 'count' | 'test' | 'send'
type Result = { count: number; queued?: number; calendar?: 'ok' | 'failed' | 'none' }
const emailCall = httpsCallable<{ meetingId: string; mode: Mode; note?: string }, Result>(functions, 'emailCrew')

// The meeting's "Email the crew" step, for sponsors. It shows the exact email (made by the same
// code the function uses), sends a test to the sponsor, then sends to everyone after a confirm.
export function useEmailCrew(meeting: Meeting & { id: string }, uid: string, fallbackName: string) {
  const [note, setNote] = useState(meeting.note ?? '')
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState<Mode | null>(null)
  const [error, setError] = useState<string>()
  const [done, setDone] = useState<string>()
  const me = useLiveDoc<{ firstName?: string; displayName?: string }>(doc(db, 'users', uid), [uid])
  const priv = useLiveDoc<{ noteSignature?: string }>(doc(db, 'settings', 'private'), [])

  useEffect(() => {
    let live = true
    emailCall({ meetingId: meeting.id, mode: 'count' })
      .then((r) => live && setCount(r.data.count))
      .catch(() => live && setCount(null))
    return () => {
      live = false
    }
  }, [meeting.id])

  const firstName = me.status === 'ready' && me.data ? firstNameOf(me.data) : firstNameOf({ displayName: fallbackName })
  const signature = priv.status === 'ready' ? priv.data?.noteSignature : undefined
  const preview = useMemo(
    () =>
      meetingMail({ to: '', firstName, meeting, today: todayInSchool(), kind: 'send', note, signature, assets: `${location.origin}/email` }).html,
    [firstName, meeting, note, signature],
  )

  async function run(mode: 'test' | 'send') {
    setBusy(mode)
    setError(undefined)
    setDone(undefined)
    try {
      const r = (await emailCall({ meetingId: meeting.id, mode, note })).data
      if (mode === 'test') setDone('Test sent to your school email. It should land in a minute.')
      else
        setDone(
          `Sent to ${r.count} ${r.count === 1 ? 'person' : 'people'}.` +
            (r.calendar === 'failed' ? ' The calendar invites didn’t go through, so check the shared calendar.' : r.calendar === 'none' ? ' This meeting isn’t on the calendar yet, so no invites went out.' : ' They’re on everyone’s Google Calendar too.'),
        )
      return true
    } catch (e) {
      setError(callError(e, mode === 'test' ? 'The test didn’t send. Try again in a minute.' : 'The emails didn’t send. Try again in a minute.'))
      return false
    } finally {
      setBusy(null)
    }
  }

  return { note, setNote, count, busy, error, done, preview, run }
}

type Props = { meeting: Meeting & { id: string }; uid: string; fallbackName: string; onBack: () => void; onClose: () => void }

export function EmailCrewSheet({ meeting, uid, fallbackName, onBack, onClose }: Props) {
  const e = useEmailCrew(meeting, uid, fallbackName)
  const [confirming, setConfirming] = useState(false)
  const people = e.count === null ? 'the crew' : `${e.count} ${e.count === 1 ? 'person' : 'people'}`

  const footer = confirming ? (
    <>
      <p className="sheet-note">Send this to {people}? Each one also gets the meeting on their Google Calendar.</p>
      {e.error && <p className="error" role="alert">{e.error}</p>}
      <button className="button" disabled={!!e.busy} aria-busy={e.busy === 'send'} onClick={async () => (await e.run('send')) && setConfirming(false)}>
        {e.busy === 'send' ? 'Sending…' : `Send to ${people}`}
      </button>
      <button className="button secondary" disabled={!!e.busy} onClick={() => setConfirming(false)}>
        Not yet
      </button>
    </>
  ) : (
    <>
      {e.error && <p className="error" role="alert">{e.error}</p>}
      <button className="button" disabled={!!e.busy} onClick={() => setConfirming(true)}>
        Send to {people}
      </button>
      <button className="button secondary" disabled={!!e.busy} aria-busy={e.busy === 'test'} onClick={() => e.run('test')}>
        {e.busy === 'test' ? 'Sending…' : 'Send me a test'}
      </button>
      <button className="text-button" disabled={!!e.busy} onClick={onBack}>
        Back to the meeting
      </button>
    </>
  )

  return (
    <Sheet open title="Email the crew" onClose={onClose} busy={!!e.busy} footer={footer}>
      <EmailCrewBody note={e.note} setNote={e.setNote} preview={e.preview} done={e.done} />
    </Sheet>
  )
}

export function EmailCrewBody({ note, setNote, preview, done }: { note: string; setNote: (n: string) => void; preview: string; done?: string }) {
  return (
    <div className="email-crew">
      <label className="field">
        <span className="field-label">
          A note for the crew <span className="optional">Optional</span>
        </span>
        <textarea className="input textarea" maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bring one idea for the winter rally." />
      </label>
      <p className="hint">Everyone gets their own email with their first name. The 7 a.m. reminder on the day repeats your note.</p>
      {done && (
        <p className="success" role="status">
          {done}
        </p>
      )}
      <div className="email-preview">
        <p className="field-label">Preview</p>
        <iframe title="Email preview" sandbox="" srcDoc={preview} className="email-frame" />
      </div>
    </div>
  )
}
