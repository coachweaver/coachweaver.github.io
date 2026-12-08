import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Invites hold club members' emails before they first sign in. Sponsors only.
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
const invite = (email: string, by: string, extra: Record<string, unknown> = {}) => ({ email, name: 'Ada Lee', role: 'member', invitedBy: by, invitedAt: serverTimestamp(), ...extra })

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: PROJECT_ID, firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(async () => {
  await env?.cleanup()
})
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'settings/app'), { schoolDomain: DOMAIN })
    await setDoc(doc(ctx.firestore(), `invites/old@${DOMAIN}`), { email: `old@${DOMAIN}`, name: '', role: 'member', invitedBy: 'sponsor' })
  })
})

describe('invites', () => {
  it('are read and deleted by sponsors only', async () => {
    await assertSucceeds(getDoc(doc(as('sponsor'), `invites/old@${DOMAIN}`)))
    for (const who of ['officer', 'member', 'viewer'] as const) {
      await assertFails(getDoc(doc(as(who), `invites/old@${DOMAIN}`)))
      await assertFails(deleteDoc(doc(as(who), `invites/old@${DOMAIN}`)))
    }
    await assertSucceeds(deleteDoc(doc(as('sponsor'), `invites/old@${DOMAIN}`)))
  })
  it('are written by sponsors only, as members, officers or sponsors, keyed by the lowercase email', async () => {
    const e = `ada@${DOMAIN}`
    await assertSucceeds(setDoc(doc(as('sponsor'), `invites/${e}`), invite(e, 'sponsor')))
    await assertFails(setDoc(doc(as('officer'), `invites/${e}`), invite(e, 'officer')))
    await assertSucceeds(setDoc(doc(as('sponsor'), `invites/b@${DOMAIN}`), invite(`b@${DOMAIN}`, 'sponsor', { role: 'sponsor', shownAs: 'Ms. Lee' })))
    await assertFails(setDoc(doc(as('sponsor'), `invites/b@${DOMAIN}`), invite(`b@${DOMAIN}`, 'sponsor', { role: 'admin' })))
    await assertFails(setDoc(doc(as('sponsor'), `invites/b@${DOMAIN}`), invite(`b@${DOMAIN}`, 'sponsor', { shownAs: 'x'.repeat(41) })))
    await assertSucceeds(setDoc(doc(as('sponsor'), `invites/o@${DOMAIN}`), invite(`o@${DOMAIN}`, 'sponsor', { role: 'officer', firstName: 'Ada', lastName: 'Lee' })))
    await assertFails(setDoc(doc(as('sponsor'), `invites/l@${DOMAIN}`), invite(`l@${DOMAIN}`, 'sponsor', { firstName: 'x'.repeat(41) })))
    await assertFails(setDoc(doc(as('sponsor'), `invites/Cap@${DOMAIN}`), invite(`Cap@${DOMAIN}`, 'sponsor')))
    await assertFails(setDoc(doc(as('sponsor'), `invites/c@${DOMAIN}`), invite(`d@${DOMAIN}`, 'sponsor')))
    await assertFails(setDoc(doc(as('sponsor'), `invites/e@${DOMAIN}`), invite(`e@${DOMAIN}`, 'someone-else')))
  })
})
