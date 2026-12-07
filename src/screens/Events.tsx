import { useState } from 'react'
import type { User } from 'firebase/auth'
import { useEvents } from '../events/data'
import { NewEventSheet } from '../events/NewEventSheet'
import { StatusChip } from '../events/StatusChip'
import { SportIcon } from '../sports/SportIcon'
import { daysAwayText } from '../lib/dates'
import { useMode } from '../shell/ModeContext'
import { daysBetween, todayInSchool } from '../../shared/milestones'
import type { PlanEvent } from '../../shared/types'

function EventCard({ e, today }: { e: PlanEvent & { id: string }; today: string }) {
  const days = daysBetween(today, e.date)
  const s = e.summary
  const day = new Date(`${e.date}T12:00:00`)
  return (
    <li>
      <a className="event-card" href={`#/events/${e.id}`}>
        <span className={`date-block ${e.type}`} aria-hidden="true">
          <span className="date-month">{day.toLocaleDateString('en-US', { month: 'short' })}</span>
          <span className="date-day">{day.getDate()}</span>
        </span>
        <span className="event-main">
          <span className="event-title">{e.title}</span>
          <span className="event-meta event-kind">
            {e.type === 'homeGame' && e.sport && <SportIcon sport={e.gameKey?.split('|')[1] || e.sport} size="sm" />}
            {e.type === 'pepRally' ? 'Pep rally' : `Home game${e.sport ? ` · ${e.sport}` : ''}`} · {daysAwayText(days)}
          </span>
          <span className="event-meta">
            {s && s.segmentsTotal > 0 ? `${s.segmentsReady} of ${s.segmentsTotal} segments ready` : 'No segments yet'}
            {s?.overClock ? ' · Over time' : ''}
          </span>
        </span>
        <StatusChip status={e.status} />
      </a>
    </li>
  )
}

export function Events({ user }: { user: User }) {
  const mode = useMode()
  const events = useEvents()
  const [creating, setCreating] = useState(false)
  const today = todayInSchool()
  const canCreate = mode.can('editPlan')

  if (events.status === 'error') {
    return (
      <p className="error" role="alert">
        Events didn’t load. Check your connection, then reload.
      </p>
    )
  }
  if (events.status === 'loading') return null

  const upcoming = events.data.filter((e) => e.date >= today)
  const past = events.data.filter((e) => e.date < today).reverse()

  return (
    <div className="stack">
      {canCreate && (
        <button className="button" onClick={() => setCreating(true)}>
          New event
        </button>
      )}

      {upcoming.length === 0 ? (
        <section className="empty">
          <h2 className="empty-title">No events coming up</h2>
          {canCreate ? (
            <p className="empty-text">
              Each pep rally and home game gets planned here, segment by segment, starting 3 weeks out. Create the next
              one to start its countdown.
            </p>
          ) : (
            <p className="empty-text">Upcoming pep rallies and home games show up here once officers start planning them.</p>
          )}
        </section>
      ) : (
        <ul className="event-list" aria-label="Upcoming events">
          {upcoming.map((e) => (
            <EventCard key={e.id} e={e} today={today} />
          ))}
        </ul>
      )}

      {past.length > 0 && (
        <details className="more">
          <summary>Past events ({past.length})</summary>
          <ul className="event-list">
            {past.map((e) => (
              <EventCard key={e.id} e={e} today={today} />
            ))}
          </ul>
        </details>
      )}

      {canCreate && <NewEventSheet open={creating} onClose={() => setCreating(false)} uid={user.uid} />}
    </div>
  )
}
