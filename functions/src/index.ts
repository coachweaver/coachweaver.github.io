import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { setGlobalOptions } from 'firebase-functions/v2'
import * as v1 from 'firebase-functions/v1'
import { isSchoolEmail, planRoleChange, type Role } from './roles.js'

initializeApp()
setGlobalOptions({ maxInstances: 5 })

const db = getFirestore()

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

// Creates the roster record the first time a school account signs in. Everyone starts as a Viewer.
// Accounts outside the school domain get no record (the app signs them out).
export const onUserCreated = v1.auth.user().onCreate(async (user) => {
  const settings = await readSettings()
  if (!isSchoolEmail(user.email, settings.schoolDomain)) return
  // create() never overwrites. If a record already exists (the first-sponsor script, or a
  // sponsor got there first), it wins and this does nothing.
  try {
    await db.doc(`users/${user.uid}`).create({
      displayName: user.displayName ?? user.email?.split('@')[0] ?? 'New student',
      email: user.email,
      role: 'viewer',
      team: null,
      onRoster: false,
      officerUntil: null,
      active: true,
      createdAt: FieldValue.serverTimestamp(),
    })
  } catch (e) {
    if ((e as { code?: number }).code !== 6) throw e // 6 = the record already exists
  }
})
