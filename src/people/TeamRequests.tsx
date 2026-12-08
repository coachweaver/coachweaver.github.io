import { useState } from 'react'
import { collection, doc, writeBatch, deleteDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveQuery } from '../lib/useFirestore'
import { usePeople } from '../events/data'
import { teamsOf, type Team } from '../../shared/types'

type Raw = { to: Team; from: Team; name: string }

// Officers and sponsors: members asking to switch their primary team. Approve moves them (their
// old team drops off, any second teams stay), Decline just clears the request.
export function TeamRequests() {
  const live = useLiveQuery<Raw>(collection(db, 'teamRequests'), [])
  const people = usePeople()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string>()
  if (live.status !== 'ready' || live.data.length === 0) return null

  async function decide(r: Raw & { id: string }, approve: boolean) {
    setBusy(r.id)
    setError(undefined)
    try {
      if (approve) {
        const person = people.list.find((p) => p.id === r.id)
        const rest = teamsOf(person).filter((t) => t !== r.from && t !== r.to)
        const batch = writeBatch(db)
        batch.update(doc(db, 'users', r.id), { team: r.to, teams: [r.to, ...rest].slice(0, 3) })
        batch.delete(doc(db, 'teamRequests', r.id))
        await batch.commit()
      } else {
        await deleteDoc(doc(db, 'teamRequests', r.id))
      }
    } catch {
      setError('That didn’t save. They may not be on the roster yet. Add them in Roster, then try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card team-requests" aria-labelledby="team-req-title">
      <h2 id="team-req-title" className="card-title">
        Team switch requests
      </h2>
      <ul className="team-req-list">
        {live.data.map((r) => (
          <li key={r.id} className="team-req">
            <p>
              <strong>{people.list.find((p) => p.id === r.id)?.displayName ?? r.name}</strong> wants to move from {r.from} to <strong>{r.to}</strong>.
            </p>
            <div className="team-req-actions">
              <button className="button" onClick={() => decide(r, true)} disabled={busy === r.id} aria-busy={busy === r.id}>
                Approve
              </button>
              <button className="button secondary" onClick={() => decide(r, false)} disabled={busy === r.id}>
                Decline
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
