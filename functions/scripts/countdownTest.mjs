// The Phase 6 done check: one full countdown sends the right emails and calendar entries.
// Emulators only. Start the Firestore emulator (`npm run emulators` from the project folder),
// then from the functions folder:   npm run build && node scripts/countdownTest.mjs
//
// It uses its own emulator project (demo-countdown), so no Cloud Function fires on its data and
// nothing touches the real calendar or sends a real email. It steps through every day from
// Kickoff to the day after the debrief closes, runs the 7 a.m. jobs as if it were that day,
// and prints each day's emails. Then it checks the rules a computer can check.
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'
import { runDailyEmails, runMondayStatus } from '../lib/functions/src/email.js'
import { loggingCalendar, syncCalendar } from '../lib/functions/src/calendar.js'
import { deliver, loggingSender } from '../lib/functions/src/sendMail.js'
import { addDays, milestoneDates, milestoneStatus, MILESTONE_ORDER } from '../lib/shared/milestones.js'

const PROJECT = 'demo-countdown'
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080'
const host = process.env.FIRESTORE_EMULATOR_HOST
initializeApp({ projectId: PROJECT })
const db = getFirestore()

let failed = 0
const check = (label, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
  if (!ok) failed++
}

// Start clean.
const wipe = await fetch(`http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
if (!wipe.ok) throw new Error(`Is the Firestore emulator running on ${host}? (${wipe.status})`)

const offsets = { kickoff: -21, drafts: -14, ready: -7, rehearsal: -3, lock: -1, debriefClose: 2 }
await db.doc('settings/app').set({ eventTypes: { pepRally: { totalMin: 30, milestoneOffsets: offsets }, homeGame: { milestoneOffsets: offsets } } })

const officerUntil = Timestamp.fromMillis(Date.UTC(2027, 4, 15, 4))
const users = {
  s1: { displayName: 'Sam Sponsor', email: 's1@school.test', role: 'sponsor', team: null },
  o1: { displayName: 'Olive Officer', email: 'o1@school.test', role: 'officer', team: 'Production', officerUntil },
  m1: { displayName: 'Max Member', email: 'm1@school.test', role: 'member', team: 'Promo' },
  m2: { displayName: 'Mia Member', email: 'm2@school.test', role: 'member', team: 'Promo' },
  v1: { displayName: 'Val Viewer', email: 'v1@school.test', role: 'viewer', team: 'Promo' },
}
for (const [uid, u] of Object.entries(users)) await db.doc(`users/${uid}`).set({ officerUntil: null, active: true, ...u })

// A pep rally on Friday, Jan 15, 2027.
const EVENT_DATE = '2027-01-15'
const ev = db.collection('events').doc('rally')
const event = { type: 'pepRally', title: 'Winter rally', date: EVENT_DATE, startTime: '14:45', goals: ['Loud'], status: 'Planning' }
await ev.set(event)
const dates = milestoneDates(EVENT_DATE, offsets)
// The day officers mark each milestone done. Ready is finished 4 days late.
const doneOn = { kickoff: dates.kickoff, drafts: dates.drafts, ready: '2027-01-12', rehearsal: dates.rehearsal, lock: dates.lock, debriefClose: dates.debriefClose }
const tasks = [
  { id: 'posters', title: 'Posters', ownerTeam: 'Promo', dueAt: '2027-01-06', doneOn: '2027-01-07' },
  { id: 'mic', title: 'Ask about the mic', ownerUid: 'm1', dueAt: '2027-01-13', doneOn: '2027-01-13' },
  { id: 'cones', title: 'Bring cones', ownerUid: 'o1', dueAt: '2027-01-10', doneOn: null },
]

// ---------- The countdown ----------

const isMonday = (d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1
const start = addDays(dates.kickoff, -3)
const end = addDays(dates.debriefClose, 1)
const log = [] // { day, id, to, subject }

for (let day = start; day <= end; day = addDays(day, 1)) {
  // What the 6 a.m. milestone job and the officers would have done by 7 a.m.
  for (const key of MILESTONE_ORDER) {
    const done = doneOn[key] < day // done during an earlier day
    await ev.collection('milestones').doc(key).set({ key, dueDate: dates[key], status: milestoneStatus(dates[key], day, done), doneAt: null })
  }
  for (const t of tasks) await ev.collection('tasks').doc(t.id).set({ title: t.title, ownerUid: t.ownerUid ?? null, ownerTeam: t.ownerTeam ?? null, dueAt: t.dueAt, size: 'S', done: !!t.doneOn && t.doneOn < day })
  if (day === dates.debriefClose) await ev.collection('debriefSubmissions').doc('m1').set({ submittedAt: Timestamp.now() })

  const before = new Set((await db.collection('mail').get()).docs.map((d) => d.id))
  const now = Date.UTC(...day.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)), 12)
  await runDailyEmails(db, day, now)
  if (isMonday(day)) await runMondayStatus(db, day)
  const fresh = (await db.collection('mail').get()).docs.filter((d) => !before.has(d.id))

  // Running the same morning again must queue nothing new.
  const again = await runDailyEmails(db, day, now)
  if (again.owner + again.debrief > 0) check(`${day}: a second run sends nothing`, false)

  if (fresh.length) console.log(`\n${day}${isMonday(day) ? ' (Monday)' : ''}`)
  for (const d of fresh) {
    const m = d.data()
    log.push({ day, id: d.id, to: m.to, subject: m.message.subject, text: m.message.text })
    console.log(`  ${m.to.padEnd(16)} ${m.message.subject}`)
    for (const line of m.message.text.split('\n').filter((l) => l.startsWith('- ') || l.includes(': Behind') || l.includes(': On track'))) console.log(`      ${line}`)
  }
}

// ---------- Email checks ----------

console.log('\nEmail checks')
const perPersonDay = new Map()
for (const m of log.filter((x) => x.id.startsWith('owner-'))) perPersonDay.set(`${m.day} ${m.to}`, (perPersonDay.get(`${m.day} ${m.to}`) ?? 0) + 1)
check('at most one owner email per person per day', [...perPersonDay.values()].every((n) => n === 1))
check('the viewer never gets an email', !log.some((m) => m.to === 'v1@school.test'))
check('the sponsor gets email only on Mondays', log.filter((m) => m.to === 's1@school.test').every((m) => isMonday(m.day)))
check('the sponsor gets every Monday email', log.filter((m) => m.to === 's1@school.test').length === [...Array(40).keys()].map((i) => addDays(start, i)).filter((d) => d <= end && isMonday(d)).length)
const jan11 = log.find((m) => m.day === '2027-01-11' && m.to === 's1@school.test')
check('Monday Jan 11 marks the rally Behind, naming the Ready milestone and the cones', !!jan11 && jan11.text.includes('Winter rally, Fri, Jan 15: Behind') && jan11.text.includes('Ready milestone was due') && jan11.text.includes('"Bring cones"'))
const debrief = log.filter((m) => m.id.startsWith('debrief-'))
check('the debrief reminder goes once, on the day it closes, only to the member who has not answered', debrief.length === 1 && debrief[0].day === dates.debriefClose && debrief[0].to === 'm2@school.test')
const officerDays = log.filter((m) => m.to === 'o1@school.test').map((m) => m.day)
check('the officer hears about Kickoff 2 days early', officerDays.includes(addDays(dates.kickoff, -2)))
check('the officer hears about the overdue cones every day after they were due', [...Array(5).keys()].every((i) => officerDays.includes(addDays('2027-01-11', i))))
const promo = log.filter((m) => m.to === 'm2@school.test' && m.text.includes('Posters')).map((m) => m.day)
check('the Promo team hears about Posters from 2 days before until it is done', JSON.stringify(promo) === JSON.stringify(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07']))
check('no email has an em dash or a semicolon', !log.some((m) => /[—;]/.test(m.subject + m.text)))

// ---------- Sending checks ----------

console.log('\nSending')
const sent = []
const sender = loggingSender((msg) => sent.push(msg))
const first = db.collection('mail').doc(log[0].id)
check('a queued email is sent from the club account and marked sent', (await deliver(first, sender, 'school.test')) === 'sent' && sent[0]?.includes('from Pit Crew <pitcrew@school.test>') && (await first.get()).get('delivery.state') === 'sent')
check('the same email is never sent twice', (await deliver(first, sender, 'school.test')) === 'skipped' && sent.length === 1)
const outside = db.collection('mail').doc('outside')
await outside.set({ to: 'kid@gmail.com', message: { subject: 'x', text: 'y' } })
check('an address outside the school is refused and marked error', (await deliver(outside, sender, 'school.test')) === 'error' && sent.length === 1 && (await outside.get()).get('delivery.state') === 'error')
const failing = db.collection('mail').doc('failing')
await failing.set({ to: 'm1@school.test', message: { subject: 'x', text: 'y' } })
await deliver(failing, async () => { throw new Error('Gmail said no') }, 'school.test')
check('a Gmail failure is recorded on the email', (await failing.get()).get('delivery.error') === 'Gmail said no')

// ---------- Calendar checks ----------

console.log('\nCalendar')
const calls = []
const api = loggingCalendar((msg) => {
  calls.push(msg)
  console.log(`  ${msg}`)
})
const read = async () => (await ev.get()).data()

await syncCalendar(ev, undefined, await read(), api)
const created = await read()
console.log('')
check('a new event adds 7 entries (the event and 6 milestones) and saves their ids', calls.filter((c) => c.includes(' add ')).length === 7 && Object.keys(created.calendarEventIds ?? {}).length === 7)
check('the rally entry starts at 2:45 p.m. school time', calls.some((c) => c.includes('Pep rally: Winter rally') && c.includes('2027-01-15T14:45:00')))
check('the rehearsal entry is on Tuesday, Jan 12', calls.some((c) => c.includes('Rehearsal: Winter rally') && c.includes('2027-01-12')))

calls.length = 0
await syncCalendar(ev, event, created, api)
check('saving the ids back changes nothing on the calendar', calls.length === 0)

calls.length = 0
await ev.update({ date: '2027-01-22' })
await syncCalendar(ev, created, await read(), api)
check('moving the date updates all 7 entries in place', calls.length === 7 && calls.every((c) => c.includes(' update ')))
check('the rehearsal moves to Tuesday, Jan 19', calls.some((c) => c.includes('Rehearsal') && c.includes('2027-01-19')))

calls.length = 0
const last = await read()
await ev.delete()
await syncCalendar(ev, last, undefined, api)
check('deleting the event removes all 7 entries', calls.length === 7 && calls.every((c) => c.includes(' delete ')))

console.log(failed ? `\n${failed} check(s) failed.` : '\nAll checks passed.')
process.exitCode = failed ? 1 : 0
