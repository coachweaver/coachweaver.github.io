import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// The Playbook: the club's shared notebook.
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000
let env: RulesTestEnvironment
const claims: Record<string, Record<string, unknown>> = {
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  member: { role: 'member' },
  member2: { role: 'member' },
  viewer: {},
}
const as = (who: keyof typeof claims) =>
  env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()
const entry = (by: string, extra: Record<string, unknown> = {}) => ({
  kind: 'theme',
  title: 'Blackout vs. Landrum',
  details: 'Everyone in black, glow sticks at halftime',
  link: '',
  createdBy: by,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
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

describe('playbook', () => {
  it('anyone in the club adds, viewers do not see it', async () => {
    await assertSucceeds(setDoc(doc(as('member'), 'playbook/p1'), entry('member')))
    await assertFails(setDoc(doc(as('viewer'), 'playbook/p2'), entry('viewer')))
    await assertFails(getDoc(doc(as('viewer'), 'playbook/p1')))
    await assertSucceeds(getDoc(doc(as('member2'), 'playbook/p1')))
  })
  it('checks the kind, title and link', async () => {
    const m = as('member')
    await assertFails(setDoc(doc(m, 'playbook/p3'), entry('member', { kind: 'gossip' })))
    await assertFails(setDoc(doc(m, 'playbook/p3'), entry('member', { title: '' })))
    await assertFails(setDoc(doc(m, 'playbook/p3'), entry('member', { link: 'javascript:alert(1)' })))
    await assertSucceeds(setDoc(doc(m, 'playbook/p3'), entry('member', { kind: 'link', link: 'https://docs.google.com/x' })))
  })
  it('the writer and officers edit and delete, other members do not', async () => {
    await assertSucceeds(setDoc(doc(as('member'), 'playbook/p1'), entry('member')))
    await assertSucceeds(updateDoc(doc(as('member'), 'playbook/p1'), { title: 'Blackout', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('member2'), 'playbook/p1'), { title: 'Mine', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('member'), 'playbook/p1'), { createdBy: 'member2', updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(as('officer'), 'playbook/p1'), { kind: 'idea', updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(as('member2'), 'playbook/p1')))
    await assertSucceeds(deleteDoc(doc(as('officer'), 'playbook/p1')))
  })
})
