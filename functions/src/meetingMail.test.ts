// emailCrew against the Firestore emulator, with a fake calendar that records the guests.
// Its own demo project, so it never touches the data you develop with. Skipped unless
// FIRESTORE_EMULATOR_HOST is set.
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { beforeAll, describe, expect, it } from 'vitest'
import { emailCrew } from './meetingMail.js'
import { schoolTimeToMs } from '../../shared/debrief.js'
import type { CalendarApi } from './calendar.js'

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST
const DOMAIN = 'school.test'
const NOW = schoolTimeToMs('2027-01-11', '10:00')
const sponsor = { uid: 'spon', token: { role: 'sponsor', email: `spon@${DOMAIN}`, email_verified: true } }

const guests: string[][] = []
const calendar: CalendarApi = {
  insert: async () => 'x',
  update: async () => 'ok',
  remove: async () => {},
  addGuests: async (_id, emails) => {
    guests.push(emails)
    return emails.length
  },
}

describe.skipIf(!onEmulator)('emailCrew', () => {
  const id = `meet-${Date.now()}`
  beforeAll(async () => {
    if (!getApps().length) initializeApp({ projectId: 'demo-email-crew' })
    const db = getFirestore()
    const users = await db.collection('users').get()
    await Promise.all(users.docs.map((d) => d.ref.delete()))
    for (const name of ['invites', 'mail', 'meetings']) {
      const old = await db.collection(name).get()
      await Promise.all(old.docs.map((d) => d.ref.delete()))
    }
    await db.doc('settings/private').set({ replyTo: `coach@${DOMAIN}`, noteSignature: 'Coach Weaver' })
    await db.doc('users/spon').set({ displayName: 'Brian Weaver', firstName: 'Coach', email: `spon@${DOMAIN}`, role: 'sponsor' })
    await db.doc('users/mem').set({ displayName: 'Jordan Lee', firstName: 'Jordan', email: `mem@${DOMAIN}`, role: 'member' })
    await db.doc('users/view').set({ displayName: 'Teacher T', email: `view@${DOMAIN}`, role: 'viewer' })
    await db.doc(`invites/new@${DOMAIN}`).set({ email: `new@${DOMAIN}`, name: 'Rae Cole', role: 'member' })
    await db.doc(`meetings/${id}`).set({ title: 'Team meeting', date: '2027-01-12', startTime: '15:00', place: 'Room 104', agenda: 'Rally theme', calendarEventId: 'cal1' })
  })

  it('refuses anyone but a sponsor', async () => {
    const officer = { uid: 'o', token: { role: 'officer', email: `o@${DOMAIN}`, email_verified: true } }
    await expect(emailCrew(officer, { meetingId: id, mode: 'count' }, calendar, DOMAIN, NOW)).rejects.toThrow('Only sponsors')
  })

  it('counts the crew and invited people, never viewers', async () => {
    expect(await emailCrew(sponsor, { meetingId: id, mode: 'count' }, calendar, DOMAIN, NOW)).toEqual({ count: 3 })
  })

  it('sends a test only to the sponsor', async () => {
    await emailCrew(sponsor, { meetingId: id, mode: 'test', note: 'Bring one idea.' }, calendar, DOMAIN, NOW)
    const mail = await getFirestore().collection('mail').where('to', '==', `spon@${DOMAIN}`).get()
    expect(mail.size).toBe(1)
    expect(mail.docs[0].get('message.html')).toContain('Sup Coach,')
    expect(guests).toHaveLength(0)
    expect((await getFirestore().doc(`meetings/${id}`).get()).get('lastSent')).toBeUndefined()
  })

  it('sends one merged email each, adds calendar guests, and records the send', async () => {
    const r = await emailCrew(sponsor, { meetingId: id, mode: 'send', note: 'Bring one idea.' }, calendar, DOMAIN, NOW)
    expect(r).toMatchObject({ count: 3, queued: 3, calendar: 'ok' })
    expect(guests[0].sort()).toEqual([`mem@${DOMAIN}`, `new@${DOMAIN}`, `spon@${DOMAIN}`])
    const sent = await getFirestore().collection('mail').where('to', '==', `new@${DOMAIN}`).get()
    expect(sent.docs[0].get('message.html')).toContain('Sup Rae,')
    expect(sent.docs[0].get('message.subject')).toBe('Team meeting tomorrow at 3:00 PM')
    expect(sent.docs[0].get('replyTo')).toBe(`coach@${DOMAIN}`)
    const m = (await getFirestore().doc(`meetings/${id}`).get()).data()!
    expect(m).toMatchObject({ note: 'Bring one idea.', sendCount: 1, lastSent: { count: 3, by: 'spon' } })
    // Sending again makes fresh emails.
    await emailCrew(sponsor, { meetingId: id, mode: 'send' }, calendar, DOMAIN, NOW)
    expect((await getFirestore().collection('mail').where('to', '==', `mem@${DOMAIN}`).get()).size).toBe(2)
  })
})
