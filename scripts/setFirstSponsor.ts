// Makes one person a Sponsor. Only needed once, because after that a Sponsor can give out
// roles in the app. The person must have signed in to the app at least once.
//
// Practice on the emulators:   node scripts/setFirstSponsor.ts you@school.org
// Real project (one time):     gcloud auth application-default login
//                              gcloud auth application-default set-quota-project pit-crew-planner
//                              node scripts/setFirstSponsor.ts you@school.org --live
import { FieldValue } from 'firebase-admin/firestore'
import { args, auth, db } from './adminApp.ts'

const email = args[0]
if (!email) {
  console.error('Give the email address: node scripts/setFirstSponsor.ts you@school.org')
  process.exit(1)
}

const settings = (await db.doc('settings/app').get()).data()
if (!settings?.schoolDomain) {
  console.error('settings/app is missing. Run node scripts/seedSettings.ts first.')
  process.exit(1)
}
const domain = String(settings.schoolDomain).toLowerCase()
const parts = email.toLowerCase().split('@')
if (parts.length !== 2 || parts[1] !== domain) {
  console.error(`Only a ${domain} account can be a Sponsor.`)
  process.exit(1)
}

let user
try {
  user = await auth.getUserByEmail(email)
} catch {
  console.error(`${email} hasn't signed in to the app yet. Sign in once, then run this again.`)
  process.exit(1)
}

await auth.setCustomUserClaims(user.uid, { role: 'sponsor' })
// People who signed in before the onUserCreated function existed have no record yet, so fill gaps.
const ref = db.doc(`users/${user.uid}`)
const existing = (await ref.get()).data() ?? {}
await ref.set(
  {
    displayName: existing.displayName ?? user.displayName ?? email.split('@')[0],
    email: user.email,
    role: 'sponsor',
    team: existing.team ?? null,
    onRoster: existing.onRoster ?? false,
    officerUntil: null,
    active: true,
    roleUpdatedAt: FieldValue.serverTimestamp(),
  },
  { merge: true },
)

console.log(`${email} is now a Sponsor. Sign out and back in, or reload the app, to see Sponsor controls.`)
