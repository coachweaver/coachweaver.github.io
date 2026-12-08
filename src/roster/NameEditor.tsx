import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { namesOf, shownName } from './names'

// A sponsor sets the name the club sees. Sponsors can also be shown by another name ("Coach
// Weaver"), which the club sees in place of first and last. The email is the Google sign-in.
export function NameEditor({ uid, firstName, lastName, shownAs: startShown = '', isSponsor, displayName, email }: { uid: string; firstName?: string; lastName?: string; shownAs?: string; isSponsor: boolean; displayName: string; email: string }) {
  const start = namesOf({ firstName, lastName, displayName })
  const [first, setFirst] = useState(start.first)
  const [last, setLast] = useState(start.last)
  const [shown, setShown] = useState(startShown)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const changed = first.trim() !== start.first || last.trim() !== start.last || shown.trim() !== startShown

  async function save() {
    if (!first.trim()) return setMsg({ ok: false, text: 'Add a first name.' })
    setBusy(true)
    setMsg(undefined)
    try {
      const s = isSponsor ? shown.trim() : ''
      await updateDoc(doc(db, 'users', uid), { firstName: first.trim(), lastName: last.trim(), shownAs: s, displayName: shownName(first, last, s) })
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
      {isSponsor && (
        <label className="field">
          <span className="field-label">Shown as (optional)</span>
          <input className="input" value={shown} maxLength={40} onChange={(e) => setShown(e.target.value)} autoComplete="off" placeholder="e.g. Coach Weaver" />
          <span className="hint">What the crew sees, and what Kevin and emails call them. Leave it empty to use the first and last name.</span>
        </label>
      )}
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
