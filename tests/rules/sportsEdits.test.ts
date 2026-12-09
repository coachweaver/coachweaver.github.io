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
    await assertFails(setDoc(doc(o, 'sportsEdits/x7'), edit('officer', { game: { ...game, fee: '$5' } })))
  })
})

describe('game day themes', () => {
  const day = (by: string, extra: Record<string, unknown> = {}) => ({ theme: 'Camo out', themeNote: 'Wear camo. Hunting orange counts.', editedBy: by, editedAt: serverTimestamp(), ...extra })
  it('are read by everyone at school and written by officers and sponsors', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'sportsDays/2026-12-09'), day('officer')))
    await assertSucceeds(setDoc(doc(as('sponsor'), 'sportsDays/2026-12-10'), day('sponsor', { themeNote: '' })))
    for (const who of ['sponsor', 'officer', 'member', 'viewer'] as const) await assertSucceeds(getDoc(doc(as(who), 'sportsDays/2026-12-09')))
    await assertFails(setDoc(doc(as('member'), 'sportsDays/2026-12-11'), day('member')))
    await assertFails(setDoc(doc(as('viewer'), 'sportsDays/2026-12-11'), day('viewer')))
    await assertFails(deleteDoc(doc(as('member'), 'sportsDays/2026-12-09')))
    await assertSucceeds(deleteDoc(doc(as('officer'), 'sportsDays/2026-12-09')))
  })
  it('need a date id, a short theme and a short description', async () => {
    const o = as('officer')
    await assertFails(setDoc(doc(o, 'sportsDays/Dec-9'), day('officer')))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('officer', { theme: '' })))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-13'), { editedBy: 'officer', editedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('officer', { fee: '$5' })))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('officer', { theme: 'x'.repeat(41) })))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('officer', { themeNote: 'x'.repeat(301) })))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('officer', { color: 'red' })))
    await assertFails(setDoc(doc(o, 'sportsDays/2026-12-12'), day('sponsor')))
  })
})

describe('the public schedule', () => {
  it('is read by anyone, signed in or not', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'sports/schedule'), { games: [game] })
      await setDoc(doc(ctx.firestore(), 'sportsDays/2026-12-20'), { theme: 'Camo out', themeNote: '', editedBy: 'officer' })
    })
    const nobody = env.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(nobody, 'sports/schedule')))
    await assertSucceeds(getDoc(doc(nobody, 'sportsEdits/e1')))
    await assertSucceeds(getDoc(doc(nobody, 'sportsDays/2026-12-20')))
  })
  it('is never written without signing in, and nothing else opens up', async () => {
    const nobody = env.unauthenticatedContext().firestore()
    await assertFails(setDoc(doc(nobody, 'sportsDays/2026-12-21'), { theme: 'Camo out', themeNote: '', editedBy: 'x', editedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(nobody, 'sportsEdits/z'), edit('x')))
    await assertFails(setDoc(doc(nobody, 'sports/schedule'), { games: [] }))
    await assertFails(getDoc(doc(nobody, 'settings/app')))
    await assertFails(getDoc(doc(nobody, 'people/officer')))
    await assertFails(getDoc(doc(nobody, 'events/any')))
  })
})
