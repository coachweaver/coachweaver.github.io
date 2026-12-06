// askCoach and the check-ins against the Firestore emulator, with a fake model that records
// exactly what would have been sent to Claude. Skipped unless FIRESTORE_EMULATOR_HOST is set.
import { getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { askCoach, canUseCoach, milestoneCheckIns, postEventCheckIns, type ModelCall } from './coach.js'
import { schoolTimeToMs } from '../../shared/debrief.js'
import type { CoachReply } from '../../shared/coach.js'

const onEmulator = !!process.env.FIRESTORE_EMULATOR_HOST
const DOMAIN = 'school.test'
const NOW = schoolTimeToMs('2027-01-05', '10:00')
const YEAR = NOW + 365 * 86400000
const officer = { uid: 'off1', token: { role: 'officer', officerUntil: YEAR, email: `off1@${DOMAIN}`, email_verified: true } }

describe('canUseCoach', () => {
  it('lets sponsors and current officers in, nobody else', () => {
    expect(canUseCoach({ role: 'sponsor', email: `a@${DOMAIN}`, email_verified: true }, DOMAIN, NOW)).toBe(true)
    expect(canUseCoach(officer.token, DOMAIN, NOW)).toBe(true)
    expect(canUseCoach({ ...officer.token, officerUntil: NOW - 1 }, DOMAIN, NOW)).toBe(false)
    expect(canUseCoach({ role: 'member', email: `a@${DOMAIN}`, email_verified: true }, DOMAIN, NOW)).toBe(false)
    expect(canUseCoach({ role: 'sponsor', email: 'a@other.test', email_verified: true }, DOMAIN, NOW)).toBe(false)
  })
})

describe.skipIf(!onEmulator)('askCoach', () => {
  const eventId = `coach-test-${Date.now()}`
  let sent: object[] = []
  let replyFor: () => CoachReply = () => ({ questions: ['What does the crowd do here?'], hint: 'Look at the opener', suggestions: [] })
  const fake: ModelCall = async (snapshot) => {
    sent.push(snapshot)
    return { reply: replyFor(), inputTokens: 1200, outputTokens: 80 }
  }

  let savedSettings: FirebaseFirestore.DocumentData | undefined
  beforeAll(async () => {
    if (!getApps().length) initializeApp({ projectId: 'pit-crew-planner' })
    const db = getFirestore()
    savedSettings = (await db.doc('settings/app').get()).data()
    await db.doc('settings/app').set({ coachDailyCap: 4, coachingPrinciples: ['Order matters.'], infoCapMin: 2 }, { merge: true })
    await db.doc('people/off1').set({ displayName: 'Jordan Lee', role: 'officer', team: 'Production' })
    // The date matches the default offsets, so the onEventWrite trigger (if the functions
    // emulator is running) writes the same milestone dates as this test.
    const ev = db.doc(`events/${eventId}`)
    await ev.set({ type: 'pepRally', title: 'Winter rally', date: '2027-01-19', goals: ['Loud finish'], status: 'Planning' })
    await ev.collection('segments').doc('s1').set({ order: 1, type: 'info', title: 'Welcome', ownerUid: 'off1', minutes: 2, keyMessage: 'Jordan says spirit week starts Monday and also there is a dance', status: 'notReady' })
    await ev.collection('milestones').doc('drafts').set({ key: 'drafts', dueDate: '2027-01-05', status: 'due' })
    await ev.collection('milestones').doc('ready').set({ key: 'ready', dueDate: '2027-01-12', status: 'upcoming' })
    await db.doc('coachUsage/2027-01-05').delete()
  })
  beforeEach(() => {
    sent = []
  })
  // Put the dev settings back, so this test never changes the emulator data you work with.
  afterAll(async () => {
    const db = getFirestore()
    if (savedSettings) await db.doc('settings/app').set(savedSettings)
    else await db.doc('settings/app').delete()
    await db.doc('coachUsage/2027-01-05').delete()
  })

  it('refuses members and bad requests before calling the model', async () => {
    const member = { uid: 'm', token: { role: 'member', email: `m@${DOMAIN}`, email_verified: true } }
    await expect(askCoach(member, { eventId }, fake, DOMAIN, NOW)).rejects.toThrow('Only officers and sponsors')
    await expect(askCoach(officer, { eventId: 'nope' }, fake, DOMAIN, NOW)).rejects.toThrow('isn’t here')
    await expect(askCoach(officer, { eventId, segmentId: 'nope' }, fake, DOMAIN, NOW)).rejects.toThrow('segment isn’t here')
    expect(sent).toHaveLength(0)
  })

  it('sends labels, never names, and saves the note with the names on our side', async () => {
    const { noteId } = await askCoach(officer, { eventId, segmentId: 's1', question: 'Does Jordan need a script?' }, fake, DOMAIN, NOW)
    expect(JSON.stringify(sent[0])).not.toMatch(/Jordan|Lee/)
    expect(JSON.stringify(sent[0])).toContain('Officer A')
    const note = (await getFirestore().doc(`events/${eventId}/coachNotes/${noteId}`).get()).data()!
    expect(note).toMatchObject({ trigger: 'onDemand', target: 's1', askedBy: 'off1', questions: ['What does the crowd do here?'], hint: null, inputTokens: 1200, outputTokens: 80 })
    expect(note.labels).toMatchObject({ 'Officer A': 'Jordan Lee' })
  })

  it('allows one hint on the second unchanged ask, then none', async () => {
    const second = await askCoach(officer, { eventId, segmentId: 's1' }, fake, DOMAIN, NOW)
    expect((sent[0] as { hintAllowed: boolean }).hintAllowed).toBe(true)
    expect((await getFirestore().doc(`events/${eventId}/coachNotes/${second.noteId}`).get()).get('hint')).toBe('Look at the opener')
    const third = await askCoach(officer, { eventId, segmentId: 's1' }, fake, DOMAIN, NOW)
    expect((await getFirestore().doc(`events/${eventId}/coachNotes/${third.noteId}`).get()).get('hint')).toBeNull()
  })

  it('keeps reformatting suggestions only, and stops at the daily cap', async () => {
    replyFor = () => ({
      questions: ['Can the message be one sentence?'],
      hint: null,
      suggestions: [
        { segmentId: 's1', field: 'keyMessage', after: 'Spirit week starts Monday.' },
        { segmentId: 's1', field: 'crowdAction', after: 'Clap twice' },
      ],
    })
    const { noteId } = await askCoach(officer, { eventId }, fake, DOMAIN, NOW)
    const s = (await getFirestore().doc(`events/${eventId}/coachNotes/${noteId}`).get()).get('suggestions')
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ field: 'keyMessage', status: 'open', before: 'Jordan says spirit week starts Monday and also there is a dance' })
    // 4 asks used (cap is 4 in this test).
    await expect(askCoach(officer, { eventId }, fake, DOMAIN, NOW)).rejects.toThrow('out of asks')
  })

  it('gives the ask back when the model fails', async () => {
    await getFirestore().doc('coachUsage/2027-01-05').set({ count: 3 })
    const broken: ModelCall = async () => {
      throw new Error('network')
    }
    await expect(askCoach(officer, { eventId }, broken, DOMAIN, NOW)).rejects.toThrow('didn’t answer')
    expect((await getFirestore().doc('coachUsage/2027-01-05').get()).get('count')).toBe(3)
  })

  it('writes one milestone check-in per due milestone, and the post-event questions', async () => {
    await milestoneCheckIns(fake, NOW)
    await milestoneCheckIns(fake, NOW)
    expect(sent.filter((s) => (s as { trigger: string }).trigger === 'milestone')).toHaveLength(1)
    const note = (await getFirestore().doc(`events/${eventId}/coachNotes/milestone-drafts`).get()).data()!
    expect(note).toMatchObject({ trigger: 'milestone', milestoneKey: 'drafts' })

    await postEventCheckIns(schoolTimeToMs('2027-01-20', '06:00'))
    const post = (await getFirestore().doc(`events/${eventId}/coachNotes/postEvent`).get()).data()!
    expect(post.questions).toEqual(['What slowed our planning down?', 'What should next event’s planners do differently?'])
  })
})
