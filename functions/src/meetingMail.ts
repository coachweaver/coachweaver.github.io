// "Email the crew" for a team meeting. Sponsors only. One designed email per person (a mail
// merge with their first name), queued in `mail` for sendMail, and everyone added as a guest on
// the meeting's calendar entry without Google's own invite email.
//   count: how many people it would go to, for the confirm step
//   test:  one email to the sponsor who asked, nothing else changes
//   send:  everyone, then the note and "last sent" are saved on the meeting
import { FieldValue, Timestamp, getFirestore, type Firestore } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { meetingRecipients, type InviteDoc, type MeetingDoc } from '../../shared/meetings.js'
import { DEFAULT_SIGNATURE, NOTE_MAX, firstNameOf, meetingMail } from '../../shared/meetingMail.js'
import { todayInSchool } from '../../shared/milestones.js'
import type { Person } from '../../shared/reminders.js'
import { teamsOf, type Team } from '../../shared/types.js'
import type { CalendarApi } from './calendar.js'

type Caller = { uid: string; token: Record<string, unknown> }
export type MailPrivate = { replyTo?: string; noteSignature?: string }

export async function loadPeople(db: Firestore): Promise<Person[]> {
  const snap = await db.collection('users').get()
  return snap.docs.map((d) => {
    const u = d.data()
    const until = u.officerUntil
    return {
      uid: d.id,
      displayName: String(u.displayName ?? ''),
      firstName: typeof u.firstName === 'string' && u.firstName.trim() ? u.firstName.trim() : undefined,
      shownAs: typeof u.shownAs === 'string' && u.shownAs.trim() ? u.shownAs.trim() : undefined,
      email: String(u.email ?? ''),
      role: (u.role ?? 'viewer') as Person['role'],
      team: (u.team ?? null) as Team | null,
      teams: teamsOf(u),
      active: u.active !== false,
      officerUntil: until instanceof Timestamp ? until.toMillis() : typeof until === 'number' ? until : null,
    }
  })
}

export const loadInvites = async (db: Firestore): Promise<InviteDoc[]> =>
  (await db.collection('invites').get()).docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InviteDoc, 'id'>) }))

export const loadMailPrivate = async (db: Firestore): Promise<MailPrivate> => ((await db.doc('settings/private').get()).data() ?? {}) as MailPrivate

export async function emailCrew(caller: Caller, data: unknown, calendar: CalendarApi, schoolDomain: string, now = Date.now()) {
  const email = String(caller.token.email ?? '').toLowerCase()
  if (caller.token.role !== 'sponsor' || caller.token.email_verified !== true || email.split('@')[1] !== schoolDomain.toLowerCase()) {
    throw new HttpsError('permission-denied', 'Only sponsors can email the crew.')
  }
  const d = (data ?? {}) as { meetingId?: unknown; note?: unknown; mode?: unknown }
  if (typeof d.meetingId !== 'string' || !d.meetingId || d.meetingId.includes('/')) throw new HttpsError('invalid-argument', 'Pick a meeting.')
  const mode = d.mode === 'count' || d.mode === 'test' || d.mode === 'send' ? d.mode : null
  if (!mode) throw new HttpsError('invalid-argument', 'Say whether to count, test or send.')
  const note = typeof d.note === 'string' ? d.note.trim().slice(0, NOTE_MAX) : ''

  const db = getFirestore()
  const ref = db.doc(`meetings/${d.meetingId}`)
  const snap = await ref.get()
  if (!snap.exists) throw new HttpsError('not-found', 'That meeting isn’t here anymore.')
  const meeting = snap.data() as MeetingDoc & { sendCount?: number }
  const today = todayInSchool(new Date(now))
  if (mode !== 'count' && meeting.date < today) throw new HttpsError('failed-precondition', 'That meeting already happened.')

  const [people, invites, priv] = await Promise.all([loadPeople(db), loadInvites(db), loadMailPrivate(db)])
  const recipients = meetingRecipients(people, invites)
  if (mode === 'count') return { count: recipients.length }

  const replyTo = priv.replyTo?.trim() || undefined
  const signature = priv.noteSignature?.trim() || DEFAULT_SIGNATURE
  const queue = (id: string, to: string, firstName: string) => {
    const mail = meetingMail({ to, firstName, meeting, today, kind: 'send', note, signature })
    return db.collection('mail').doc(id).create({
      to: mail.to,
      ...(replyTo ? { replyTo } : {}),
      message: { subject: mail.subject, text: mail.text, html: mail.html },
      createdAt: FieldValue.serverTimestamp(),
    })
  }

  if (mode === 'test') {
    const me = people.find((p) => p.uid === caller.uid)
    await queue(`meetingTest-${d.meetingId}-${now}-${caller.uid}`, email, me ? firstNameOf(me) : '')
    return { count: 1 }
  }

  // Guests first, so "It's on your Google Calendar" is true when the email lands. If the
  // calendar fails the emails still go, and the sponsor is told.
  let calendarOk = false
  if (meeting.calendarEventId) {
    try {
      await calendar.addGuests(meeting.calendarEventId, recipients.map((p) => p.email))
      calendarOk = true
    } catch (e) {
      console.error('emailCrew calendar guests failed', d.meetingId, e)
    }
  }

  // A fresh number per send, so sending again after a change makes new mail documents.
  const sendNo = (meeting.sendCount ?? 0) + 1
  let count = 0
  for (const p of recipients) {
    try {
      await queue(`meetingSend-${d.meetingId}-${sendNo}-${p.uid}`, p.email, firstNameOf(p))
      count++
    } catch (e) {
      if ((e as { code?: number }).code !== 6) throw e // already queued: a retried call
    }
  }
  await ref.update({ note, sendCount: sendNo, lastSent: { at: FieldValue.serverTimestamp(), count: recipients.length, by: caller.uid } })
  return { count: recipients.length, queued: count, calendar: meeting.calendarEventId ? (calendarOk ? 'ok' : 'failed') : 'none' }
}
