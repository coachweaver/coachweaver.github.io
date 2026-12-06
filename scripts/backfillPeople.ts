// One time, after deploying onUserWrite: copies everyone already in users/ into people/
// (display name, team and role only, never email). New changes are copied by the function.
//   node scripts/backfillPeople.ts          (emulators)
//   node scripts/backfillPeople.ts --live   (real project)
import { db } from './adminApp.ts'

const users = await db.collection('users').get()
const batch = db.batch()
for (const u of users.docs) {
  const d = u.data()
  batch.set(db.doc(`people/${u.id}`), {
    displayName: d.displayName ?? 'Someone',
    team: d.team ?? null,
    role: d.role ?? 'viewer',
    onRoster: d.onRoster ?? false,
    active: d.active ?? true,
  })
}
await batch.commit()
console.log(`Copied ${users.size} display names into people/.`)
