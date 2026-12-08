import type { User } from 'firebase/auth'
import { useAcrossEvents, useEvents, usePeople, type Task } from '../events/data'
import { daysAwayText, shortDate } from '../lib/dates'
import { useMode } from '../shell/ModeContext'
import { TaskRow } from '../tasks/TaskRow'
import { canTick, sortTasks, taskState } from '../tasks/taskLogic'
import { daysBetween, todayInSchool } from '../../shared/milestones'
import { teamsOf, type Segment } from '../../shared/types'
import { StatusChip } from '../events/StatusChip'
import { TYPE_LABELS } from '../segments/segmentWrites'
import { TypeTag } from '../segments/TypeIcon'
import { FeedbackButton } from '../feedback/FeedbackButton'
import { FeedbackList } from '../feedback/FeedbackList'
import { TeamRequests } from '../people/TeamRequests'

// Everything with your name on it, across every upcoming event: your tasks, your team's
// tasks, and the segments you own. Past events drop off.
export function MyStuff({ user }: { user: User }) {
  const mode = useMode()
  const people = usePeople()
  const events = useEvents()
  const me = people.list.find((p) => p.id === user.uid)
  const myTeams = teamsOf(me)
  const team = myTeams.length ? myTeams.join(', ') : null
  const mine = useAcrossEvents<Task>('tasks', 'ownerUid', user.uid)
  const teamTasks = useAcrossEvents<Task>('tasks', 'ownerTeam', myTeams)
  const segs = useAcrossEvents<Segment>('segments', 'ownerUid', user.uid)
  const today = todayInSchool()

  if (!mine || !teamTasks || !segs || events.status !== 'ready') return null
  const byId = new Map(events.data.map((e) => [e.id, e]))
  const upcoming = (eventId: string) => {
    const e = byId.get(eventId)
    return !!e && e.status !== 'Done' && daysBetween(today, e.date) >= 0
  }

  const tasks = sortTasks([...mine, ...teamTasks].filter((t) => upcoming(t.eventId)), today)
  const groups = [
    { key: 'now', title: 'Overdue and due soon', items: tasks.filter((t) => ['overdue', 'due'].includes(taskState(t, today))) },
    { key: 'later', title: 'Later', items: tasks.filter((t) => ['later', 'noDate'].includes(taskState(t, today))) },
  ]
  const done = tasks.filter((t) => t.done)
  const mySegs = segs.filter((s) => upcoming(s.eventId)).sort((a, b) => (byId.get(a.eventId)!.date).localeCompare(byId.get(b.eventId)!.date) || a.order - b.order)
  const isEditor = mode.can('editPlan')
  const isMember = mode.can('markOwnTaskDone')

  const open = tasks.filter((t) => !t.done)
  const overdue = open.filter((t) => taskState(t, today) === 'overdue').length
  const nextEvent = events.data
    .filter((e) => e.status !== 'Done' && daysBetween(today, e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const caughtUp = open.length === 0 && mySegs.length === 0

  // Never a blank page: either how much is open, or that you're caught up, then what's next.
  const header = (
    <section className={`my-head${caughtUp ? ' clear' : ''}`} aria-labelledby="my-head-title">
      {caughtUp ? (
        <>
          <span className="my-head-check" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h2 id="my-head-title" className="my-head-title">
            You’re all caught up
          </h2>
          <p className="my-head-text">
            {done.length > 0
              ? `You finished ${done.length} ${done.length === 1 ? 'task' : 'tasks'}. Nothing else has your name${team ? ` or the ${team} team` : ''} on it right now.`
              : `Nothing has your name${team ? ` or the ${team} team` : ''} on it right now. Tasks and segments show up here when they’re assigned to you.`}
          </p>
        </>
      ) : (
        <>
          <h2 id="my-head-title" className="my-head-title">
            {open.length === 0 ? 'Your segments' : `${open.length} to do`}
          </h2>
          <p className="my-head-text">
            {overdue > 0 ? `${overdue} overdue. Start there.` : open.length > 0 ? 'Nothing overdue. Keep it that way.' : 'Every task is done. Your segments are below.'}
          </p>
        </>
      )}
      {nextEvent ? (
        <a className="my-next" href={`#/events/${nextEvent.id}`}>
          <span className="my-next-label">Up next</span>
          <span className="my-next-title">{nextEvent.title}</span>
          <span className="my-next-meta">
            {shortDate(nextEvent.date)} · {daysAwayText(daysBetween(today, nextEvent.date))}
            <StatusChip status={nextEvent.status} />
          </span>
        </a>
      ) : (
        caughtUp && (
          <a className="button secondary" href="#/events">
            See plans
          </a>
        )
      )}
    </section>
  )

  const row = (t: (typeof tasks)[number]) => {
    const e = byId.get(t.eventId)!
    return (
      <TaskRow
        key={t.eventId + t.id}
        task={t}
        eventId={t.eventId}
        today={today}
        uid={user.uid}
        canTick={canTick(t, user.uid, myTeams, isEditor, isMember)}
        who={t.ownerTeam ? `${t.ownerTeam} team` : 'You'}
        team={t.ownerTeam ?? null}
        context={e.title}
      />
    )
  }

  return (
    <div className="stack mystuff">
      {isEditor && <TeamRequests />}
      {header}
      {mode.can('manageClub') && <FeedbackList uid={user.uid} />}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.key} className="segments" aria-labelledby={`my-${g.key}`}>
              <h2 id={`my-${g.key}`} className="section-title">
                {g.title}
              </h2>
              <ul className="task-list">{g.items.map(row)}</ul>
            </section>
          ),
      )}

      {mySegs.length > 0 && (
        <section className="segments" aria-labelledby="my-segs">
          <h2 id="my-segs" className="section-title">
            Your segments
          </h2>
          <ul className="task-list">
            {mySegs.map((s) => {
              const e = byId.get(s.eventId)!
              return (
                <li key={s.eventId + s.id} className="task-row">
                  <span className="task-main">
                    <a className="task-title link" href={`#/events/${s.eventId}`}>
                      {s.title || `Untitled ${TYPE_LABELS[s.type].toLowerCase()}`}
                    </a>
                    <span className="task-meta">
                      <TypeTag type={s.type} short />
                      {e.title} · {shortDate(e.date)} · {daysAwayText(daysBetween(today, e.date))}
                    </span>
                  </span>
                  <StatusChip status={s.status} />
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {done.length > 0 && (
        <details className="more">
          <summary>Done ({done.length})</summary>
          <ul className="task-list">{done.map(row)}</ul>
        </details>
      )}
      {isMember && <FeedbackButton uid={user.uid} />}
    </div>
  )
}
