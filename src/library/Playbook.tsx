import { useMemo, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, type Timestamp } from 'firebase/firestore'
import { db } from '../firebase'
import { Sheet } from '../components/Sheet'
import { useLiveQuery } from '../lib/useFirestore'
import { formatDay } from '../lib/dates'
import { useMode } from '../shell/ModeContext'
import { usePeople } from '../events/data'
import { todayInSchool } from '../../shared/milestones'
import { KINDS, LIMITS, buildArchive, kindLabel, searchEntries, type PlayEntry, type PlayKind } from '../playbook/playbookLogic'

type Raw = Omit<PlayEntry, 'createdAtMs' | 'id'> & { createdAt?: Timestamp | null }
type View = PlayKind | 'all' | 'archive'

const ARCHIVE_KIND = { pepRally: 'Pep rally', homeGame: 'Home game', gameDay: 'Game day theme' }

// The club's shared notebook, so ideas stop living on sticky notes and in camera rolls. Anyone in
// the club adds to it. The Archive fills itself from past events and game-day themes.
export function Playbook({ uid }: { uid: string }) {
  const mode = useMode()
  const people = usePeople()
  const live = useLiveQuery<Raw>(collection(db, 'playbook'), [])
  const events = useLiveQuery<{ type: 'pepRally' | 'homeGame'; title: string; date: string; theme?: string; goals?: string[]; demo?: boolean }>(collection(db, 'events'), [])
  const days = useLiveQuery<{ theme?: string; themeNote?: string }>(collection(db, 'sportsDays'), [])
  const [view, setView] = useState<View>('all')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<PlayEntry | 'new' | null>(null)

  const entries = useMemo(
    () => (live.status === 'ready' ? live.data.map((d) => ({ ...d, createdAtMs: d.createdAt ? d.createdAt.toMillis() : null })) : []),
    [live],
  )
  const shown = useMemo(() => (view === 'archive' ? [] : searchEntries(entries, q, view)), [entries, q, view])
  const archive = useMemo(
    () => (view === 'archive' ? buildArchive(events.status === 'ready' ? events.data : [], days.status === 'ready' ? days.data : [], todayInSchool(), q) : []),
    [view, events, days, q],
  )
  const canChange = (e: PlayEntry) => e.createdBy === uid || mode.can('leadCrew')

  if (live.status === 'loading') return null
  if (live.status === 'error') return <p className="error" role="alert">The Playbook didn’t load. Check your connection, then reload.</p>

  return (
    <div className="stack playbook">
      <p className="hint">Every idea, theme, chant and link in one place, kept for next year’s crew.</p>
      <button className="button add-game" onClick={() => setEditing('new')}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        Add to the Playbook
      </button>

      <div className="field">
        <label className="field-label" htmlFor="play-search">Search the Playbook</label>
        <input id="play-search" className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. blackout, chant, glow" autoComplete="off" />
      </div>
      <div className="team-filter" role="group" aria-label="Show">
        {([['all', 'Everything'], ...KINDS.map((k) => [k.key, k.plural]), ['archive', 'Archive']] as [View, string][]).map(([key, label]) => (
          <button key={key} aria-pressed={view === key} className="team-filter-chip" onClick={() => setView(key)}>
            {label}
          </button>
        ))}
      </div>

      {view === 'archive' ? (
        archive.length === 0 ? (
          <div className="empty compact">
            <p className="empty-text">{q ? 'Nothing in the archive matches that search.' : 'Past pep rallies, home games and game-day themes land here on their own, once their date has passed.'}</p>
            {q && (
              <button className="button secondary" onClick={() => setQ('')}>
                Clear the search
              </button>
            )}
          </div>
        ) : (
          archive.map((y) => (
            <section key={y.year} className="play-year" aria-labelledby={`y-${y.year}`}>
              <h2 id={`y-${y.year}`} className="set-heading">
                {y.year} school year
              </h2>
              <ul className="play-list">
                {y.items.map((i) => (
                  <li key={i.key} className={`play-card archive-${i.kind}`}>
                    <p className="play-meta">
                      <span className="play-kind">{ARCHIVE_KIND[i.kind]}</span>
                      <span>{formatDay(i.date)}</span>
                    </p>
                    {i.href ? (
                      <a className="play-title" href={i.href}>
                        {i.title}
                      </a>
                    ) : (
                      <p className="play-title">{i.title}</p>
                    )}
                    {i.detail && <p className="play-details">{i.detail}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )
      ) : shown.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">
            {q || view !== 'all'
              ? 'Nothing here matches. Try another word or show everything.'
              : 'Nothing saved yet. Add the idea on your sticky note, the theme from last week’s meeting or a chant you heard at another school.'}
          </p>
          {(q || view !== 'all') && (
            <button className="button secondary" onClick={() => (setQ(''), setView('all'))}>
              Show everything
            </button>
          )}
        </div>
      ) : (
        <ul className="play-list">
          {shown.map((e) => (
            <li key={e.id} className="play-card">
              <p className="play-meta">
                <span className="play-kind">{kindLabel(e.kind)}</span>
                <span>
                  {people.name(e.createdBy)}
                  {e.createdAtMs ? `, ${formatDay(todayInSchool(new Date(e.createdAtMs)))}` : ''}
                </span>
              </p>
              <p className="play-title">{e.title}</p>
              {e.details && <p className="play-details">{e.details}</p>}
              {e.link && (
                <a className="play-link" href={e.link} target="_blank" rel="noreferrer">
                  {e.link.replace(/^https?:\/\/(www\.)?/, '')}
                </a>
              )}
              {canChange(e) && (
                <button className="text-button play-edit" onClick={() => setEditing(e)} aria-label={`Edit ${e.title}`}>
                  Edit
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <EntrySheet key={editing === 'new' ? 'new' : editing?.id ?? 'none'} entry={editing} uid={uid} onClose={() => setEditing(null)} />
    </div>
  )
}

function EntrySheet({ entry, uid, onClose }: { entry: PlayEntry | 'new' | null; uid: string; onClose: () => void }) {
  const existing = entry && entry !== 'new' ? entry : null
  const [kind, setKind] = useState<PlayKind>(existing?.kind ?? 'idea')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [details, setDetails] = useState(existing?.details ?? '')
  const [link, setLink] = useState(existing?.link ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function save() {
    const t = title.trim()
    const l = link.trim()
    if (!t) return setError('Give it a short title.')
    if (l && !/^https?:\/\/\S+$/.test(l)) return setError('Links start with https://.')
    setBusy(true)
    setError(undefined)
    const body = { kind, title: t.slice(0, LIMITS.title), details: details.trim().slice(0, LIMITS.details), link: l.slice(0, LIMITS.link), updatedAt: serverTimestamp() }
    try {
      if (existing) await updateDoc(doc(db, 'playbook', existing.id), body)
      else await addDoc(collection(db, 'playbook'), { ...body, createdBy: uid, createdAt: serverTimestamp() })
      onClose()
    } catch {
      setError('That didn’t save. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!existing) return
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'playbook', existing.id))
      onClose()
    } catch {
      setError('That didn’t delete. Try again.')
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={entry !== null}
      title={existing ? 'Edit' : 'Add to the Playbook'}
      onClose={onClose}
      busy={busy}
      footer={
        <div className="edit-actions">
          <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : existing ? 'Save changes' : 'Save'}
          </button>
          <button className="button secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      }
    >
      <fieldset className="choices">
        <legend>What is it?</legend>
        <div className="play-kinds">
          {KINDS.map((k) => (
            <label key={k.key} className="chip">
              <input type="radio" name="play-kind" checked={kind === k.key} onChange={() => setKind(k.key)} />
              <span>{k.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="field-label" htmlFor="play-title">Title</label>
        <input id="play-title" className="input" maxLength={LIMITS.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Blackout night vs. Landrum" />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="play-details">Details</label>
        <textarea id="play-details" className="input textarea" rows={5} maxLength={LIMITS.details} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="e.g. Everyone in black, glow sticks at halftime, the student section starts the chant" />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="play-link">Link (optional)</label>
        <input id="play-link" className="input" type="url" inputMode="url" maxLength={LIMITS.link} value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {existing &&
        (confirmDelete ? (
          <div className="confirm-inline" role="group" aria-label="Delete this?">
            <p>Delete this from the Playbook for everyone?</p>
            <div className="edit-actions">
              <button className="button secondary" onClick={() => setConfirmDelete(false)} autoFocus>
                Keep it
              </button>
              <button className="button danger" onClick={remove} disabled={busy}>
                Delete
              </button>
            </div>
          </div>
        ) : (
          <button className="text-button danger" onClick={() => setConfirmDelete(true)}>
            Delete from the Playbook
          </button>
        ))}
    </Sheet>
  )
}
