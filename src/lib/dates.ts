export const SCHOOL_TIME_ZONE = 'America/New_York'

// "May 28, 2027" for a YYYY-MM-DD date. Read as noon so no time zone can shift the day.
export function formatDay(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

// The last day an officer role lasts, from the officerUntil instant (midnight after that day).
export function lastDayOf(untilMs: number): string {
  return new Date(untilMs - 1).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: SCHOOL_TIME_ZONE,
  })
}

// "Fri, Jan 15" for a YYYY-MM-DD date.
export function formatEventDate(isoDate: string, withYear = false): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

export function shortDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// "Today", "Tomorrow", "In 23 days", "3 days ago".
export function daysAwayText(days: number): string {
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days === -1) return 'Yesterday'
  return days > 0 ? `In ${days} days` : `${-days} days ago`
}

// "3:30 PM" for "15:30".
export function formatTime(hhmm?: string): string {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
