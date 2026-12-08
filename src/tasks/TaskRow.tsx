import { useState } from 'react'
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '../firebase'
import type { Task } from '../events/data'
import type { SegmentType } from '../../shared/types'
import { TypeIcon } from '../segments/TypeIcon'

// Each crew team has its own accent, the same everywhere it shows.
export const TEAM_CLASS: Record<string, string> = { Production: 'team-production', 'Game Masters': 'team-gm', Promo: 'team-promo' }
import { shortDate } from '../lib/dates'
import { taskState } from './taskLogic'

const STATE_TEXT = { overdue: 'Overdue', due: 'Due', later: '', noDate: '', done: 'Done' } as const

// One task line: tick box (when allowed), title, who, when. Used on the event page and in My stuff.
export function TaskRow({
  task,
  eventId,
  today,
  uid,
  canTick,
  who,
  context,
  contextType,
  team,
  onEdit,
}: {
  task: Task & { id: string }
  eventId: string
  today: string
  uid: string
  canTick: boolean
  who: string
  context?: string
  contextType?: SegmentType
  team?: string | null
  onEdit?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const state = taskState(task, today)

  async function toggle(done: boolean) {
    setBusy(true)
    setError(false)
    try {
      await updateDoc(doc(db, 'events', eventId, 'tasks', task.id), done ? { done: true, doneBy: uid, doneAt: serverTimestamp() } : { done: false, doneBy: null, doneAt: null })
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const facts = [contextType ? null : context, team ? null : who, task.dueAt ? `Due ${shortDate(task.dueAt)}` : 'No due date', task.size].filter(Boolean).join(' · ')
  const label = STATE_TEXT[state]
  return (
    <li className={`task-row task-${state}`}>
      {canTick ? (
        <label className="task-check">
          <input type="checkbox" checked={task.done} disabled={busy} onChange={(e) => toggle(e.target.checked)} />
          <span className="visually-hidden">{task.done ? `Mark ${task.title} not done` : `Mark ${task.title} done`}</span>
        </label>
      ) : (
        <span className="task-check" aria-hidden="true">
          <span className={task.done ? 'task-dot done' : 'task-dot'} />
        </span>
      )}
      <span className="task-main">
        {onEdit ? (
          <button className="task-title link" onClick={onEdit}>
            {task.title}
          </button>
        ) : (
          <span className="task-title">{task.title}</span>
        )}
        <span className="task-meta">
          {contextType && context && (
            <span className={`type-tag t-${contextType}`}>
              <TypeIcon type={contextType} size={14} />
              {context}
            </span>
          )}
          {team && <span className={`team-tag ${TEAM_CLASS[team] ?? ''}`}>{team}</span>}
          <span>{facts}</span>
        </span>
        {error && <span className="error">That didn’t save. Try again.</span>}
      </span>
      {label && state !== 'done' && <span className={`status ${state === 'overdue' ? 'status-bad' : 'status-warn'}`}>{label}</span>}
    </li>
  )
}
