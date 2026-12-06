// Emulators only: creates fake school accounts, one per role, so every role can be tried
// in the browser. They show up in the emulator's "Sign in with Google" window.
//   node scripts/devUsers.ts      (with `npm run emulators` running)
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { auth, db, live } from './adminApp.ts'

if (live) {
  console.error('devUsers.ts only runs on the emulators.')
  process.exit(1)
}

const settings = (await db.doc('settings/app').get()).data()
if (!settings) {
  console.error('Run node scripts/seedSettings.ts first.')
  process.exit(1)
}
const domain = settings.schoolDomain as string
const yearEnd = new Date(`${settings.schoolYearEnd}T23:59:59-04:00`).getTime()

const people = [
  { uid: 'dev-sponsor', name: 'Sam Sponsor', role: 'sponsor', team: null },
  { uid: 'dev-officer', name: 'Olivia Officer', role: 'officer', team: 'Production' },
  { uid: 'dev-member', name: 'Marco Member', role: 'member', team: 'Game Masters' },
  { uid: 'dev-member2', name: 'Maya Member', role: 'member', team: 'Promo' },
  { uid: 'dev-viewer', name: 'Vera Viewer', role: 'viewer', team: null },
] as const

for (const p of people) {
  const email = `${p.uid}@${domain}`
  // Signs the account in with a fake Google token, the same way the emulator's popup does.
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestUri: 'http://localhost',
        returnSecureToken: true,
        postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub: p.uid, email, email_verified: true, name: p.name }))}&providerId=google.com`,
      }),
    },
  )
  const { localId } = (await res.json()) as { localId: string }
  const officerUntil = p.role === 'officer' ? yearEnd : null
  await auth.setCustomUserClaims(localId, p.role === 'viewer' ? null : { role: p.role, ...(officerUntil ? { officerUntil } : {}) })
  await db.doc(`users/${localId}`).set({
    displayName: p.name,
    email,
    role: p.role,
    team: p.team,
    onRoster: p.role !== 'viewer',
    officerUntil: officerUntil ? Timestamp.fromMillis(officerUntil) : null,
    active: true,
    roleUpdatedAt: FieldValue.serverTimestamp(),
  })
  console.log(`${p.role.padEnd(8)} ${email}`)
}
