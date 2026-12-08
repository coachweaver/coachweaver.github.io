import { useState } from 'react'
import { deleteField, doc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'

// A sponsor gives someone a club title, like President or Hype captain. Shown in Who's Who.
export function TitleEditor({ uid, title }: { uid: string; title: string }) {
  const [value, setValue] = useState(title)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>()
  const changed = value.trim() !== title

  async function save() {
    setBusy(true)
    setMsg(undefined)
    try {
      await updateDoc(doc(db, 'users', uid), { title: value.trim() ? value.trim() : deleteField() })
      setMsg({ ok: true, text: 'Title saved.' })
    } catch {
      setMsg({ ok: false, text: 'The title didn’t save. Check your connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={`title-${uid}`}>
        Club title <span className="optional">Optional</span>
      </label>
      <input id={`title-${uid}`} className="input" value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} placeholder="e.g. President" autoComplete="off" />
      {changed && (
        <button className="button secondary" onClick={save} disabled={busy} aria-busy={busy}>
          {busy ? 'Saving…' : 'Save title'}
        </button>
      )}
      {msg && <p className={msg.ok ? 'hint' : 'error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    </div>
  )
}
