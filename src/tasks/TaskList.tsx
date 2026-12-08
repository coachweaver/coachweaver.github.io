import { useState } from 'react'
import type { Person, Task } from '../events/data'
import { useMode } from '../shell/ModeContext'
import { addDays, todayInSchool } from '../../shared/milestones'
import { teamsOf, type PlanEvent, type Segment } from '../../shared/types'
import { TaskRow } from './TaskRow'
import { TaskSheet } from './TaskSheet'
import { canTick, sortTasks } from './taskLogic'

export function TaskList({
  event,
  tasks,
  segments,
  people,
  name,
  uid,
}: {
  event: PlanEvent & { id: string }
  tasks: (Task & { id: string })[]
  segments: (Segment & { id: string })[]
  people: Person[]
  name: (uid?: string | null) => string
  uid: string
}) {
  const mode = useMode()
  const isEditor = mode.can('editPlan')
  const isMember = mode.can('markOwnTaskDone')
  const myTeams = teamsOf(people.find((p) => p.id === uid))
  const today = todayInSchool()
  const [editing, setEditing] = useState<(Task & { id: string }) | 'new' | null>(null)
  const segTitle = new Map(segments.map((s) => [s.id, s.title || 'Untitled segment']))
  const segType = new Map(segments.map((s) => [s.id, s.type]))
  const sorted = sortTasks(tasks, today)
  const open = sorted.filter((t) => !t.done)
  const done = sorted.filter((t) => t.done)

  const row = (t: Task & { id: string }) => (
    <TaskRow
      key={t.id}
      task={t}
      eventId={event.id}
      today={today}
      uid={uid}
      canTick={canTick(t, uid, myTeams, isEditor, isMember)}
      who={t.ownerTeam ? `${t.ownerTeam} team` : name(t.ownerUid)}
      context={t.segmentId ? segTitle.get(t.segmentId) : undefined}
      contextType={t.segmentId ? segType.get(t.segmentId) : undefined}
      team={t.ownerTeam ? `${t.ownerTeam}` : null}
      onEdit={isEditor ? () => setEditing(t) : undefined}
    />
  )

  return (
    <section className="segments" aria-labelledby="tasks-heading">
      <div className="section-head">
        <h2 id="tasks-heading" className="section-title">
          Tasks
        </h2>
        {isEditor && tasks.length > 0 && (
          <button className="text-button" onClick={() => setEditing('new')}>
            Add a task
          </button>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="empty compact">
          <p className="empty-text">
            {isEditor
              ? 'Tasks are the prep work before the day: posters, supplies, practice. Give each one an owner and a due date so nothing waits for the night before.'
              : 'No tasks for this event yet.'}
          </p>
          {isEditor && (
            <button className="button" onClick={() => setEditing('new')}>
              Add the first task
            </button>
          )}
        </div>
      ) : (
        <>
          {open.length > 0 ? <ul className="task-list">{open.map(row)}</ul> : <p className="hint">Every task is done.</p>}
          {done.length > 0 && (
            <details className="more">
              <summary>Done ({done.length})</summary>
              <ul className="task-list">{done.map(row)}</ul>
            </details>
          )}
        </>
      )}

      {isEditor && (
        <TaskSheet
          open={editing !== null}
          eventId={event.id}
          task={editing && editing !== 'new' ? editing : undefined}
          segments={segments}
          people={people}
          uid={uid}
          maxDate={addDays(event.date, 0)}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  )
}
