import { useState } from 'react'
import type { User } from 'firebase/auth'
import { GamePicker } from '../games/GamePicker'
import type { Segment } from '../../shared/types'
import { Countdown } from '../events/Countdown'
import { useCoordination, useEvent, useEvents, useMilestones, usePeople, useSegments, useTasks } from '../events/data'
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
// Five tabs fit in one row on a phone. Rehearsal lives inside Run sheet, as its second mode.
const TABS: { key: EventTab; label: string }[] = [
  { key: 'plan', label: 'Plan' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'partners', label: 'Partners' },
  { key: 'countdown', label: 'Countdown' },
  { key: 'runsheet', label: 'Run sheet' },
]
const SUBS: EventTab[] = [...TABS.map((t) => t.key), 'rehearsal']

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
  const tab: EventTab = SUBS.includes(sub as EventTab) ? (sub as EventTab) : 'plan'
  const tabShown: EventTab = tab === 'rehearsal' ? 'runsheet' : tab
  const all = useEvents()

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
  // Step to the previous or next event of the same kind, staying on the same tab.
  const kin = all.status === 'ready' ? all.data.filter((x) => x.type === e.type) : []
  const at = kin.findIndex((x) => x.id === id)
  const prev = at > 0 ? kin[at - 1] : undefined
  const next = at >= 0 && at < kin.length - 1 ? kin[at + 1] : undefined
  const kind = e.type === 'pepRally' ? 'pep rally' : 'home game'

  return (
    <div className="stack event-page">
      <header className="event-head">
        <div className="event-head-top">
          <h2 className="event-name">{e.title}</h2>
          <StatusChip status={e.status} />
        </div>
        <div className="event-meta-row">
          <p className="event-meta">
            {e.type === 'pepRally' ? 'Pep rally' : `Home game${e.sport ? ` · ${e.sport}` : ''}`} · {formatEventDate(e.date)}
            {e.startTime ? ` at ${formatTime(e.startTime)}` : ''}{e.demo ? '' : ` · ${daysAwayText(days)}`}
          </p>
          {(prev || next) && (
            <nav className="event-stepper" aria-label={`Other ${kind}s`}>
              {prev ? (
                <a className="step-button" href={`#/events/${prev.id}/${tab}`} aria-label={`Previous ${kind}: ${prev.title}`} title={prev.title}>
                  <span aria-hidden="true">‹</span>
                </a>
              ) : (
                <span className="step-button" aria-hidden="true" />
              )}
              {next ? (
                <a className="step-button" href={`#/events/${next.id}/${tab}`} aria-label={`Next ${kind}: ${next.title}`} title={next.title}>
                  <span aria-hidden="true">›</span>
                </a>
              ) : (
                <span className="step-button" aria-hidden="true" />
              )}
            </nav>
          )}
        </div>
        {e.goals.length > 0 && (
          <p className="event-goals">
            <span>Goals</span> {e.goals.join(' · ')}
          </p>
        )}
        {e.demo && <p className="demo-note">Demo event. It stays off the shared calendar and out of every email.</p>}
      </header>

      {/* The clock and the tabs stay pinned while the page scrolls. */}
      <div className="sticky-strip">
        <SummaryStrip event={e} segments={segs} showMin={showMin} />
        <nav className="subtabs event-tabs" aria-label="Event sections">
          {TABS.map((t) => (
            <a key={t.key} className="subtab" href={`#/events/${id}/${t.key}`} aria-current={t.key === tabShown ? 'page' : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      </div>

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
            showMin={showMin}
            uid={user.uid}
            pickGame={(apply, minutes) => setPicker({ apply, minutes })}
            onDuplicate={(seg) => duplicateSegment(id, seg, Math.max(0, ...segs.map((x) => x.order)) + 1, user.uid)}
            onAskCoach={canCoach ? (seg) => setCoach({ open: true, focusId: seg.id }) : undefined}
            onAskCoachAll={canCoach ? () => setCoach({ open: true, focusId: null }) : undefined}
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
          {segs.length >= 2 && <EnergyArc segments={inShowOrder(segs) as typeof segs} rules={settings.settings.energyRules} />}
          <ReadyCheck event={e} signedOffName={people.name(e.signedOffBy)} uid={user.uid} />
          {/* Rarely needed on a visit: the event's own details and saving it as a template. */}
          <details className="more plan-more">
            <summary>Event details{mode.can('leadCrew') && segs.length > 0 ? ' and template' : ''}</summary>
            <div className="stack">
              <EventDetails event={e} />
              {mode.can('leadCrew') && <ReuseCard event={e} segments={segs} uid={user.uid} />}
            </div>
          </details>
          {mode.can('editPlan') && (
            <GamePicker open={!!picker} minutes={picker?.minutes} showNotes onPick={(patch) => picker?.apply(patch)} onClose={() => setPicker(null)} />
          )}
        </>
      )}

      {tab === 'tasks' && (
        <TaskList event={e} tasks={tasks.status === 'ready' ? tasks.data : []} segments={inShowOrder(segs) as typeof segs} people={people.list} name={people.name} uid={user.uid} />
      )}

      {tab === 'partners' && <PartnerList event={e} items={coordination.status === 'ready' ? coordination.data : []} />}

      {tabShown === 'runsheet' && (
        <nav className="segmented run-modes no-print" aria-label="Run sheet or rehearsal">
          <a className="chip" href={`#/events/${id}/runsheet`} aria-current={tab === 'runsheet' ? 'page' : undefined}>
            <span>Run sheet</span>
          </a>
          <a className="chip" href={`#/events/${id}/rehearsal`} aria-current={tab === 'rehearsal' ? 'page' : undefined}>
            <span>Rehearse</span>
          </a>
        </nav>
      )}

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
