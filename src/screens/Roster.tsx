import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from 'firebase/auth'
import { collection, doc, onSnapshot, updateDoc, type Timestamp } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../firebase'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { UndoToast } from '../components/UndoToast'
import { formatDay, lastDayOf } from '../lib/dates'
import { ROLE_LABELS, type Role } from '../lib/permissions'
import { useSettings } from '../settings/useSettings'
import { Invites } from '../roster/Invites'
import { NameEditor } from '../roster/NameEditor'

type Team = 'Production' | 'Game Masters' | 'Promo' | null
const TEAMS: Team[] = [null, 'Production', 'Game Masters', 'Promo']
const ROLES: Role[] = ['member', 'officer', 'sponsor', 'viewer']

type Person = {
  uid: string
  displayName: string
  firstName?: string
  lastName?: string
  email: string
  role: Role
  team: Team
  onRoster: boolean
  officerUntil: Timestamp | null
}

const setRoleCall = httpsCallable<{ uid: string; role: Role }, { role: Role; previousRole: Role }>(functions, 'setRole')

function errorText(e: unknown): string {
  const message = (e as { message?: string }).message
  return message && !message.startsWith('internal') ? message : 'That didn’t save. Check your connection and try again.'
}

function roleWord(role: Role) {
  return ROLE_LABELS[role].toLowerCase()
}

// What each role can do, shown in the confirm sheet so a sponsor knows what they're granting.
function roleMeaning(role: Role, yearEnd: string | undefined): string {
  switch (role) {
    case 'sponsor':
      return 'Sponsors can change roles and settings, override the readiness gate, and sign off on events.'
    case 'officer':
      return `Officers can plan and edit every event${yearEnd ? ` until ${formatDay(yearEnd)}` : ''}. After that they act as members until a sponsor makes them an officer again.`
    case 'member':
      return 'Members join the club roster. They see every plan, mark their own tasks done, and answer debriefs.'
    case 'viewer':
      return 'Viewers can see events but don’t take part. They come off the club roster.'
  }
}

function describe(p: Person): string {
  if (p.role === 'officer' && p.officerUntil) {
    const ms = p.officerUntil.toMillis()
    if (ms <= Date.now()) return 'Officer term ended. Acts as a member'
    return `Officer until ${lastDayOf(ms)}`
  }
  return ROLE_LABELS[p.role]
}

