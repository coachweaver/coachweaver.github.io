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
