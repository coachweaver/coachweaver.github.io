// A finished demo pep rally for showing the app at a club meeting. It's marked demo, so it
// stays off the shared calendar and out of every email. Every segment is owned by the first
// sponsor and filled in, so the whole show is Ready and fits 26 minutes, the real club setting.
//
// Emulators:     node scripts/demoRally.ts
// Real project:  node scripts/demoRally.ts --live
// Remove it:     node scripts/demoRally.ts --remove [--live]
import { FieldValue } from 'firebase-admin/firestore'
import type { Segment } from '../shared/types.ts'
import { db } from './adminApp.ts'

const ID = 'demo-rally'
const ref = db.doc(`events/${ID}`)

if (process.argv.includes('--remove')) {
  for (const sub of ['segments', 'milestones', 'tasks', 'coordination', 'coachNotes']) {
    const snap = await ref.collection(sub).get()
    for (const d of snap.docs) await d.ref.delete()
  }
  await ref.delete()
  console.log('Removed the demo pep rally.')
  process.exit(0)
}

const sponsor = (await db.collection('users').where('role', '==', 'sponsor').limit(1).get()).docs[0]
if (!sponsor) throw new Error('No sponsor found. Sign in as a sponsor first.')
const me = sponsor.id

const segments: Segment[] = [
  {
    type: 'hype', order: 1, status: 'ready', title: 'Drumline entrance', minutes: 3, energy: 5,
    crowdRole: 'cheer', crowdAction: 'Stand and clap to the beat', transitionOut: 'Emcee takes the mic on the last drum hit',
    performers: 'Drumline', mediaNone: true, startCue: 'Lights dim and the first drum hits',
  },
  {
    type: 'info', order: 2, status: 'ready', title: 'Welcome', minutes: 1, energy: 3,
    crowdRole: 'watch', crowdAction: 'Find your class section', transitionOut: 'Emcee calls 8 players from each class',
    speaker: 'Emcee', keyMessage: 'Cheer loudest for your class and stay in your section.',
  },
  {
    type: 'game', order: 3, status: 'ready', title: 'Class tug of war', minutes: 7, energy: 5,
    crowdRole: 'play', crowdAction: 'Cheer for your class team', transitionOut: 'Rope comes off the floor while music plays',
    howToPlay: ['Two classes grab the rope, 8 a side', 'Pull on the whistle', 'Drag the flag past your line to win'],
    winCondition: 'First class to win two pulls', players: '8 per class',
    supplies: [{ item: 'Tug of war rope', qty: 1, bringerUid: me }], songNone: true, setupResetOwnerUid: me,
  },
  {
    type: 'game', order: 4, status: 'ready', title: 'Teacher vs student relay', minutes: 6, energy: 4,
    crowdRole: 'cheer', crowdAction: 'Pick a side and cheer', transitionOut: 'Emcee brings out the dance team',
    howToPlay: ['Teams of 5 teachers and 5 students', 'Dribble to the cone and back', 'Hand off to the next runner'],
    winCondition: 'Last runner crosses the line first', players: '5 teachers and 5 students',
    supplies: [{ item: 'Basketballs', qty: 2, bringerUid: me }, { item: 'Cones', qty: 4, bringerUid: me }], songNone: true, setupResetOwnerUid: me,
  },
  {
    type: 'hype', order: 5, status: 'ready', title: 'Dance team', minutes: 3, energy: 4,
    crowdRole: 'watch', crowdAction: 'Clap along', transitionOut: 'Band starts the fight song',
    performers: 'Dance team', mediaNone: true, startCue: 'Emcee introduces the dance team',
  },
  {
    type: 'hype', order: 6, status: 'ready', title: 'Fight song finale', minutes: 6, energy: 5,
    crowdRole: 'cheer', crowdAction: 'Stand and sing the fight song', transitionOut: 'Classes leave by section',
    performers: 'Cheer team and band', mediaNone: true, startCue: 'Band plays the first note',
  },
].map((s) => ({ ...s, ownerUid: me }) as Segment)

await ref.set({
  type: 'pepRally',
  title: 'Demo pep rally',
  date: '2027-01-15',
  startTime: '14:15',
  theme: 'Blackout',
  goals: ['Every class cheers at least once', 'End louder than we started'],
  status: 'Planning',
  demo: true,
  createdBy: me,
  createdAt: FieldValue.serverTimestamp(),
})
const old = await ref.collection('segments').get()
for (const d of old.docs) await d.ref.delete()
for (const s of segments) {
  await ref.collection('segments').add({ ...s, missingFields: [], readyBy: me, readyAt: FieldValue.serverTimestamp(), createdBy: me, createdAt: FieldValue.serverTimestamp() })
}
console.log(`Demo pep rally ready: ${segments.length} segments, ${segments.reduce((n, s) => n + (s.minutes ?? 0), 0)} minutes. Open #/events/${ID}`)
