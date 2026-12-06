import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { OwnerPicker } from '../components/OwnerPicker'
import { Sheet } from '../components/Sheet'
import type { Person, Task } from '../events/data'
import type { Segment } from '../../shared/types'
import { SIZE_LABELS, TEAMS, checkTask, taskDoc, type TaskDraft } from './taskLogic'

const EMPTY: TaskDraft = { title: '', ownerUid: '', ownerTeam: '', dueAt: '', size: '', segmentId: '' }

// Add or edit one task. A task belongs to one person or one team.
export function TaskSheet({
  open,
  eventId,
  task,
  segments,
  people,
  uid,
  maxDate,
  onClose,
}: {
  open: boolean
  eventId: string
  task?: Task & { id: string }
  segments: (Segment & { id: string })[]
  people: Person[]
  uid: string
  maxDate: string
  onClose: () => void
}) {
  const [d, setD] = useState<TaskDraft>(EMPTY)
  const [ownerKind, setOwnerKind] = useState<'person' | 'team'>('person')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!open) return
    setTried(false)
    setError(undefined)
    if (task) {
      setD({ title: task.title, ownerUid: task.ownerUid ?? '', ownerTeam: task.ownerTeam ?? '', dueAt: task.dueAt ?? '', size: task.size, segmentId: task.segmentId ?? '' })
      setOwnerKind(task.ownerTeam ? 'team' : 'person')
    } else {
      setD(EMPTY)
      setOwnerKind('person')
    }
  }, [open, task])

  const problems = checkTask(ownerKind === 'person' ? { ...d, ownerTeam: '' } : { ...d, ownerUid: '' })

  async function save() {
    setTried(true)
    if (problems.length) return
    setBusy(true)
    setError(undefined)
    const body = taskDoc(ownerKind === 'person' ? { ...d, ownerTeam: '' } : { ...d, ownerUid: '' })
    try {
      if (task) await updateDoc(doc(db, 'events', eventId, 'tasks', task.id), body)
      else await addDoc(collection(db, 'events', eventId, 'tasks'), { ...body, done: false, doneBy: null, doneAt: null, createdBy: uid, createdAt: serverTimestamp() })
      onClose()
    } catch {
      setError('The task didn’t save. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!task) return
    setBusy(true)
    try {
      await deleteDoc(doc(db, 'events', eventId, 'tasks', task.id))
      onClose()
    } catch {
      setError('The task wasn’t deleted. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      title={task ? 'Edit task' : 'Add a task'}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {tried && problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button" onClick={save} disabled={busy} aria-busy={busy}>
            {busy ? 'Saving…' : task ? 'Save task' : 'Add task'}
          </button>
          {task && (
            <button className="text-button danger" onClick={remove} disabled={busy}>
              Delete task
            </button>
          )}
        </>
      }
    >
      <div className="field">
        <label className="field-label" htmlFor="task-title">What needs doing</label>
        <input id="task-title" className="input" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder="Make 4 posters for the hallway" autoComplete="off" />
      </div>

      <fieldset className="choices">
        <legend>Who owns it</legend>
        <div className="chips two">
          <label className="chip">
            <input type="radio" name="owner-kind" checked={ownerKind === 'person'} onChange={() => setOwnerKind('person')} />
            <span>A person</span>
          </label>
          <label className="chip">
            <input type="radio" name="owner-kind" checked={ownerKind === 'team'} onChange={() => setOwnerKind('team')} />
            <span>A team</span>
          </label>
        </div>
      </fieldset>
      {ownerKind === 'person' ? (
        <OwnerPicker id="task-owner" label="Person" value={d.ownerUid} onChange={(ownerUid) => setD({ ...d, ownerUid })} people={people} />
      ) : (
        <fieldset className="choices">
          <legend>Team</legend>
          <div className="chips" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            {TEAMS.map((t) => (
              <label key={t} className="chip">
                <input type="radio" name="owner-team" checked={d.ownerTeam === t} onChange={() => setD({ ...d, ownerTeam: t })} />
                <span>{t}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="field">
        <label className="field-label" htmlFor="task-due">Due</label>
        <input id="task-due" className="input" type="date" max={maxDate} value={d.dueAt} onChange={(e) => setD({ ...d, dueAt: e.target.value })} />
      </div>

      <fieldset className="choices">
        <legend>Size</legend>
        <div className="chips" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {(Object.keys(SIZE_LABELS) as Task['size'][]).map((s) => (
            <label key={s} className="chip">
              <input type="radio" name="task-size" checked={d.size === s} onChange={() => setD({ ...d, size: s })} />
              <span>{SIZE_LABELS[s]}</span>
            </label>
          ))}
        </div>
        <p className="hint">Small is under an hour. Large takes more than one sitting.</p>
      </fieldset>

      {segments.length > 0 && (
        <div className="field">
          <label className="field-label" htmlFor="task-seg">For segment (optional)</label>
          <select id="task-seg" className="input" value={d.segmentId} onChange={(e) => setD({ ...d, segmentId: e.target.value })}>
            <option value="">Whole event</option>
            {segments.map((s, i) => (
              <option key={s.id} value={s.id}>
                {i + 1}. {s.title || 'Untitled segment'}
              </option>
            ))}
          </select>
        </div>
      )}
    </Sheet>
  )
}
