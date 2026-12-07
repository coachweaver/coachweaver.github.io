import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Hand edits to the sports schedule: everyone at school reads them, officers and sponsors write.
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
const game = { date: '2026-12-09', sport: 'Boys Basketball', kind: 'Game', opponent: 'GTC', homeAway: 'Home', venue: 'GMC', time: '7:30 PM', season: 'Winter', team: 'JV & Varsity' }
const edit = (by: string, extra: Record<string, unknown> = {}) => ({ replaces: '2026-12-09|Boys Basketball|GTC|JV & Varsity', game, status: 'scheduled', editedBy: by, editedAt: serverTimestamp(), ...extra })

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
    await setDoc(doc(ctx.firestore(), 'sportsEdits/e1'), { replaces: null, game, status: 'scheduled', editedBy: 'officer' })
  })
})

describe('sports edits', () => {
  it('are read by everyone at school, viewers too', async () => {
    for (const who of ['sponsor', 'officer', 'member', 'viewer'] as const) await assertSucceeds(getDoc(doc(as(who), 'sportsEdits/e1')))
  })
  it('are written by officers and sponsors only', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'sportsEdits/a'), edit('officer')))
    await assertSucceeds(setDoc(doc(as('sponsor'), 'sportsEdits/b'), edit('sponsor', { replaces: null, status: 'canceled' })))
    await assertFails(setDoc(doc(as('member'), 'sportsEdits/c'), edit('member')))
    await assertFails(setDoc(doc(as('viewer'), 'sportsEdits/d'), edit('viewer')))
    await assertFails(deleteDoc(doc(as('member'), 'sportsEdits/e1')))
    await assertSucceeds(deleteDoc(doc(as('officer'), 'sportsEdits/e1')))
  })
  it('need a real game and status', async () => {
    const o = as('officer')
    await assertFails(setDoc(doc(o, 'sportsEdits/x1'), edit('officer', { status: 'gone' })))
    await assertFails(setDoc(doc(o, 'sportsEdits/x2'), edit('officer', { game: { ...game, homeAway: 'Space' } })))
    await assertFails(setDoc(doc(o, 'sportsEdits/x3'), edit('officer', { game: { ...game, time: '7:30pm' } })))
    await assertFails(setDoc(doc(o, 'sportsEdits/x4'), edit('officer', { game: { ...game, opponent: '' } })))
    await assertFails(setDoc(doc(o, 'sportsEdits/x5'), edit('officer', { game: { ...game, extra: 1 } })))
    await assertFails(setDoc(doc(o, 'sportsEdits/x6'), edit('sponsor')))
  })
})
