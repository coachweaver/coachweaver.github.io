import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { setGlobalOptions } from 'firebase-functions/v2'
import { defineSecret } from 'firebase-functions/params'
import * as v1 from 'firebase-functions/v1'
import { onDocumentWritten } from 'firebase-functions/v2/firestore'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { isSchoolEmail, officerUntilMs, planRoleChange, type Role } from './roles.js'
import { syncSports } from './sports.js'
import { submitDebrief as runDebrief } from './debrief.js'
import { askCoach as runCoach, claudeCall, milestoneCheckIns, postEventCheckIns } from './coach.js'
import { askAboutGame, gameClaudeCall } from './gameCoach.js'
import { googleCalendar, loggingCalendar, syncCalendar, syncMeetingCalendar } from './calendar.js'
import type { MeetingDoc } from '../../shared/meetings.js'
import { runDailyEmails, runMondayStatus } from './email.js'
import { emailCrew as runEmailCrew } from './meetingMail.js'
import { speedDeal as runSpeedDeal } from './speed.js'
import { deliver, gmailSender, loggingSender, CLUB_MAILBOX } from './sendMail.js'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { todayInSchool } from '../../shared/milestones.js'
import { handleEventWrite, handleSegmentWrite, mirrorPerson, refreshAllMilestones } from './planning.js'
import type { PlanEvent, Segment } from '../../shared/types.js'

initializeApp()
setGlobalOptions({ maxInstances: 5 })

const db = getFirestore()

// The Claude API key lives in Secret Manager. Only the coach functions can read it.
const anthropicKey = defineSecret('ANTHROPIC_API_KEY')
// The shared calendar's id stays out of this public repo. Only calendarSync reads it.
const calendarId = defineSecret('CALENDAR_ID')
const onEmulator = process.env.FUNCTIONS_EMULATOR === 'true'
// Google sign-in for the club account (OAuth). The refresh token covers Gmail and Calendar.
// sendMail and calendarSync read these.
const gmailClientId = defineSecret('GMAIL_CLIENT_ID')
const gmailClientSecret = defineSecret('GMAIL_CLIENT_SECRET')
const gmailRefreshToken = defineSecret('GMAIL_REFRESH_TOKEN')

async function readSettings() {
  const snap = await db.doc('settings/app').get()
  const data = snap.data()
  if (!data?.schoolDomain) throw new HttpsError('failed-precondition', 'Settings are missing. Run the seed script.')
  return data as { schoolDomain: string; schoolYearEnd?: string }
}

// Sponsors give out roles. The claim is the source of truth that the security rules read.
// users/{uid}.role is a copy so the roster can show it.
export const setRole = onCall(async (request) => {
  const caller = request.auth
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.')

  const settings = await readSettings()
  const callerIsSponsor =
    caller.token.role === 'sponsor' &&
    caller.token.email_verified === true &&
    isSchoolEmail(caller.token.email, settings.schoolDomain)
  if (!callerIsSponsor) throw new HttpsError('permission-denied', 'Only a sponsor can change roles.')

  const { uid, role } = (request.data ?? {}) as { uid?: unknown; role?: unknown }
  if (typeof uid !== 'string' || uid === '') throw new HttpsError('invalid-argument', 'Pick a person.')

  const userRef = db.doc(`users/${uid}`)
  const userSnap = await userRef.get()
  if (!userSnap.exists) throw new HttpsError('not-found', 'That person hasn’t signed in yet.')
  const previousRole = (userSnap.get('role') as Role | undefined) ?? 'viewer'

  const plan = planRoleChange({ callerUid: caller.uid, targetUid: uid, role, schoolYearEnd: settings.schoolYearEnd })
  if (!plan.ok) throw new HttpsError('failed-precondition', plan.reason)

  await getAuth().setCustomUserClaims(uid, plan.claims)
  await userRef.update({
    role,
    // Members and officers are the club roster. Sponsors and viewers are not.
    onRoster: role === 'member' || role === 'officer',
    officerUntil: plan.officerUntil === null ? null : Timestamp.fromMillis(plan.officerUntil),
    // The app watches this and refreshes the person's sign-in so the new role applies right away.
    roleUpdatedAt: FieldValue.serverTimestamp(),
  })

  // previousRole lets the roster's undo toast put things back.
  return { role, previousRole }
})

