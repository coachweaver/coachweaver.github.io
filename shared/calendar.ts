// What goes on the shared "Pit Crew" calendar for one event: the event itself and each
// milestone. The Rehearsal milestone is the rehearsal entry. Pure, so it is easy to test.
import { HOME_GAME_DEFAULT_MIN } from './debrief.js'
import { addDays, milestoneDates, MILESTONE_ORDER, SCHOOL_TIME_ZONE } from './milestones.js'
import { APP_URL, MILESTONE_LABELS } from './reminders.js'
import type { MilestoneKey, PlanEvent } from './types.js'

export type CalendarKey = 'event' | MilestoneKey
export const CALENDAR_KEYS: CalendarKey[] = ['event', ...MILESTONE_ORDER]

type When = { date: string } | { dateTime: string; timeZone: string }
export type CalendarEntry = { summary: string; description: string; start: When; end: When; location?: string }

export type CalendarEvent = Pick<PlanEvent, 'type' | 'title' | 'date' | 'startTime' | 'phaseBoxes'>

// The fields that change what is on the calendar. Writing calendarEventIds back to the event
// doesn't change these, so the sync doesn't run itself in a loop.
export function calendarFingerprint(e: CalendarEvent, offsets: Record<MilestoneKey, number>): string {
  return JSON.stringify([e.type, e.title, e.date, e.startTime ?? null, e.phaseBoxes ?? null, offsets])
}

// "15:00" plus 30 minutes, as a local time with no offset. The calendar applies the time zone.
export function plusMinutes(date: string, time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const total = h * 60 + m + minutes
  const day = addDays(date, Math.floor(total / 1440))
  const mins = total % 1440
  return `${day}T${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}:00`
}

export function eventLengthMin(e: CalendarEvent, rallyMin: number): number {
  if (e.type === 'pepRally') return rallyMin
  const boxes = Object.values(e.phaseBoxes ?? {}).reduce((a, b) => a + (Number(b) || 0), 0)
  return boxes || HOME_GAME_DEFAULT_MIN
}

export function calendarEntries(e: CalendarEvent, offsets: Record<MilestoneKey, number>, rallyMin: number): Record<CalendarKey, CalendarEntry> {
  const kind = e.type === 'pepRally' ? 'Pep rally' : 'Home game'
  const footer = `Plan it at ${APP_URL}`
  const allDay = (date: string): { start: When; end: When } => ({ start: { date }, end: { date: addDays(date, 1) } })

  const event: CalendarEntry = {
    summary: `${kind}: ${e.title}`,
    description: footer,
    ...(e.startTime
      ? {
          start: { dateTime: plusMinutes(e.date, e.startTime, 0), timeZone: SCHOOL_TIME_ZONE },
          end: { dateTime: plusMinutes(e.date, e.startTime, eventLengthMin(e, rallyMin)), timeZone: SCHOOL_TIME_ZONE },
        }
      : allDay(e.date)),
  }

  const dates = milestoneDates(e.date, offsets)
  const entries = { event } as Record<CalendarKey, CalendarEntry>
  for (const key of MILESTONE_ORDER) {
    entries[key] = {
      summary: `${MILESTONE_LABELS[key]}: ${e.title}`,
      description: `${MILESTONE_LABELS[key]} milestone for the ${kind.toLowerCase()} on ${e.date}. ${footer}`,
      ...allDay(dates[key]),
    }
  }
  return entries
}
