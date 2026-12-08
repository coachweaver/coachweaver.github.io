// Prints the crew's open feedback (bugs, ideas, notes) for Claude at the start of a session.
// It shows each sender's role, never their name, and saves nothing to disk, so student data
// stays in Firestore. Sponsors see names in the app.
//   node scripts/feedback.ts --live     real data
//   node scripts/feedback.ts            the local emulator
import { db } from './adminApp.ts'

const snap = await db.collection('feedback').where('status', '==', 'new').get()
if (snap.empty) {
  console.log('No open feedback.')
} else {
  const roles = new Map<string, string>()
  const items = snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as { kind: string; text: string; createdBy: string; createdAt?: FirebaseFirestore.Timestamp }) }))
    .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0))
  for (const f of items) {
    if (!roles.has(f.createdBy)) {
      const u = await db.doc(`users/${f.createdBy}`).get()
      const r = (u.get('role') as string | undefined) ?? 'member'
      roles.set(f.createdBy, r[0].toUpperCase() + r.slice(1))
    }
  }
  console.log(`${items.length} open:`)
  for (const f of items) {
    const day = f.createdAt ? f.createdAt.toDate().toISOString().slice(0, 10) : 'unknown date'
    console.log(`\n[${f.kind}] ${day}, from a ${roles.get(f.createdBy)} (id ${f.id})\n${f.text}`)
  }
}
process.exit(0)
