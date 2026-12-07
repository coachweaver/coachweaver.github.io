// Keeps the shared "Pit Crew" Google Calendar in step with each event: the event, and one
// all-day entry per milestone. It signs in as the club account with OAuth, the same client
// and refresh token sendMail uses (the token covers Gmail and Calendar). The school blocks
// sharing the calendar with a service account, because its address is outside the school.
import { OAuth2Client } from 'google-auth-library'
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore'
import { CALENDAR_KEYS, calendarEntries, calendarFingerprint, type CalendarEntry, type CalendarKey } from '../../shared/calendar.js'
import type { MilestoneKey, PlanEvent } from '../../shared/types.js'
import { meetingEntry, meetingFingerprint, type MeetingDoc } from '../../shared/meetings.js'

export type CalendarApi = {
  insert(entry: CalendarEntry): Promise<string>
  update(id: string, entry: CalendarEntry): Promise<'ok' | 'gone'>
  remove(id: string): Promise<void>
  // Adds people as guests without Google's own invite email. Returns how many were new.
  addGuests(id: string, emails: string[]): Promise<number>
}

// The real Calendar API.
export function googleCalendar(calendarId: string, creds: { clientId: string; clientSecret: string; refreshToken: string }): CalendarApi {
  const client = new OAuth2Client(creds.clientId, creds.clientSecret)
  client.setCredentials({ refresh_token: creds.refreshToken })
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`
  const call = (method: string, url: string, data?: unknown) =>
    client.request({ method: method as 'GET', url, data, validateStatus: () => true })
  // Google's own reason, so the logs say why (for example "insufficient scopes").
  const why = (res: { status: number; data: unknown }) => `${res.status} ${(res.data as { error?: { message?: string } })?.error?.message ?? ''}`.trim()
  return {
    async insert(entry) {
      const res = await call('POST', base, entry)
      if (res.status >= 300) throw new Error(`Calendar insert failed (${why(res)})`)
      return (res.data as { id: string }).id
    },
    async update(id, entry) {
      // status: confirmed brings an entry back if someone deleted it by hand on the calendar.
      // PATCH, not PUT, so the guest list added by "Email the crew" stays when a meeting moves.
      const res = await call('PATCH', `${base}/${encodeURIComponent(id)}`, { ...entry, status: 'confirmed' })
      if (res.status === 404 || res.status === 410) return 'gone'
      if (res.status >= 300) throw new Error(`Calendar update failed (${why(res)})`)
      return 'ok'
    },
    async remove(id) {
      const res = await call('DELETE', `${base}/${encodeURIComponent(id)}`)
      if (res.status >= 300 && res.status !== 404 && res.status !== 410) throw new Error(`Calendar delete failed (${why(res)})`)
    },
    async addGuests(id, emails) {
      const url = `${base}/${encodeURIComponent(id)}`
      const got = await call('GET', url)
      if (got.status >= 300) throw new Error(`Calendar read failed (${why(got)})`)
      const attendees = ((got.data as { attendees?: { email: string }[] }).attendees ?? []) as { email: string }[]
      const have = new Set(attendees.map((a) => a.email.toLowerCase()))
      const add = [...new Set(emails.map((e) => e.toLowerCase()))].filter((e) => !have.has(e))
      if (add.length === 0) return 0
      // sendUpdates=none: the entry lands on their calendars with Yes, Maybe and No, and our
      // designed email is the only email they get.
      const res = await call('PATCH', `${url}?sendUpdates=none`, { attendees: [...attendees, ...add.map((email) => ({ email }))] })
      if (res.status >= 300) throw new Error(`Calendar guests failed (${why(res)})`)
      return add.length
    },
  }
}

// On the emulators nothing touches the real calendar. The entries are logged instead.
export function loggingCalendar(log: (msg: string) => void = console.log): CalendarApi {
  let n = 0
  return {
    async insert(entry) {
      log(`[calendar] add ${entry.summary} ${JSON.stringify(entry.start)}`)
      return `emulator-${++n}`
    },
    async update(id, entry) {
      log(`[calendar] update ${id} ${entry.summary} ${JSON.stringify(entry.start)}`)
      return 'ok'
    },
    async remove(id) {
      log(`[calendar] delete ${id}`)
    },
    async addGuests(id, emails) {
      log(`[calendar] add ${emails.length} guests to ${id}`)
      return emails.length
    },
  }
}

type Settings = { eventTypes: { pepRally: { totalMin?: number; milestoneOffsets: Record<MilestoneKey, number> }; homeGame: { milestoneOffsets: Record<MilestoneKey, number> } } }

export async function syncCalendar(
  eventRef: DocumentReference,
  before: PlanEvent | undefined,
  after: PlanEvent | undefined,
  api: CalendarApi,
): Promise<void> {
  if (!after) {
    // The event was deleted: remove its calendar entries.
    for (const id of Object.values(before?.calendarEventIds ?? {})) if (id) await api.remove(id)
    return
  }
  // A demo event for a club meeting never goes on the shared calendar.
  if (after.demo) return

  const s = (await getFirestore().doc('settings/app').get()).data() as Settings | undefined
  if (!s) throw new Error('settings/app is missing')
  const offsets = s.eventTypes[after.type].milestoneOffsets
  const rallyMin = s.eventTypes.pepRally.totalMin ?? 30

  const ids = { ...(after.calendarEventIds ?? {}) }
  const complete = CALENDAR_KEYS.every((k) => ids[k])
  // Nothing on the calendar changed (this is often our own write of calendarEventIds).
  if (before && complete && calendarFingerprint(before, offsets) === calendarFingerprint(after, offsets)) return

  const entries = calendarEntries(after, offsets, rallyMin)
  let changed = false
  for (const key of CALENDAR_KEYS as CalendarKey[]) {
    const id = ids[key]
    if (id && (await api.update(id, entries[key])) === 'ok') continue
    ids[key] = await api.insert(entries[key])
    changed = true
  }
  // update() bypasses the rules, which keep the app from writing calendarEventIds.
  if (!changed) return
  try {
    await eventRef.update({ calendarEventIds: ids })
  } catch (e) {
    // The event was deleted while this ran. Its delete couldn't see these ids, so remove them here.
    if ((e as { code?: number }).code !== 5) throw e
    for (const id of Object.values(ids)) if (id) await api.remove(id)
  }
}

// One calendar entry per team meeting, with the room as its location. The id is stored on
// the meeting. The rules keep the app from writing it.
export async function syncMeetingCalendar(
  ref: DocumentReference,
  before: MeetingDoc | undefined,
  after: MeetingDoc | undefined,
  api: CalendarApi,
): Promise<void> {
  if (!after) {
    if (before?.calendarEventId) await api.remove(before.calendarEventId)
    return
  }
  const id = after.calendarEventId
  if (before && id && meetingFingerprint(before) === meetingFingerprint(after)) return
  if (id && (await api.update(id, meetingEntry(after))) === 'ok') return
  const newId = await api.insert(meetingEntry(after))
  try {
    await ref.update({ calendarEventId: newId })
  } catch (e) {
    // Deleted while this ran: take the entry back off the calendar.
    if ((e as { code?: number }).code !== 5) throw e
    await api.remove(newId)
  }
}
