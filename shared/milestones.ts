// Milestone dates count back from the event date. Dates are plain 'YYYY-MM-DD' strings in
// school time, so no time zone can shift a day.
import type { MilestoneKey, MilestoneStatus } from './types.js'

export const SCHOOL_TIME_ZONE = 'America/New_York'
export const MILESTONE_ORDER: MilestoneKey[] = ['kickoff', 'drafts', 'ready', 'rehearsal', 'lock', 'debriefClose']

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((ms(to) - ms(from)) / 86400000)
}

// Today's date in New York, whatever the device's time zone.
export function todayInSchool(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function milestoneDates(eventDate: string, offsets: Record<MilestoneKey, number>): Record<MilestoneKey, string> {
  return Object.fromEntries(MILESTONE_ORDER.map((k) => [k, addDays(eventDate, offsets[k])])) as Record<MilestoneKey, string>
}

// Upcoming: more than 2 days away. Due: today or in the next 2 days. Behind: past due and not done.
export function milestoneStatus(dueDate: string, today: string, done: boolean): MilestoneStatus {
  if (done) return 'done'
  const days = daysBetween(today, dueDate)
  if (days < 0) return 'behind'
  if (days <= 2) return 'due'
  return 'upcoming'
}
