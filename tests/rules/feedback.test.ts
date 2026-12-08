import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Crew feedback: members send it, only sponsors read it and mark it done.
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
const note = (by: string, extra: Record<string, unknown> = {}) => ({
  kind: 'bug',
  text: 'The countdown shows the wrong day',
  status: 'new',
  createdBy: by,
  createdAt: serverTimestamp(),
  ...extra,
})

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-pit-crew', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(async () => {
  await env?.cleanup()
})
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'settings/app'), { schoolDomain: DOMAIN })
  })
})

describe('feedback', () => {
  it('members, officers and sponsors send it, viewers do not', async () => {
    await assertSucceeds(setDoc(doc(as('member'), 'feedback/f1'), note('member')))
    await assertSucceeds(setDoc(doc(as('officer'), 'feedback/f2'), note('officer', { kind: 'idea' })))
    await assertSucceeds(setDoc(doc(as('sponsor'), 'feedback/f3'), note('sponsor', { kind: 'feedback' })))
    await assertFails(setDoc(doc(as('viewer'), 'feedback/f4'), note('viewer')))
  })
  it('it carries the sender and checks the kind and text', async () => {
    const m = as('member')
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('officer')))
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('member', { kind: 'rant' })))
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('member', { text: '   ' })))
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('member', { text: 'x'.repeat(2001) })))
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('member', { status: 'done' })))
    await assertFails(setDoc(doc(m, 'feedback/f1'), note('member', { page: 'x' })))
  })
  it('only sponsors read it and mark it done, nobody edits the words', async () => {
    await assertSucceeds(setDoc(doc(as('member'), 'feedback/f1'), note('member')))
    await assertFails(getDoc(doc(as('member'), 'feedback/f1')))
    await assertFails(getDoc(doc(as('officer'), 'feedback/f1')))
    await assertSucceeds(getDoc(doc(as('sponsor'), 'feedback/f1')))
    await assertFails(updateDoc(doc(as('officer'), 'feedback/f1'), { status: 'done' }))
    await assertFails(updateDoc(doc(as('sponsor'), 'feedback/f1'), { text: 'changed' }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'feedback/f1'), { status: 'done', doneBy: 'sponsor', doneAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(as('member'), 'feedback/f1')))
    await assertSucceeds(deleteDoc(doc(as('sponsor'), 'feedback/f1')))
  })
})