// Creates the roster record the first time a school account signs in. Everyone starts as a
// Viewer, unless a sponsor invited their email: then they start as a Member, and the invite
// is deleted. Accounts outside the school domain get no record (the app signs them out).
export const onUserCreated = v1.auth.user().onCreate(async (user) => {
  const settings = await readSettings()
  if (!isSchoolEmail(user.email, settings.schoolDomain)) return
  const email = String(user.email).toLowerCase()
  const inviteRef = db.doc(`invites/${email}`)
  const userRef = db.doc(`users/${user.uid}`)
  // An invite only counts for a brand new record. The claim goes on first, so when the app
  // sees roleUpdatedAt and refreshes the sign-in, the Member role is already there.
  const inviteSnap = await inviteRef.get()
  const invited = inviteSnap.exists && !(await userRef.get()).exists
  const inv = invited ? inviteSnap.data()! : {}
  // An invite can make someone a Sponsor, an Officer (through the end of the school year) or a
  // Member. Only sponsors can write invites (the rules say so).
  const sponsor = inv.role === 'sponsor'
  const officer = !sponsor && inv.role === 'officer' && !!settings.schoolYearEnd
  const until = officer ? officerUntilMs(settings.schoolYearEnd!) : null
  const role = invited ? (sponsor ? 'sponsor' : officer ? 'officer' : 'member') : 'viewer'
  if (invited) await getAuth().setCustomUserClaims(user.uid, sponsor ? { role: 'sponsor' } : officer ? { role: 'officer', officerUntil: until } : { role: 'member' })
  // A name the sponsor typed wins over the Google account's.
  const first = String(inv.firstName ?? '').trim()
  const last = String(inv.lastName ?? '').trim()
  // A sponsor can be shown by another name ("Ms. Meyers"), in place of first and last.
  const shownAs = String(inv.shownAs ?? '').trim()
  const sponsorName = shownAs || [first, last].filter(Boolean).join(' ') || String(inv.name ?? '').trim()
  // create() never overwrites. If a record already exists (the first-sponsor script, or a
  // sponsor got there first), it wins and this does nothing.
  try {
    await userRef.create({
      displayName: sponsorName || user.displayName || email.split('@')[0] || 'New student',
      ...(first ? { firstName: first } : {}),
      ...(last ? { lastName: last } : {}),
      ...(shownAs ? { shownAs } : {}),
      email: user.email,
      role,
      team: null,
      teams: [],
      onRoster: invited && !sponsor,
      officerUntil: until === null ? null : Timestamp.fromMillis(until),
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      // The app refreshes the sign-in when this changes, so the Member role applies at once.
      ...(invited ? { roleUpdatedAt: FieldValue.serverTimestamp() } : {}),
    })
    if (invited) await inviteRef.delete()
  } catch (e) {
    if ((e as { code?: number }).code !== 6) throw e // 6 = the record already exists
  }
})

// ---------- Planning (Phase 3) ----------

export const onSegmentWrite = onDocumentWritten('events/{eventId}/segments/{segId}', async (e) => {
  const after = e.data?.after
  await handleSegmentWrite(
    e.params.eventId,
    after?.ref ?? db.doc(`events/${e.params.eventId}/segments/${e.params.segId}`),
    after?.exists ? (after.data() as Segment) : undefined,
  )
})

export const onEventWrite = onDocumentWritten('events/{eventId}', async (e) => {
  const before = e.data?.before
  const after = e.data?.after
  await handleEventWrite(
    db.doc(`events/${e.params.eventId}`),
    before?.exists ? (before.data() as PlanEvent) : undefined,
    after?.exists ? (after.data() as PlanEvent) : undefined,
  )
})

// 6 a.m. school time, every day: milestone statuses, then the coach's check-ins.
export const milestoneStatus = onSchedule(
  { schedule: 'every day 06:00', timeZone: 'America/New_York', secrets: [anthropicKey], timeoutSeconds: 540 },
  async () => {
    await refreshAllMilestones()
    await milestoneCheckIns(claudeCall(anthropicKey.value()))
    await postEventCheckIns()
  },
)

export const onUserWrite = onDocumentWritten('users/{uid}', async (e) => {
  const after = e.data?.after
  await mirrorPerson(e.params.uid, after?.exists ? (after.data() as Record<string, unknown>) : undefined)
})

// The athletics schedule, twice a day so the AD's morning and afternoon changes both show.
export const sportsSync = onSchedule({ schedule: '0 6,15 * * *', timeZone: 'America/New_York' }, async () => {
  await syncSports()
})

// ---------- Debrief (Phase 4) ----------

export const submitDebrief = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  const settings = await readSettings()
  return runDebrief({ uid: request.auth.uid, token: request.auth.token as Record<string, unknown> }, request.data, settings.schoolDomain)
})

// ---------- AI coach (Phase 5) ----------

export const askCoach = onCall({ secrets: [anthropicKey], timeoutSeconds: 120 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  const settings = await readSettings()
  return runCoach(
    { uid: request.auth.uid, token: request.auth.token as Record<string, unknown> },
    request.data,
    claudeCall(anthropicKey.value()),
    settings.schoolDomain,
  )
})

// Kevin on a game card the crew is writing. Any club member can ask.
export const gameCoach = onCall({ secrets: [anthropicKey], timeoutSeconds: 120 }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  const settings = await readSettings()
  return askAboutGame({ uid: request.auth.uid, token: request.auth.token as Record<string, unknown> }, request.data, gameClaudeCall(anthropicKey.value()), settings.schoolDomain)
})

// ---------- Integrations (Phase 6) ----------

