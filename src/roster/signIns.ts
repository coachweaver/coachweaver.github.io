import { SCHOOL_TIME_ZONE } from '../lib/dates'

// When someone last signed in, in words for the roster: "today, 9:40 AM", "yesterday, 3:05 PM",
// "Dec 3, 3:05 PM", or a date with the year once it's from another year. School time zone.
export function lastSignInText(ms: number | null | undefined, now = Date.now()): string {
  if (!ms) return 'Never signed in'
  const day = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: SCHOOL_TIME_ZONE }).format(t)
  const time = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(ms)
  if (day(ms) === day(now)) return `Last sign-in today, ${time}`
  if (day(ms) === day(now - 86_400_000)) return `Last sign-in yesterday, ${time}`
  const sameYear = day(ms).slice(0, 4) === day(now).slice(0, 4)
  const date = new Intl.DateTimeFormat('en-US', { timeZone: SCHOOL_TIME_ZONE, month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) }).format(ms)
  return `Last sign-in ${date}, ${time}`
}
