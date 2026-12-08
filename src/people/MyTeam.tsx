import { useState } from 'react'
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useLiveDoc } from '../lib/useFirestore'
import { TEAMS, type Team } from '../../shared/types'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { TEAM_NOTES } from './teamNotes'

type Request = { to: Team; from: Team }

// Your primary team. You pick it yourself, once. After that, switching is a request that an
// officer or sponsor approves on their My stuff. Officers and sponsors add second teams in Roster.
export function MyTeam({ uid, name, team, teams }: { uid: string; name: string; team: Team | null; teams: Team[] }) {
  const request = useLiveDoc<Request>(doc(db, 'teamRequests', uid), [uid])
  const [choice, setChoice] = useState<Team | null>(null)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const open = request.status === 'ready' ? request.data : null
  const others = teams.filter((t) => t !== team)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(undefined)
    try {
      await fn()
      setChoice(null)
      setAsking(false)
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const join = (t: Team) => run(() => updateDoc(doc(db, 'users', uid), { team: t, teams: [t, ...teams.filter((x) => x !== t)] }))
  const ask = (t: Team) => run(() => setDoc(doc(db, 'teamRequests', uid), { to: t, from: team, name, createdAt: serverTimestamp() }))
  const cancel = () => run(() => deleteDoc(doc(db, 'teamRequests', uid)))

  const picker = (list: Team[], onPick: (t: Team) => void) => (
    <ul className="team-pick">
      {list.map((t) => (
        <li key={t}>
          <button className={`team-pick-button team-${t === 'Production' ? 'production' : t === 'Promo' ? 'promo' : 'gm'}`} onClick={() => onPick(t)} disabled={busy}>
            <strong>{t}</strong>
            <span>{TEAM_NOTES[t]}</span>
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <section className="my-team" aria-labelledby="my-team-title">
      <h3 id="my-team-title" className="field-label">Your team</h3>
      {!team ? (
        <>
          <p className="hint">Pick the team you’ll work with most. You choose once. After that, an officer or sponsor approves a switch.</p>
          {picker(TEAMS, setChoice)}
        </>
      ) : (
        <>
          <p className="my-team-now">
            <strong>{team}</strong>
            {others.length > 0 && <span> · also on {others.join(' and ')}</span>}
          </p>
          {open ? (
            <div className="my-team-request" role="status">
              <p>You asked to switch to {open.to}. An officer or sponsor will approve it.</p>
              <button className="text-button" onClick={cancel} disabled={busy}>
                Cancel request
              </button>
            </div>
          ) : asking ? (
            <>
              <p className="hint">Which team do you want to switch to?</p>
              {picker(TEAMS.filter((t) => t !== team), ask)}
              <button className="text-button" onClick={() => setAsking(false)} disabled={busy}>
                Never mind
              </button>
            </>
          ) : (
            <button className="button secondary" onClick={() => setAsking(true)}>
              Ask to switch teams
            </button>
          )}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <ConfirmSheet
        open={!!choice}
        title={choice ? `Join ${choice}?` : ''}
        confirmLabel={choice ? `Join ${choice}` : 'Join'}
        busy={busy}
        onConfirm={() => choice && join(choice)}
        onCancel={() => setChoice(null)}
      >
        <p>You pick your team once. To switch later, you’ll ask and an officer or sponsor approves it.</p>
      </ConfirmSheet>
    </section>
  )
}
