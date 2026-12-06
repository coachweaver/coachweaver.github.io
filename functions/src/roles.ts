// Pure role logic, kept apart from Firebase so it can be unit tested.

export const ROLES = ['sponsor', 'officer', 'member', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value)
}

export const SCHOOL_TIME_ZONE = 'America/New_York'

// Exact-domain email check, matching the one in the app and the security rules.
export function isSchoolEmail(email: string | null | undefined, domain: string): boolean {
  if (!email) return false
  const parts = email.toLowerCase().split('@')
  return parts.length === 2 && parts[0] !== '' && parts[1] === domain.toLowerCase()
}

// How many minutes the school's clock is ahead of UTC at a given instant (negative in the US).
function offsetMinutes(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at)
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'))
  return Math.round((asUtc - at.getTime()) / 60000)
}

// An officer role lasts through the whole last day of the school year, in school time.
// Returns the first millisecond after that day ends (midnight that night in New York).
// schoolYearEnd is a 'YYYY-MM-DD' date string from settings/app.
export function officerUntilMs(schoolYearEnd: string, timeZone = SCHOOL_TIME_ZONE): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(schoolYearEnd)
  if (!match) throw new Error(`schoolYearEnd must look like 2027-06-04, got "${schoolYearEnd}"`)
  const [, y, m, d] = match.map(Number)
  const midnightUtc = Date.UTC(y, m - 1, d + 1)
  // Guess with the offset at UTC midnight, then correct once in case it crosses a clock change.
  const first = midnightUtc - offsetMinutes(new Date(midnightUtc), timeZone) * 60000
  return midnightUtc - offsetMinutes(new Date(first), timeZone) * 60000
}

export type RoleChange =
  | { ok: true; claims: Record<string, unknown> | null; officerUntil: number | null }
  | { ok: false; reason: string }

// Decides what a role change writes. A Viewer has no claim at all.
export function planRoleChange(input: {
  callerUid: string
  targetUid: string
  role: unknown
  schoolYearEnd: string | undefined
}): RoleChange {
  if (!isRole(input.role)) return { ok: false, reason: 'That role does not exist.' }
  // A sponsor changing their own role could lock the club out of its own settings.
  if (input.callerUid === input.targetUid) {
    return { ok: false, reason: 'You can’t change your own role. Ask another sponsor.' }
  }
  if (input.role === 'viewer') return { ok: true, claims: null, officerUntil: null }
  if (input.role === 'officer') {
    if (!input.schoolYearEnd) {
      return { ok: false, reason: 'Set the school year end date in Settings before adding officers.' }
    }
    const until = officerUntilMs(input.schoolYearEnd)
    if (until <= Date.now()) {
      return { ok: false, reason: 'The school year end date in Settings has passed. Update it first.' }
    }
    return { ok: true, claims: { role: 'officer', officerUntil: until }, officerUntil: until }
  }
  return { ok: true, claims: { role: input.role }, officerUntil: null }
}
