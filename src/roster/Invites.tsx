import { useState } from 'react'
import { collection, deleteDoc, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { parseInvites } from '../../shared/invites'

type InviteDoc = { email: string; name: string }

// Club members who haven't signed in yet. Each becomes a Member the first time they sign in
// with that school email. Sponsors only: the rules refuse everyone else.
export function Invites({ domain, uid, signedIn }: { domain: string; uid: string; signedIn: Map<string, string> }) {
  const invites = useLiveQuery<InviteDoc>(collection(db, 'invites'), [])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string>()
  const [error, setError] = useState<string>()
  const list = invites.status === 'ready' ? [...invites.data].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)) : []

  async function add() {
    const { invites: found, rejected } = parseInvites(text, domain)
    // Someone who already signed in doesn't need an invite: their role is changed below.
    const already = found.filter((i) => signedIn.has(i.email))
    const fresh = found.filter((i) => !signedIn.has(i.email))
    setBusy(true)
    setError(undefined)
    try {
      const batch = writeBatch(db)
      for (const i of fresh) batch.set(doc(db, 'invites', i.email), { email: i.email, name: i.name.slice(0, 80), role: 'member', invitedBy: uid, invitedAt: serverTimestamp() })
      if (fresh.length) await batch.commit()
      setText('')
      setNote(
        [
          fresh.length ? `Invited ${fresh.length}.` : '',
          already.length ? `${already.length} already signed in, so change their role in the list below.` : '',
          rejected.length ? `Skipped ${rejected.length} that aren’t ${domain} emails.` : '',
        ]
          .filter(Boolean)
          .join(' ') || 'No emails found.',
      )
    } catch {
      setError('The invites didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="invites-heading" className="group">
      <h2 id="invites-heading" className="group-title">
        Invited, not signed in yet <span className="count">{list.length}</span>
      </h2>
      {list.length > 0 && (
        <ul className="invite-list">
          {list.map((i) => (
            <li key={i.id}>
              <span className="invite-who">
                <span>{i.name || i.email}</span>
                {i.name && <span className="muted">{i.email}</span>}
              </span>
              <button className="text-button small danger" onClick={() => deleteDoc(doc(db, 'invites', i.id))} aria-label={`Remove the invite for ${i.name || i.email}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <details className="more" open={list.length === 0}>
        <summary>Invite club members</summary>
        <label className="field">
          <span className="field-label">School emails</span>
          <textarea className="input textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder={`name@${domain}, one or many`} />
        </label>
        <p className="hint">Each person becomes a Member the first time they sign in. Paste straight from an email’s To line if you like.</p>
        {note && <p className="hint" role="status">{note}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button secondary" onClick={add} disabled={busy || !text.trim()} aria-busy={busy}>
          {busy ? 'Inviting…' : 'Invite'}
        </button>
      </details>
    </section>
  )
}
