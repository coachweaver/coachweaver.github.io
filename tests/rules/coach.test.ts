import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Phase 5: coach notes. Officers and sponsors only. Only functions write them.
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

const suggestion = { segmentId: 's1', field: 'keyMessage', before: 'a long one', after: 'A short one.', status: 'open' }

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
    await setDoc(doc(db, 'events/e1'), { type: 'pepRally', title: 'Homecoming', date: '2027-01-15', goals: [], status: 'Planning' })
    await setDoc(doc(db, 'events/e1/coachNotes/n1'), {
      trigger: 'onDemand', target: 's1', questions: ['Why?'], hint: null, suggestions: [suggestion], labels: { 'Officer A': 'Jordan Lee' }, inputTokens: 100, outputTokens: 20,
    })
    await setDoc(doc(db, 'events/e1/coachNotes/postEvent'), { trigger: 'postEvent', questions: ['What slowed us?'], suggestions: [], answers: {} })
    await setDoc(doc(db, 'coachUsage/2027-01-05'), { count: 3 })
  })
})

describe('coach notes', () => {
  it('are read by officers and sponsors only', async () => {
    await assertSucceeds(getDoc(doc(as('sponsor'), 'events/e1/coachNotes/n1')))
    await assertSucceeds(getDocs(collection(as('officer'), 'events/e1/coachNotes')))
    for (const who of ['member', 'viewer', 'expired'] as const) {
      await assertFails(getDoc(doc(as(who), 'events/e1/coachNotes/n1')))
    }
  })

  it('can’t be created, deleted or rewritten from the app', async () => {
    await assertFails(addDoc(collection(as('sponsor'), 'events/e1/coachNotes'), { trigger: 'onDemand', questions: ['fake'] }))
    await assertFails(deleteDoc(doc(as('sponsor'), 'events/e1/coachNotes/n1')))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { questions: ['changed'] }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { inputTokens: 0 }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { hint: 'Here is the answer' }))
  })

  it('let editors mark a suggestion accepted or rejected, without adding or removing any', async () => {
    await assertSucceeds(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { suggestions: [{ ...suggestion, status: 'accepted' }] }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { suggestions: [] }))
    await assertFails(updateDoc(doc(as('officer'), 'events/e1/coachNotes/n1'), { suggestions: [suggestion, suggestion] }))
    await assertFails(updateDoc(doc(as('member'), 'events/e1/coachNotes/n1'), { suggestions: [{ ...suggestion, status: 'accepted' }] }))
  })

  it('let editors answer the post-event questions', async () => {
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'events/e1/coachNotes/postEvent'), { answers: { 0: 'Late supplies' } }))
    await assertFails(updateDoc(doc(as('member'), 'events/e1/coachNotes/postEvent'), { answers: { 0: 'x' } }))
  })

  it('keep the daily usage count closed to everyone', async () => {
    await assertFails(getDoc(doc(as('sponsor'), 'coachUsage/2027-01-05')))
    await assertFails(setDoc(doc(as('sponsor'), 'coachUsage/2027-01-05'), { count: 0 }))
  })
})
