import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Team meetings: the crew reads them, officers and sponsors write them, viewers never see them.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment
const claims: Record<string, Record<string, unknown>> = {
  sponsor: { role: 'sponsor' },
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  expired: { role: 'officer', officerUntil: 1000 },
  member: { role: 'member' },
  viewer: {},
}
const as = (who: keyof typeof claims) =>
  env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()

const meeting = (who: string, extra: Record<string, unknown> = {}) => ({
  title: 'Team meeting',
  date: '2027-01-12',
  startTime: '15:00',
  place: 'Room 104',
  agenda: 'Pick the pep rally theme',
  createdBy: who,
  createdAt: serverTimestamp(),
  ...extra,
})

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(async () => {
  await env?.cleanup()
})
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'settings/app'), { schoolDomain: DOMAIN })
    await setDoc(doc(db, 'meetings/m1'), { title: 'Team meeting', date: '2027-01-05', startTime: '15:00', place: 'Room 104', agenda: '', createdBy: 'officer', calendarEventId: 'cal1' })
  })
})

describe('team meetings', () => {
  it('are read by the crew and never by viewers', async () => {
    for (const who of ['sponsor', 'officer', 'member', 'expired'] as const) {
      await assertSucceeds(getDoc(doc(as(who), 'meetings/m1')))
    }
    await assertFails(getDoc(doc(as('viewer'), 'meetings/m1')))
    await assertFails(getDocs(collection(as('viewer'), 'meetings')))
  })

  it('are created by officers and sponsors only', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'meetings/a'), meeting('officer')))
    await assertSucceeds(setDoc(doc(as('sponsor'), 'meetings/b'), meeting('sponsor', { agenda: '' })))
    await assertFails(setDoc(doc(as('member'), 'meetings/c'), meeting('member')))
    await assertFails(setDoc(doc(as('viewer'), 'meetings/d'), meeting('viewer')))
    await assertFails(setDoc(doc(as('expired'), 'meetings/e'), meeting('expired')))
  })

  it('need a title, a date, a time and a place, and nothing extra', async () => {
    const o = as('officer')
    await assertFails(setDoc(doc(o, 'meetings/x1'), meeting('officer', { title: ' ' })))
    await assertFails(setDoc(doc(o, 'meetings/x2'), meeting('officer', { date: 'Jan 12' })))
    await assertFails(setDoc(doc(o, 'meetings/x3'), meeting('officer', { startTime: '3pm' })))
    await assertFails(setDoc(doc(o, 'meetings/x4'), meeting('officer', { place: '' })))
    await assertFails(setDoc(doc(o, 'meetings/x5'), meeting('officer', { agenda: 'x'.repeat(2001) })))
    await assertFails(setDoc(doc(o, 'meetings/x6'), meeting('officer', { segments: [] })))
    await assertFails(setDoc(doc(o, 'meetings/x7'), meeting('sponsor')))
    await assertFails(setDoc(doc(o, 'meetings/x8'), meeting('officer', { calendarEventId: 'fake' })))
    await assertFails(setDoc(doc(o, 'meetings/x9'), meeting('officer', { lastSent: { count: 18 } })))
    await assertFails(setDoc(doc(o, 'meetings/x10'), meeting('officer', { note: 'x'.repeat(501) })))
  })

  it('are edited and deleted by officers and sponsors only', async () => {
    await assertSucceeds(updateDoc(doc(as('officer'), 'meetings/m1'), { place: 'Library', agenda: 'Rally theme' }))
    await assertFails(updateDoc(doc(as('member'), 'meetings/m1'), { place: 'Gym' }))
    await assertFails(updateDoc(doc(as('officer'), 'meetings/m1'), { startTime: 'noon' }))
    await assertFails(updateDoc(doc(as('officer'), 'meetings/m1'), { createdBy: 'officer2' }))
    await assertFails(updateDoc(doc(as('officer'), 'meetings/m1'), { calendarEventId: 'other' }))
    // Only the emailCrew function records a send.
    await assertFails(updateDoc(doc(as('sponsor'), 'meetings/m1'), { lastSent: { count: 99 } }))
    await assertFails(updateDoc(doc(as('sponsor'), 'meetings/m1'), { sendCount: 5 }))
    await assertFails(deleteDoc(doc(as('member'), 'meetings/m1')))
    await assertFails(deleteDoc(doc(as('viewer'), 'meetings/m1')))
    await assertSucceeds(deleteDoc(doc(as('sponsor'), 'meetings/m1')))
  })
})

describe('sponsor-only email settings', () => {
  it('are read and written by sponsors only', async () => {
    await assertSucceeds(setDoc(doc(as('sponsor'), 'settings/private'), { replyTo: 'coach@school.test', noteSignature: 'Coach Weaver' }))
    await assertSucceeds(getDoc(doc(as('sponsor'), 'settings/private')))
    for (const who of ['officer', 'member', 'viewer'] as const) {
      await assertFails(getDoc(doc(as(who), 'settings/private')))
      await assertFails(setDoc(doc(as(who), 'settings/private'), { replyTo: 'me@school.test' }))
    }
  })
  it('hold only the reply-to address and signature', async () => {
    await assertFails(setDoc(doc(as('sponsor'), 'settings/private'), { replyTo: 'a@school.test', apiKey: 'x' }))
    await assertFails(setDoc(doc(as('sponsor'), 'settings/private'), { noteSignature: 'x'.repeat(61) }))
  })
})
