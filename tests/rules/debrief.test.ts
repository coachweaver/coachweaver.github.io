import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Phase 4: the debrief. Answers are anonymous, and results stay hidden until 3 members answer.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment
const claims: Record<string, Record<string, unknown>> = {
  sponsor: { role: 'sponsor' },
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  member: { role: 'member' },
  viewer: {},
}
const as = (who: keyof typeof claims) =>
  env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()

async function seed(count: number) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'events/e1/debrief/count'), { count })
    await setDoc(doc(db, 'events/e1/debrief/scores'), { count, sums: { q1: 4 * count, q2: 3 * count, q3: 3 * count } })
    await setDoc(doc(db, 'events/e1/debrief/comments'), { count, best: ['The relay'], change: ['Shorter welcome'] })
  })
}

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
    await setDoc(doc(db, 'events/e1'), { type: 'pepRally', title: 'Homecoming', date: '2027-01-15', goals: [], status: 'Done' })
    await setDoc(doc(db, 'events/e1/debriefSubmissions/member'), { submittedAt: new Date() })
    await setDoc(doc(db, 'events/e1/debriefSubmissions/someoneElse'), { submittedAt: new Date() })
  })
})

describe('debrief', () => {
  it('lets a member see that they answered, and nobody list who answered', async () => {
    await assertSucceeds(getDoc(doc(as('member'), 'events/e1/debriefSubmissions/member')))
    await assertFails(getDoc(doc(as('member'), 'events/e1/debriefSubmissions/someoneElse')))
    for (const who of ['sponsor', 'officer', 'member', 'viewer'] as const) {
      await assertFails(getDocs(collection(as(who), 'events/e1/debriefSubmissions')))
    }
  })

  it('lets nobody write an answer or a total from the app', async () => {
    for (const who of ['sponsor', 'officer', 'member', 'viewer'] as const) {
      await assertFails(setDoc(doc(as(who), `events/e1/debriefSubmissions/${who}`), { submittedAt: new Date() }))
      await assertFails(setDoc(doc(as(who), 'events/e1/debrief/count'), { count: 99 }))
      await assertFails(setDoc(doc(as(who), 'events/e1/debrief/scores'), { count: 3, sums: { q1: 15, q2: 15, q3: 15 } }))
      await assertFails(setDoc(doc(as(who), 'events/e1/debrief/comments'), { count: 3, best: ['x'], change: [] }))
    }
  })

  it('shows the count to the club but hides scores and comments under 3 answers', async () => {
    await seed(2)
    await assertFails(getDoc(doc(as('viewer'), 'events/e1/debrief/count')))
    for (const who of ['sponsor', 'officer', 'member', 'viewer'] as const) {
      if (who !== 'viewer') await assertSucceeds(getDoc(doc(as(who), 'events/e1/debrief/count')))
      await assertFails(getDoc(doc(as(who), 'events/e1/debrief/scores')))
      await assertFails(getDoc(doc(as(who), 'events/e1/debrief/comments')))
    }
  })

  it('opens scores and comments to the club at 3 answers, never to viewers', async () => {
    await seed(3)
    for (const who of ['sponsor', 'officer', 'member'] as const) {
      await assertSucceeds(getDoc(doc(as(who), 'events/e1/debrief/scores')))
      await assertSucceeds(getDoc(doc(as(who), 'events/e1/debrief/comments')))
    }
    await assertFails(getDoc(doc(as('viewer'), 'events/e1/debrief/scores')))
    await assertFails(getDoc(doc(as('viewer'), 'events/e1/debrief/comments')))
    await assertFails(getDocs(collection(as('sponsor'), 'events/e1/debrief')))
  })

  it('keeps everything closed to people outside the school', async () => {
    await seed(3)
    const outsider = env.authenticatedContext('x', { email: 'x@other.test', email_verified: true, role: 'sponsor' }).firestore()
    await assertFails(getDoc(doc(outsider, 'events/e1/debrief/count')))
    await assertFails(getDoc(doc(outsider, 'events/e1/debrief/scores')))
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'events/e1/debrief/count')))
  })
})