// Adds, moves or removes the event and its milestones on the shared calendar, signed in as
// the club account. On the emulators it only logs, so tests never touch the real calendar.
export const calendarSync = onDocumentWritten(
  { document: 'events/{eventId}', secrets: [calendarId, gmailClientId, gmailClientSecret, gmailRefreshToken] },
  async (e) => {
    const before = e.data?.before
    const after = e.data?.after
    await syncCalendar(
      db.doc(`events/${e.params.eventId}`),
      before?.exists ? (before.data() as PlanEvent) : undefined,
      after?.exists ? (after.data() as PlanEvent) : undefined,
      onEmulator
        ? loggingCalendar()
        : googleCalendar(calendarId.value(), {
            clientId: gmailClientId.value(),
            clientSecret: gmailClientSecret.value(),
            refreshToken: gmailRefreshToken.value(),
          }),
    )
  },
)

// The same for team meetings: one entry each, with the room as the location.
export const meetingCalendarSync = onDocumentWritten(
  { document: 'meetings/{meetingId}', secrets: [calendarId, gmailClientId, gmailClientSecret, gmailRefreshToken] },
  async (e) => {
    const before = e.data?.before
    const after = e.data?.after
    await syncMeetingCalendar(
      db.doc(`meetings/${e.params.meetingId}`),
      before?.exists ? (before.data() as MeetingDoc) : undefined,
      after?.exists ? (after.data() as MeetingDoc) : undefined,
      onEmulator
        ? loggingCalendar()
        : googleCalendar(calendarId.value(), {
            clientId: gmailClientId.value(),
            clientSecret: gmailClientSecret.value(),
            refreshToken: gmailRefreshToken.value(),
          }),
    )
  },
)

// A sponsor emails the crew about a meeting: count, a test to themselves, or the real send,
// which also adds everyone as a guest on the meeting's calendar entry.
export const emailCrew = onCall(
  { secrets: [calendarId, gmailClientId, gmailClientSecret, gmailRefreshToken], timeoutSeconds: 120 },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
    const { schoolDomain } = await readSettings()
    return runEmailCrew(
      { uid: request.auth.uid, token: request.auth.token as Record<string, unknown> },
      request.data,
      onEmulator
        ? loggingCalendar()
        : googleCalendar(calendarId.value(), {
            clientId: gmailClientId.value(),
            clientSecret: gmailClientSecret.value(),
            refreshToken: gmailRefreshToken.value(),
          }),
      schoolDomain,
    )
  },
)

// 7 a.m. school time, every day: owner reminders and the day 2 debrief reminder.
export const dailyEmails = onSchedule({ schedule: 'every day 07:00', timeZone: 'America/New_York', timeoutSeconds: 300 }, async () => {
  const run = await runDailyEmails(db, todayInSchool())
  console.log('dailyEmails', run)
})

// 7 a.m. Mondays: the sponsor status email.
export const mondayStatus = onSchedule({ schedule: 'every monday 07:00', timeZone: 'America/New_York' }, async () => {
  const run = await runMondayStatus(db, todayInSchool())
  console.log('mondayStatus', run)
})

// Sends each new mail document from the club account. On the emulators it only logs.
export const sendMail = onDocumentCreated(
  { document: 'mail/{mailId}', secrets: [gmailClientId, gmailClientSecret, gmailRefreshToken] },
  async (e) => {
    if (!e.data) return
    const { schoolDomain } = await readSettings()
    const sender = onEmulator
      ? loggingSender()
      : gmailSender({
          user: `${CLUB_MAILBOX}@${schoolDomain}`,
          clientId: gmailClientId.value(),
          clientSecret: gmailClientSecret.value(),
          refreshToken: gmailRefreshToken.value(),
        })
    await deliver(e.data.ref, sender, schoolDomain)
  },
)

// When each person last signed in, for the roster. Sign-in times live in Firebase Auth, which
// only the server can read. Sponsors and officers (who open the roster to set teams) only.
export const rosterSignIns = onCall(async (request) => {
  const caller = request.auth
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.')
  const settings = await readSettings()
  const role = caller.token.role
  if ((role !== 'sponsor' && role !== 'officer') || caller.token.email_verified !== true || !isSchoolEmail(caller.token.email, settings.schoolDomain)) {
    throw new HttpsError('permission-denied', 'Only sponsors and officers can see sign-in times.')
  }
  const uids = (await db.collection('users').select().get()).docs.map((d) => d.id)
  const out: Record<string, number | null> = {}
  for (let i = 0; i < uids.length; i += 100) {
    const { users } = await getAuth().getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })))
    for (const u of users) out[u.uid] = u.metadata.lastSignInTime ? Date.parse(u.metadata.lastSignInTime) : null
  }
  return { lastSignIn: out }
})

// ---------- Pep Rally Speed Dating ----------

// Deals the next round of 5 blind dates, balanced across everyone playing.
export const speedDeal = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Sign in first.')
  const settings = await readSettings()
  return runSpeedDeal({ uid: request.auth.uid, token: request.auth.token as Record<string, unknown> }, request.data, settings.schoolDomain)
})

// Keeps the lobby's "players joined" count, since players can only read their own record.
export const speedPlayerJoined = onDocumentCreated('speedSessions/{sessionId}/players/{uid}', async (e) => {
  await db.doc(`speedSessions/${e.params.sessionId}`).update({ playerCount: FieldValue.increment(1) })
})
