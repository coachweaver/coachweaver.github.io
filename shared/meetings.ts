// Team meetings outside the app: the shared calendar entry and who gets the reminder email.
// Pure, so it is easy to test. The app's form lives in src/meetings.
import { plusMinutes, type CalendarEntry } from './calendar.js'
import { SCHOOL_TIME_ZONE } from './milestones.js'
import { APP_URL, type Person } from './reminders.js'

export type MeetingDoc = {
  title: string
  date: string // YYYY-MM-DD
  startTime: string // HH:MM
  place: string
  agenda?: string
  calendarEventId?: string
}

export const MEETING_LENGTH_MIN = 60

export const agendaLines = (agenda = '') =>
  agenda
    .split('\n')
    .map((l) => l.trim().replace(/^\d+[.)]\s*|^[-•*]\s*/, ''))
    .filter(Boolean)

// "15:00" to "3:00 PM".
export function clockTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}

// The fields that change the calendar entry. Writing calendarEventId back doesn't, so the
// sync never runs itself in a loop.
export function meetingFingerprint(m: MeetingDoc): string {
  return JSON.stringify([m.title, m.date, m.startTime, m.place, m.agenda ?? ''])
}

export function meetingEntry(m: MeetingDoc): CalendarEntry {
  const agenda = agendaLines(m.agenda)
  return {
    summary: /meeting/i.test(m.title) ? `Pit Crew ${m.title.replace(/^pit crew\s+/i, '')}` : `Pit Crew meeting: ${m.title}`,
    location: m.place,
    description: [...(agenda.length ? ['Agenda:', ...agenda.map((a, i) => `${i + 1}. ${a}`), ''] : []), `Details at ${APP_URL}`].join('\n'),
    start: { dateTime: plusMinutes(m.date, m.startTime, 0), timeZone: SCHOOL_TIME_ZONE },
    end: { dateTime: plusMinutes(m.date, m.startTime, MEETING_LENGTH_MIN), timeZone: SCHOOL_TIME_ZONE },
  }
}

// Everyone in the crew gets the reminder: sponsors, officers and members. Viewers don't.
export function meetingInvitees(people: Person[]): Person[] {
  return people.filter((p) => p.active && p.email && (p.role === 'sponsor' || p.role === 'officer' || p.role === 'member'))
}
