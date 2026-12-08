import { useState } from 'react'
import { collection, deleteDoc, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { parseInvites } from '../../shared/invites'
import { Sheet } from '../components/Sheet'
import { namesOf, shownName, splitName } from './names'

type InviteDoc = { email: string; name?: string; firstName?: string; lastName?: string; shownAs?: string; role?: 'member' | 'officer' | 'sponsor' }
type InviteRole = 'member' | 'officer' | 'sponsor'
type Row = InviteDoc & { id: string }
const label = (i: InviteDoc) => shownName(namesOf(i).first, namesOf(i).last, i.shownAs) || i.email

// Club members who haven't signed in yet. Each becomes a Member the first time they sign in
// with that school email. Sponsors only: the rules refuse everyone else.
export function Invites({ domain, uid, signedIn }: { domain: string; uid: string; signedIn: Map<string, string> }) {
  const invites = useLiveQuery<InviteDoc>(collection(db, 'invites'), [])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string>()
  const [error, setError] = useState<string>()
  const list = invites.status === 'ready' ? [...invites.data].sort((a, b) => label(a).localeCompare(label(b))) : []
  const [editing, setEditing] = useState<Row | null>(null)

  async function add() {
    const { invites: found, rejected } = parseInvites(text, domain)
    // Someone who already signed in doesn't need an invite: their role is changed below.
    const already = found.filter((i) => signedIn.has(i.email))
    const fresh = found.filter((i) => !signedIn.has(i.email))
    setBusy(true)
    setError(undefined)
    try {
      const batch = writeBatch(db)
      for (const i of fresh) {
        const n = splitName(i.name)
        batch.set(doc(db, 'invites', i.email), { email: i.email, firstName: n.first.slice(0, 40), lastName: n.last.slice(0, 40), role: 'member', invitedBy: uid, invitedAt: serverTimestamp() })
      }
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
              <button className="invite-row" onClick={() => setEditing(i)} aria-label={`Edit the invite for ${label(i)}`}>
                <span className="invite-who">
                  <span>
                    {label(i)}
                    {i.role === 'officer' && <span className="muted"> · Officer</span>}
                    {i.role === 'sponsor' && <span className="muted"> · Sponsor</span>}
                  </span>
                  {label(i) !== i.email && <span className="muted">{i.email}</span>}
                </span>
                <span className="invite-edit" aria-hidden="true">Edit</span>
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
        <p className="hint">Each person becomes a Member the first time they sign in. Tap an invite to fix a name or email, or to make someone an officer.</p>
        {note && <p className="hint" role="status">{note}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button secondary" onClick={add} disabled={busy || !text.trim()} aria-busy={busy}>
          {busy ? 'Inviting…' : 'Invite'}
        </button>
      </details>
      <InviteSheet invite={editing} domain={domain} uid={uid} taken={(e) => signedIn.has(e) || list.some((x) => x.id === e && x.id !== editing?.id)} onClose={() => setEditing(null)} />
    </section>
  )
}

// One invite: name, email and the role they start with.
function InviteSheet({ invite, domain, uid, taken, onClose }: { invite: Row | null; domain: string; uid: string; taken: (email: string) => boolean; onClose: () => void }) {
  const start = invite ? namesOf(invite) : { first: '', last: '' }
  const [key, setKey] = useState<string | null>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InviteRole>('member')
  const [shown, setShown] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // Load the invite into the form each time a different one opens.
  if (invite && key !== invite.id) {
    setKey(invite.id)
    setFirst(start.first)
    setLast(start.last)
    setEmail(invite.email)
    setRole(invite.role === 'officer' || invite.role === 'sponsor' ? invite.role : 'member')
    setShown(invite.shownAs ?? '')
    setError(undefined)
  }
  if (!invite && key !== null) setKey(null)

  async function save() {
    if (!invite) return
    const e = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+$/.test(e) || e.split('@')[1] !== domain.toLowerCase()) return setError(`Use a ${domain} email.`)
    if (e !== invite.id && taken(e)) return setError('That email is already invited or signed in.')
    setBusy(true)
    setError(undefined)
    try {
      const batch = writeBatch(db)
      const s = role === 'sponsor' ? shown.trim().slice(0, 40) : ''
      batch.set(doc(db, 'invites', e), { email: e, firstName: first.trim().slice(0, 40), lastName: last.trim().slice(0, 40), ...(s ? { shownAs: s } : {}), role, invitedBy: uid, invitedAt: serverTimestamp() })
      // A changed email is a new key: move the invite.
      if (e !== invite.id) batch.delete(doc(db, 'invites', invite.id))
      await batch.commit()
      onClose()
    } catch {
      setError('The invite didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!invite) return
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'invites', invite.id))
      onClose()
    } catch {
      setError('The invite wasn’t removed. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={!!invite}
      title="Edit invite"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : 'Save invite'}
          </button>
          <button className="text-button danger" onClick={remove} disabled={busy}>
            Remove invite
          </button>
        </>
      }
    >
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
      <label className="field">
        <span className="field-label">School email</span>
        <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
      </label>
      <fieldset className="choices">
        <legend>Starts as</legend>
        <div className="chips three">
          {(['member', 'officer', 'sponsor'] as const).map((r) => (
            <label key={r} className="chip">
              <input type="radio" name="invite-role" checked={role === r} onChange={() => setRole(r)} />
              <span>{r === 'member' ? 'Member' : r === 'officer' ? 'Officer' : 'Sponsor'}</span>
            </label>
          ))}
        </div>
        <p className="hint">
          {role === 'sponsor'
            ? 'Sponsors change roles and settings, override the readiness gate and sign off on events.'
            : role === 'officer'
              ? 'Officers plan and edit events. The role lasts through the last day of school.'
              : 'Members see every plan and tick off their own tasks.'}
        </p>
      </fieldset>
      {role === 'sponsor' && (
        <label className="field">
          <span className="field-label">Shown as (optional)</span>
          <input className="input" value={shown} maxLength={40} onChange={(e) => setShown(e.target.value)} autoComplete="off" placeholder="e.g. Ms. Meyers" />
          <span className="hint">What the crew sees, and what Kevin and emails call them. Leave it empty to use the first and last name.</span>
        </label>
      )}
    </Sheet>
  )
}
