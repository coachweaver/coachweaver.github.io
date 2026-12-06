import { useState } from 'react'
import type { User } from 'firebase/auth'
import { GamePicker } from '../games/GamePicker'
import type { Segment } from '../../shared/types'
import { Countdown } from '../events/Countdown'
import { useCoordination, useEvent, useMilestones, usePeople, useSegments, useTasks } from '../events/data'
import { PartnerList } from '../tasks/PartnerList'
import { TaskList } from '../tasks/TaskList'
import { RehearsalTimer } from '../rehearsal/RehearsalTimer'
import { RunSheet } from '../runsheet/RunSheet'
import { DebriefCard } from '../debrief/DebriefCard'
import { CoachCard } from '../coach/CoachCard'
import { CoachSheet, useCoachNotes } from '../coach/CoachSheet'
import { ReuseCard } from '../templates/ReuseCard'
import { duplicateSegment } from '../templates/data'
import { useMode } from '../shell/ModeContext'
import { EventDetails } from '../events/EventDetails'
import { ReadyCheck } from '../events/ReadyCheck'
import { EnergyArc } from '../segments/EnergyArc'
import { SegmentList } from '../segments/SegmentList'
import { StatusChip } from '../events/StatusChip'
import { SummaryStrip } from '../events/SummaryStrip'
import { daysAwayText, formatEventDate, formatTime } from '../lib/dates'
import { useSettings } from '../settings/useSettings'
import { daysBetween, todayInSchool } from '../../shared/milestones'
import { inShowOrder } from '../../shared/clock'

export type EventTab = 'plan' | 'tasks' | 'partners' | 'countdown' | 'rehearsal' | 'runsheet'
const TABS: { key: EventTab; label: string }[] = [
  { key: 'plan', label: 'Plan' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'partners', label: 'Partners' },
  { key: 'countdown', label: 'Countdown' },
  { key: 'rehearsal', label: 'Rehearsal' },
  { key: 'runsheet', label: 'Run sheet' },
]

export function EventPage({ id, sub, user }: { id: string; sub?: string; user: User }) {
  const event = useEvent(id)
  const segments = useSegments(id)
  const milestones = useMilestones(id)
  const tasks = useTasks(id)
  const coordination = useCoordination(id)
  const settings = useSettings()
  const people = usePeople()
  const mode = useMode()
  const [picker, setPicker] = useState<{ apply: (patch: Partial<Segment>) => void; minutes?: number } | null>(null)
  const canCoach = mode.can('useCoach')
  const coachNotes = useCoachNotes(id, canCoach)
  const [coach, setCoach] = useState<{ open: boolean; focusId: string | null }>({ open: false, focusId: null })
  const tab: EventTab = TABS.some((t) => t.key === sub) ? (sub as EventTab) : 'plan'

  if (event.status === 'error' || (event.status === 'ready' && !event.data)) {
    return (
      <section className="empty">
        <h2 className="empty-title">This event isn’t here</h2>
        <p className="empty-text">It may have been deleted. Go back to Events to see what’s coming up.</p>
        <a className="button secondary" href="#/events">
          Back to events
        </a>
      </section>
    )
  }
  if (event.status !== 'ready' || segments.status !== 'ready' || settings.status !== 'ready') return null
  const e = event.data!
  const segs = segments.data
  const showMin = settings.settings.eventTypes.pepRally.showMin
  const days = daysBetween(todayInSchool(), e.date)

  return (
    <div className="stack event-page">
      <header className="event-head">
        <div className="event-head-top">
          <h2 className="event-name">{e.title}</h2>
          <StatusChip status={e.status} />
        </div>
        <p className="event-meta">
          {e.type === 'pepRally' ? 'Pep rally' : `Home game${e.sport ? ` · ${e.sport}` : ''}`} · {formatEventDate(e.date)}
          {e.startTime ? ` at ${formatTime(e.startTime)}` : ''} · {daysAwayText(days)}
        </p>
      </header>

      <div className="sticky-strip">
        <SummaryStrip event={e} segments={segs} showMin={showMin} />
      </div>

      <nav className="subtabs" aria-label="Event sections">
        {TABS.map((t) => (
          <a key={t.key} className="subtab" href={`#/events/${id}/${t.key}`} aria-current={t.key === tab ? 'page' : undefined}>
            {t.label}
          </a>
        ))}
      </nav>

      {tab === 'plan' && (
        <>
          <DebriefCard
            eventId={id}
            event={e}
            rallyMin={settings.settings.eventTypes.pepRally.totalMin}
            closeDays={settings.settings.eventTypes[e.type].milestoneOffsets.debriefClose}
            uid={user.uid}
          />
          {canCoach && <CoachCard notes={coachNotes.status === 'ready' ? coachNotes.data : []} onOpen={() => setCoach({ open: true, focusId: null })} />}
          <SegmentList
            event={e}
            segments={segs}
            people={people.list}
            name={people.name}
            infoCapMin={settings.settings.infoCapMin}
            uid={user.uid}
            pickGame={(apply, minutes) => setPicker({ apply, minutes })}
            onDuplicate={(seg) => duplicateSegment(id, seg, Math.max(0, ...segs.map((x) => x.order)) + 1, user.uid)}
            onAskCoach={canCoach ? (seg) => setCoach({ open: true, focusId: seg.id }) : undefined}
          />
          {canCoach && (
            <CoachSheet
              open={coach.open}
              onClose={() => setCoach({ open: false, focusId: null })}
              eventId={id}
              event={e}
              segments={inShowOrder(segs) as typeof segs}
              focus={segs.find((s) => s.id === coach.focusId) ?? null}
              notes={coachNotes.status === 'ready' ? coachNotes.data : []}
              name={people.name}
            />
          )}
          <EnergyArc segments={inShowOrder(segs) as typeof segs} rules={settings.settings.energyRules} />
          <ReadyCheck event={e} signedOffName={people.name(e.signedOffBy)} uid={user.uid} />
          <EventDetails event={e} />
          {mode.can('editPlan') && <ReuseCard event={e} segments={segs} uid={user.uid} />}
          {mode.can('editPlan') && (
            <GamePicker open={!!picker} minutes={picker?.minutes} showNotes onPick={(patch) => picker?.apply(patch)} onClose={() => setPicker(null)} />
          )}
        </>
      )}

      {tab === 'tasks' && (
        <TaskList event={e} tasks={tasks.status === 'ready' ? tasks.data : []} segments={inShowOrder(segs) as typeof segs} people={people.list} name={people.name} uid={user.uid} />
      )}

      {tab === 'partners' && <PartnerList event={e} items={coordination.status === 'ready' ? coordination.data : []} />}

      {tab === 'rehearsal' && (
        <RehearsalTimer
          event={e}
          segments={inShowOrder(segs) as typeof segs}
          milestones={milestones.status === 'ready' ? milestones.data : []}
          name={people.name}
          showMin={showMin}
          uid={user.uid}
        />
      )}

      {tab === 'runsheet' && (
        <RunSheet
          event={e}
          segments={inShowOrder(segs) as typeof segs}
          milestones={milestones.status === 'ready' ? milestones.data : []}
          blocks={settings.settings.eventTypes.pepRally.logisticsBlocks}
          name={people.name}
        />
      )}

      {tab === 'countdown' && <Countdown eventId={id} type={e.type} milestones={milestones.status === 'ready' ? milestones.data : []} />}
    </div>
  )
}
