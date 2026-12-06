// End-to-end check of the Phase 3 functions on the emulators (run `npm run emulators` first,
// then seedSettings.ts and devUsers.ts):   node tests/e2e/planningFunctions.ts
import { db, live } from '../../scripts/adminApp.ts'

if (live) throw new Error('Emulators only')
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function until<T>(label: string, read: () => Promise<T>, ok: (v: T) => boolean): Promise<T> {
  for (let i = 0; i < 40; i++) {
    const v = await read()
    if (ok(v)) return v
    await wait(250)
  }
  throw new Error(`Timed out waiting for: ${label}`)
}
const check = (label: string, cond: boolean) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`)
  if (!cond) process.exitCode = 1
}

const ev = db.collection('events').doc()
await ev.set({ type: 'pepRally', title: 'E2E rally', date: '2027-01-15', goals: ['Loud'], status: 'Planning' })

const ms = await until('milestones', async () => (await ev.collection('milestones').get()).docs, (d) => d.length === 6)
const kickoff = ms.find((m) => m.id === 'kickoff')!.data()
check('six milestones are created from the date', ms.length === 6 && kickoff.dueDate === '2026-12-25')

const seg = ev.collection('segments').doc()
await seg.set({ order: 1, type: 'info', status: 'notReady', title: 'Tickets', minutes: 3 })
const s1 = await until('missingFields', async () => (await seg.get()).data()!, (d) => Array.isArray(d.missingFields))
check('missingFields is computed for a new segment', s1.missingFields.includes('speaker') && s1.missingFields.includes('minutes'))

const sum = await until('summary', async () => (await ev.get()).data()!, (d) => d.summary?.segmentsTotal === 1)
check('the event summary counts the segment', sum.summary.minutesUsed === 3 && sum.summary.segmentsReady === 0)

await seg.update({ minutes: 2, ownerUid: 'u', energy: 3, crowdRole: 'watch', crowdAction: 'Listen', transitionOut: 'Music', speaker: 'Principal', keyMessage: 'Buy tickets', status: 'ready' })
const s2 = await until('missingFields cleared', async () => (await seg.get()).data()!, (d) => d.missingFields?.length === 0)
check('missingFields empties when the segment is complete', s2.missingFields.length === 0)
const sum2 = await until('summary ready', async () => (await ev.get()).data()!, (d) => d.summary?.segmentsReady === 1)
check('the summary sees it Ready', sum2.summary.segmentsReady === 1 && sum2.summary.overClock === false)

await ev.update({ status: 'Ready', signedOffBy: 'sponsor' })
await seg.update({ status: 'notReady' })
const back = await until('event back to Planning', async () => (await ev.get()).data()!, (d) => d.status === 'Planning')
check('an event goes back to Planning and loses sign-off when a segment drops', back.signedOffBy === null)

await ev.collection('milestones').doc('kickoff').update({ status: 'done', doneAt: new Date() })
await ev.update({ date: '2027-01-22' })
const moved = await until('milestones moved', async () => (await ev.collection('milestones').doc('drafts').get()).data()!, (d) => d.dueDate === '2027-01-08')
const kick2 = (await ev.collection('milestones').doc('kickoff').get()).data()!
check('changing the date moves the milestones and keeps done ones done', moved.dueDate === '2027-01-08' && kick2.status === 'done' && kick2.dueDate === '2027-01-01')

await ev.delete()
const gone = await until('cleanup', async () => (await ev.collection('segments').get()).size + (await ev.collection('milestones').get()).size, (n) => n === 0)
check('deleting an event removes everything under it', gone === 0)

const anyUser = (await db.collection('users').limit(1).get()).docs[0]
await anyUser.ref.update({ team: 'Promo' })
const person = await until('people mirror', async () => (await db.doc(`people/${anyUser.id}`).get()).data(), (d) => d?.team === 'Promo')
check('people/ mirrors the name and team, with no email', !!person && !('email' in person))
