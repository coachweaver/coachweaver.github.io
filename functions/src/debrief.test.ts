// Runs submitDebrief against the Firestore emulator. Skipped unless FIRESTORE_EMULATOR_HOST is set.
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { beforeAll, describe, expect, it } from 'vitest'
import { canAnswer, submitDebrief } from './debrief.js'
import { schoolTimeToMs } from '../../shared/debrief.js'

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST
const DOMAIN = 'school.test'
const member = (uid: string) => ({ uid, token: { role: 'member', email: `${uid}@${DOMAIN}`, email_verified: true } })
const OPEN = schoolTimeToMs('2027-01-15', '16:00') // an hour after a 2:30 rally ends

describe('canAnswer', () => {
  it('lets members and expired officers answer, nobody else', () => {
    expect(canAnswer({ role: 'member' }, 0)).toBe(true)
    expect(canAnswer({ role: 'officer', officerUntil: 100 }, 200)).toBe(true)
    expect(canAnswer({ role: 'officer', officerUntil: 300 }, 200)).toBe(false)
    expect(canAnswer({ role: 'sponsor' }, 0)).toBe(false)
    expect(canAnswer({}, 0)).toBe(false)
  })
})

describe.skipIf(!onEmulator)('submitDebrief', () => {
  const eventId = `debrief-test-${Date.now()}`
  const ans = (q: number, best = '', change = '') => ({ eventId, q1: q, q2: q, q3: q, best, change })

  beforeAll(async () => {
    if (!getApps().length) initializeApp({ projectId: 'pit-crew-planner' })
    await getFirestore().doc(`events/${eventId}`).set({ type: 'pepRally', title: 'Test', date: '2027-01-15', startTime: '14:30', status: 'Done' })
  })

  it('refuses before the event ends and after it closes', async () => {
    await expect(submitDebrief(member('m0'), ans(3), DOMAIN, schoolTimeToMs('2027-01-15', '14:45'))).rejects.toThrow('opens when the event ends')
    await expect(submitDebrief(member('m0'), ans(3), DOMAIN, schoolTimeToMs('2027-01-18', '00:00'))).rejects.toThrow('closed')
  })

  it('refuses viewers, officers, other domains and bad answers', async () => {
    await expect(submitDebrief({ uid: 'v', token: { email: `v@${DOMAIN}`, email_verified: true } }, ans(3), DOMAIN, OPEN)).rejects.toThrow('Only club members')
    await expect(submitDebrief({ uid: 'o', token: { role: 'officer', officerUntil: OPEN + 1, email: `o@${DOMAIN}`, email_verified: true } }, ans(3), DOMAIN, OPEN)).rejects.toThrow('Only club members')
    await expect(submitDebrief({ uid: 'x', token: { role: 'member', email: 'x@other.test', email_verified: true } }, ans(3), DOMAIN, OPEN)).rejects.toThrow('school account')
    await expect(submitDebrief(member('m0'), { ...ans(3), q1: 9 }, DOMAIN, OPEN)).rejects.toThrow('1 to 5')
    await expect(submitDebrief(member('m0'), { ...ans(3), eventId: 'nope' }, DOMAIN, OPEN)).rejects.toThrow('isn’t here')
  })

  it('adds answers to the totals, once per member, with no answer tied to anyone', async () => {
    expect(await submitDebrief(member('m1'), ans(5, 'The relay'), DOMAIN, OPEN)).toEqual({ count: 1, resultsOpen: false })
    await expect(submitDebrief(member('m1'), ans(1), DOMAIN, OPEN)).rejects.toThrow('already answered')
    await submitDebrief(member('m2'), ans(4, '', 'Shorter welcome'), DOMAIN, OPEN)
    expect(await submitDebrief(member('m3'), ans(3, 'Drumline'), DOMAIN, OPEN)).toEqual({ count: 3, resultsOpen: true })

    const db = getFirestore()
    const base = db.doc(`events/${eventId}`)
    expect((await base.collection('debrief').doc('count').get()).data()).toEqual({ count: 3 })
    expect((await base.collection('debrief').doc('scores').get()).data()).toEqual({ count: 3, sums: { q1: 12, q2: 12, q3: 12 } })
    const comments = (await base.collection('debrief').doc('comments').get()).data()!
    expect(comments.best.sort()).toEqual(['Drumline', 'The relay'])
    expect(comments.change).toEqual(['Shorter welcome'])

    const subs = await base.collection('debriefSubmissions').get()
    expect(subs.docs.map((d) => d.id).sort()).toEqual(['m1', 'm2', 'm3'])
    subs.docs.forEach((d) => expect(Object.keys(d.data())).toEqual(['submittedAt']))
  })
})
