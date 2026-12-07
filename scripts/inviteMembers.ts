// Invites club members by school email. Paste the list on standard input, so it never goes
// in a file. "Name <email>" and bare emails both work.
// Anyone who already signed in as a Viewer becomes a Member now. Officers, sponsors and
// members keep their role. Everyone else gets an invite and becomes a Member on first sign-in.
//
// Emulators:     node scripts/inviteMembers.ts < list.txt
// Real project:  pbpaste | node scripts/inviteMembers.ts --live
import { FieldValue } from 'firebase-admin/firestore'
import { parseInvites } from '../shared/invites.ts'
import { auth, db } from './adminApp.ts'

const chunks: Buffer[] = []
for await (const c of process.stdin) chunks.push(c as Buffer)
const domain = String((await db.doc('settings/app').get()).get('schoolDomain') ?? '')
if (!domain) throw new Error('settings/app is missing. Run node scripts/seedSettings.ts first.')
const { invites, rejected } = parseInvites(Buffer.concat(chunks).toString('utf8'), domain)

let invited = 0
let promoted = 0
let kept = 0
for (const i of invites) {
  const user = await auth.getUserByEmail(i.email).catch(() => null)
  const record = user ? await db.doc(`users/${user.uid}`).get() : null
  if (user && record?.exists) {
    const role = record.get('role') ?? 'viewer'
    if (role !== 'viewer') {
      kept++
      continue
    }
    await auth.setCustomUserClaims(user.uid, { role: 'member' })
    await record.ref.update({ role: 'member', onRoster: true, officerUntil: null, roleUpdatedAt: FieldValue.serverTimestamp() })
    promoted++
    continue
  }
  await db.doc(`invites/${i.email}`).set({ email: i.email, name: i.name, role: 'member', invitedBy: 'script', invitedAt: FieldValue.serverTimestamp() })
  invited++
}
console.log(`${invites.length} emails: ${invited} invited, ${promoted} made Members now, ${kept} already in the club.`)
if (rejected.length) console.log(`Skipped ${rejected.length} that aren't ${domain} emails.`)
