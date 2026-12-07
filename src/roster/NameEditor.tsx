import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { joinName, namesOf } from './names'

// A sponsor sets the name the club sees. The email is the person's Google sign-in.
export function NameEditor({ uid, firstName, lastName, displayName, email }: { uid: string; firstName?: string; lastName?: string; displayName: string; email: string }) {
  const start = namesOf({ firstName, lastName, displayName })
  const [first, setFirst] = useState(start.first)
  const [last, setLast] = useState(start.last)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const changed = first.trim() !== start.first || last.trim() !== start.last

  async function save() {
    if (!first.trim()) return setMsg({ ok: false, text: 'Add a first name.' })
    setBusy(true)
    setMsg(undefined)
    try {
      await updateDoc(doc(db, 'users', uid), { firstName: first.trim(), lastName: last.trim(), displayName: joinName(first, last) })
      setMsg({ ok: true, text: 'Name saved.' })
    } catch {
      setMsg({ ok: false, text: 'The name didn’t save. Check your connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="name-editor">
      <div className="field-row">
        <label className="field">
          <span className="field-label">First name</span>
          <input className="input" value={first} maxLength={40} onChange={(e) => setFirst(e.target.value)} autoComplete="off" />
        </label>
        <label className="field">
          <span className="field-label">Last name</span>
          <input className="input" value={last} maxLength={40} onChange={(e) => setLast(e.target.value)} autoComplete="off" />
        </label>
      </div>
      {changed && (
        <button className="button secondary" onClick={save} disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : 'Save name'}
        </button>
      )}
      {msg && <p className={msg.ok ? 'hint' : 'error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      <div className="field">
        <span className="field-label">Email</span>
        <p className="person-email">{email}</p>
        <p className="hint">Their school Google sign-in. It can’t be changed here.</p>
      </div>
    </div>
  )
}
