// The 7 a.m. emails. These jobs only write documents to `mail`. The sendMail function
// watches `mail` and sends each one from the club's school email account.
// Each mail document has a fixed id (kind, date, person), and create() refuses to overwrite,
// so a job that runs twice never sends the same email twice.
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore'
import { addDays } from '../../shared/milestones.js'
import {
  debriefEmail,
  debriefNonSubmitters,
  meetingEmail,
  digestEmail,
  eventStatus,
  ownerDigests,
  sponsorEmail,
  type Email,
  type Person,
  type ReminderEvent,
  type ReminderMilestone,
  type ReminderTask,
} from '../../shared/reminders.js'
import type { MilestoneKey, MilestoneStatus, Team } from '../../shared/types.js'
import { agendaLines, clockTime, meetingInvitees } from '../../shared/meetings.js'

const ALREADY_EXISTS = 6

// Returns true if this email is new, false if it was already queued.
async function queue(db: Firestore, id: string, email: Email): Promise<boolean> {
  try {
    await db.collection('mail').doc(id).create({
      to: email.to,
      message: { subject: email.subject, text: email.text, html: email.html },
      createdAt: FieldValue.serverTimestamp(),
    })
    return true
  } catch (e) {
    if ((e as { code?: number }).code === ALREADY_EXISTS) return false
    throw e
  }
}

async function loadPeople(db: Firestore): Promise<Person[]> {
  const snap = await db.collection('users').get()
  return snap.docs.map((d) => {
    const u = d.data()
    const until = u.officerUntil
    return {
      uid: d.id,
      displayName: String(u.displayName ?? ''),
      email: String(u.email ?? ''),
      role: (u.role ?? 'viewer') as Person['role'],
      team: (u.team ?? null) as Team | null,
      active: u.active !== false,
      officerUntil: until instanceof Timestamp ? until.toMillis() : typeof until === 'number' ? until : null,
    }
  })
}

// Events from `fromDate` on, with their open tasks and milestones.
async function loadPlanning(db: Firestore, fromDate: string) {
  const snap = await db.collection('events').where('date', '>=', fromDate).get()
  const events: ReminderEvent[] = []
  const tasks: ReminderTask[] = []
  const milestones: ReminderMilestone[] = []
  for (const e of snap.docs) {
    // A demo event never sends reminders or shows in the sponsor status email.
    if (e.get('demo') === true) continue
    events.push({ id: e.id, title: String(e.get('title') ?? 'Untitled event'), date: e.get('date') })
    const [t, m] = await Promise.all([e.ref.collection('tasks').get(), e.ref.collection('milestones').get()])
    for (const d of t.docs) {
      const x = d.data()
      tasks.push({ eventId: e.id, title: String(x.title ?? 'Untitled task'), ownerUid: x.ownerUid || undefined, ownerTeam: x.ownerTeam || undefined, dueAt: x.dueAt || undefined, done: x.done === true })
    }
    for (const d of m.docs) {
      const x = d.data()
      milestones.push({ eventId: e.id, key: d.id as MilestoneKey, dueDate: x.dueDate, status: x.status as MilestoneStatus })
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date))
  return { events, tasks, milestones }
}

export type EmailRun = { owner: number; debrief: number; meeting: number; skipped: number }

// Every morning: one email per person with tasks or milestones due in 2 days or overdue,
// then the debrief reminder for any event whose debrief closes today.
export async function runDailyEmails(db: Firestore, today: string, now = Date.now()): Promise<EmailRun> {
  const run: EmailRun = { owner: 0, debrief: 0, meeting: 0, skipped: 0 }
  const people = await loadPeople(db)
  // Look back a week so overdue work on an event that just happened still shows.
  const { events, tasks, milestones } = await loadPlanning(db, addDays(today, -7))

  for (const d of ownerDigests({ today, now, events, tasks, milestones, people })) {
    if (await queue(db, `owner-${today}-${d.person.uid}`, digestEmail(d, today))) run.owner++
    else run.skipped++
  }

  for (const m of milestones) {
    if (m.key !== 'debriefClose' || m.dueDate !== today) continue
    const event = events.find((e) => e.id === m.eventId)!
    const subs = await db.collection(`events/${event.id}/debriefSubmissions`).get()
    const submitted = new Set(subs.docs.map((d) => d.id))
    for (const p of debriefNonSubmitters(people, submitted, now)) {
      if (await queue(db, `debrief-${event.id}-${p.uid}`, debriefEmail(p, event))) run.debrief++
      else run.skipped++
    }
  }

  // Team meetings today: a reminder to everyone in the crew. The date is in the id, so a
  // meeting moved to another day gets a fresh reminder on its new day.
  const meetings = await db.collection('meetings').where('date', '==', today).get()
  // Invited members who haven't signed in yet still hear about meetings.
  const invited: Person[] = meetings.empty
    ? []
    : (await db.collection('invites').get()).docs.map((d) => ({
        uid: `invite-${d.id}`,
        displayName: String(d.get('name') ?? ''),
        email: String(d.get('email') ?? d.id),
        role: 'member' as const,
        team: null,
        active: true,
        officerUntil: null,
      }))
  for (const m of meetings.docs) {
    const x = m.data()
    const time = /^\d\d:\d\d$/.test(x.startTime ?? '') ? clockTime(x.startTime) : 'the usual time'
    for (const p of meetingInvitees([...people, ...invited])) {
      const email = meetingEmail(p, { title: String(x.title ?? 'Team meeting'), place: String(x.place ?? '') }, time, agendaLines(x.agenda))
      if (await queue(db, `meeting-${m.id}-${today}-${p.uid}`, email)) run.meeting++
      else run.skipped++
    }
  }
  return run
}

// Mondays: each active sponsor gets every upcoming event marked On track or Behind.
export async function runMondayStatus(db: Firestore, today: string): Promise<{ sent: number; skipped: number }> {
  const people = await loadPeople(db)
  const { events, tasks, milestones } = await loadPlanning(db, today)
  const reports = events.map((e) => eventStatus(e, milestones, tasks, today))
  let sent = 0
  let skipped = 0
  for (const s of people.filter((p) => p.active && p.role === 'sponsor' && p.email)) {
    if (await queue(db, `status-${today}-${s.uid}`, sponsorEmail(s, reports))) sent++
    else skipped++
  }
  return { sent, skipped }
}