export function Roster({ me }: { me: User }) {
  const settings = useSettings()
  const yearEnd = settings.status === 'ready' ? settings.settings.schoolYearEnd : undefined
  const [people, setPeople] = useState<Person[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [pending, setPending] = useState<{ person: Person; role: Role } | null>(null)
  const [saving, setSaving] = useState(false)
  const [sheetError, setSheetError] = useState<string>()
  const [toast, setToast] = useState<{ person: Person; previousRole: Role; role: Role } | null>(null)
  const [undoing, setUndoing] = useState(false)
  const [rowError, setRowError] = useState<{ uid: string; text: string } | null>(null)

  useEffect(
    () =>
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const list = snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as Person)
          list.sort((a, b) => a.displayName.localeCompare(b.displayName))
          setPeople(list)
        },
        () => setLoadError(true),
      ),
    [],
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = people ?? []
    return q ? list.filter((p) => p.displayName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)) : list
  }, [people, query])
  const club = shown.filter((p) => p.onRoster || p.role === 'sponsor')
  const others = shown.filter((p) => !(p.onRoster || p.role === 'sponsor'))

  async function confirmRole() {
    if (!pending) return
    setSaving(true)
    setSheetError(undefined)
    try {
      const { data } = await setRoleCall({ uid: pending.person.uid, role: pending.role })
      setToast({ person: pending.person, previousRole: data.previousRole, role: data.role })
      setPending(null)
    } catch (e) {
      setSheetError(errorText(e))
    } finally {
      setSaving(false)
    }
  }

  async function undo() {
    if (!toast) return
    setUndoing(true)
    try {
      await setRoleCall({ uid: toast.person.uid, role: toast.previousRole })
    } catch (e) {
      setRowError({ uid: toast.person.uid, text: errorText(e) })
    } finally {
      setUndoing(false)
      setToast(null)
    }
  }

  async function setTeam(p: Person, team: Team) {
    setRowError(null)
    try {
      await updateDoc(doc(db, 'users', p.uid), { team })
    } catch (e) {
      setRowError({ uid: p.uid, text: errorText(e) })
    }
  }

  const closeToast = useCallback(() => setToast(null), [])

  if (loadError) {
    return (
      <p className="error" role="alert">
        The roster didn’t load. Check your connection, then reload.
      </p>
    )
  }
  if (!people) return null

  function card(p: Person) {
    const isOpen = open === p.uid
    const isMe = p.uid === me.uid
    return (
      <li key={p.uid} className="person">
        <button
          className="person-head"
          aria-expanded={isOpen}
          aria-controls={`person-${p.uid}`}
          onClick={() => setOpen(isOpen ? null : p.uid)}
        >
          <span className="person-name">
            {p.displayName}
            {isMe && <span className="you"> (you)</span>}
          </span>
          <span className="person-meta">
            {describe(p)}
            {p.onRoster && p.team ? ` · ${p.team}` : ''}
          </span>
        </button>

        {isOpen && (
          <div className="person-edit" id={`person-${p.uid}`}>
            <NameEditor key={`${p.uid}-${p.displayName}`} uid={p.uid} firstName={p.firstName} lastName={p.lastName} displayName={p.displayName} email={p.email} />

            <fieldset className="choices" disabled={isMe}>
              <legend>Role</legend>
              <div className="chips">
                {ROLES.map((r) => (
                  <label key={r} className="chip">
                    <input
                      type="radio"
                      name={`role-${p.uid}`}
                      checked={p.role === r}
                      onChange={() => {
                        setSheetError(undefined)
                        setPending({ person: p, role: r })
                      }}
                    />
                    <span>{ROLE_LABELS[r]}</span>
                  </label>
                ))}
              </div>
              {isMe && <p className="hint">Another sponsor has to change your role.</p>}
              {p.role === 'officer' && p.officerUntil && p.officerUntil.toMillis() <= Date.now() && (
                <button className="text-button" onClick={() => setPending({ person: p, role: 'officer' })}>
                  Carry over as officer
                </button>
              )}
            </fieldset>

            {p.onRoster && (
              <fieldset className="choices">
                <legend>Team</legend>
                <div className="chips">
                  {TEAMS.map((t) => (
                    <label key={t ?? 'none'} className="chip">
                      <input type="radio" name={`team-${p.uid}`} checked={p.team === t} onChange={() => setTeam(p, t)} />
                      <span>{t ?? 'No team'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {rowError?.uid === p.uid && (
              <p className="error" role="alert">
                {rowError.text}
              </p>
            )}
          </div>
        )}
      </li>
    )
  }

  return (
    <div className="stack roster">
      <label className="field">
        <span className="field-label">Find a person</span>
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name or email"
          autoComplete="off"
        />
      </label>

      {people.length <= 1 && (
        <section className="empty">
          <h2 className="empty-title">Only you so far</h2>
          <p className="empty-text">
            Everyone who signs in with a school account shows up here as a viewer. Invite club members by email below,
            and they join as Members the first time they sign in.
          </p>
        </section>
      )}

      {club.length > 0 && (
        <section aria-labelledby="club-heading" className="group">
          <h2 id="club-heading" className="group-title">
            Club <span className="count">{club.length}</span>
          </h2>
          <ul className="people">{club.map(card)}</ul>
        </section>
      )}

      {!query && settings.status === 'ready' && (
        <Invites
          domain={settings.settings.schoolDomain}
          uid={me.uid}
          signedIn={new Map((people ?? []).map((p) => [p.email.toLowerCase(), p.uid]))}
        />
      )}

      {others.length > 0 && (
        <section aria-labelledby="others-heading" className="group">
          <h2 id="others-heading" className="group-title">
            Everyone else who signed in <span className="count">{others.length}</span>
          </h2>
          <ul className="people">{others.map(card)}</ul>
        </section>
      )}

      {query && shown.length === 0 && <p className="empty-text">No one matches “{query}”.</p>}

      <ConfirmSheet
        open={pending !== null}
        title={pending ? `Change ${pending.person.displayName} to ${roleWord(pending.role)}?` : ''}
        confirmLabel={pending ? `Change to ${roleWord(pending.role)}` : ''}
        busy={saving}
        error={sheetError}
        onConfirm={confirmRole}
        onCancel={() => setPending(null)}
      >
        {pending && <p>{roleMeaning(pending.role, yearEnd)}</p>}
      </ConfirmSheet>

      {toast && (
        <UndoToast
          message={`${toast.person.displayName} is now ${toast.role === 'officer' ? 'an' : 'a'} ${roleWord(toast.role)}.`}
          onUndo={undo}
          onDone={closeToast}
          busy={undoing}
        />
      )}
    </div>
  )
}
