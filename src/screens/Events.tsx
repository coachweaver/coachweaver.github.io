import { useState } from 'react'
import type { User } from 'firebase/auth'
import { useEvents } from '../events/data'
import { NewEventSheet } from '../events/NewEventSheet'
import { StatusChip } from '../events/StatusChip'
import { SportIcon } from '../sports/SportIcon'
import { daysAwayText, formatTime } from '../lib/dates'
import { useMeetings } from '../meetings/data'
import { MeetingSheet } from '../meetings/MeetingSheet'
import type { Meeting } from '../meetings/meeting'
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
        <span className={`date-block ${e.type}${e.id.startsWith('example-') ? ' example' : ''}`} aria-hidden="true">
          <span className="date-month">{day.toLocaleDateString('en-US', { month: 'short' })}</span>
          <span className="date-day">{day.getDate()}</span>
        </span>
        <span className="event-main">
          <span className="event-title">{e.title}</span>
          <span className="event-meta event-kind">
            {e.type === 'homeGame' && e.sport && <SportIcon sport={e.gameKey?.split('|')[1] || e.sport} size="sm" />}
            {e.demo ? 'Demo · ' : ''}{e.type === 'pepRally' ? 'Pep rally' : `Home game${e.sport ? ` · ${e.sport}` : ''}`}{e.demo ? '' : ` · ${daysAwayText(days)}`}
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

type MeetingRow = Meeting & { id: string }

function MeetingCard({ m, today, onOpen }: { m: MeetingRow; today: string; onOpen: () => void }) {
  const day = new Date(`${m.date}T12:00:00`)
  return (
    <li>
      <button className="event-card" onClick={onOpen}>
        <span className="date-block meeting" aria-hidden="true">
          <span className="date-month">{day.toLocaleDateString('en-US', { month: 'short' })}</span>
          <span className="date-day">{day.getDate()}</span>
        </span>
        <span className="event-main">
          <span className="event-title">{m.title}</span>
          <span className="event-meta">
            {/^team meeting$/i.test(m.title.trim()) ? '' : 'Team meeting · '}
            {daysAwayText(daysBetween(today, m.date))}
          </span>
          <span className="event-meta">
            {formatTime(m.startTime)} · {m.place}
          </span>
        </span>
      </button>
    </li>
  )
}

// Events and meetings in one list, by date, then by start time.
type Row = { kind: 'event'; date: string; time: string; e: PlanEvent & { id: string } } | { kind: 'meeting'; date: string; time: string; m: MeetingRow }

export function Events({ user }: { user: User }) {
  const mode = useMode()
  const events = useEvents()
  const meetings = useMeetings()
  const [openId, setOpenId] = useState<string | null>(null)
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

  const meetingRows = meetings.status === 'ready' ? meetings.data : []
  const rows: Row[] = [
    ...events.data.map((e): Row => ({ kind: 'event', date: e.date, time: e.startTime ?? '', e })),
    ...meetingRows.map((m): Row => ({ kind: 'meeting', date: m.date, time: m.startTime, m })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const upcoming = rows.filter((r) => r.date >= today)
  const past = rows.filter((r) => r.date < today).reverse()
  const opened = meetingRows.find((m) => m.id === openId) ?? null
  const row = (r: Row) =>
    r.kind === 'event' ? <EventCard key={r.e.id} e={r.e} today={today} /> : <MeetingCard key={`m-${r.m.id}`} m={r.m} today={today} onOpen={() => setOpenId(r.m.id)} />

  return (
    <div className="stack">
      {canCreate && (
        <button className="button" onClick={() => setCreating(true)}>
          New event
        </button>
      )}

      {upcoming.length === 0 ? (
        <section className="empty">
          <h2 className="empty-title">Nothing coming up</h2>
          {canCreate ? (
            <p className="empty-text">
              Each pep rally and home game gets planned here, segment by segment, starting 3 weeks out. Team meetings go
              here too. Create the next one to get started.
            </p>
          ) : (
            <p className="empty-text">Upcoming pep rallies, home games and team meetings show up here once officers add them.</p>
          )}
        </section>
      ) : (
        <ul className="event-list" aria-label="Upcoming events">
          {upcoming.map(row)}
        </ul>
      )}

      {past.length > 0 && (
        <details className="more">
          <summary>Past ({past.length})</summary>
          <ul className="event-list">
            {past.map(row)}
          </ul>
        </details>
      )}

      <MeetingSheet meeting={opened} canEdit={canCreate} canEmail={mode.can('manageClub')} uid={user.uid} userName={user.displayName ?? ''} onClose={() => setOpenId(null)} />
      {canCreate && <NewEventSheet open={creating} onClose={() => setCreating(false)} uid={user.uid} />}
    </div>
  )
}
