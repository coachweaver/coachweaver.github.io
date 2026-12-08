import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Games the crew adds, upvotes, and logged past uses.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment
const claims: Record<string, Record<string, unknown>> = {
  sponsor: { role: 'sponsor' },
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  member: { role: 'member' },
  member2: { role: 'member' },
  viewer: {},
}
const as = (who: keyof typeof claims) =>
  env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()

const ID = 'crew-abcdefghij12'
const game = (by: string, extra: Record<string, unknown> = {}) => ({
  title: 'Cup Stack Showdown',
  oneLiner: 'Two grades race to stack cups.',
  howToWin: 'First pyramid standing wins.',
  whoPlays: 'One player per grade',
  howToPlay: ['Line up', 'Stack on the whistle'],
  rules: ['One hand only'],
  links: ['https://www.tiktok.com/@x/video/1'],
  notes: 'Saw this at a college game',
  status: 'draft',
  createdBy: by,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  ...extra,
})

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
  })
})

describe('crew games', () => {
  it('any club member adds a draft, whatever the edit switch says', async () => {
    await assertSucceeds(setDoc(doc(as('member'), `crewGames/${ID}`), game('member')))
    await assertFails(setDoc(doc(as('viewer'), 'crewGames/crew-zzzzzzzzzz12'), game('viewer')))
    await assertFails(setDoc(doc(as('member'), 'crewGames/plain-id-12345'), game('member')))
    await assertFails(setDoc(doc(as('member'), 'crewGames/crew-yyyyyyyyyy12'), game('member', { status: 'approved' })))
    await assertFails(setDoc(doc(as('member'), 'crewGames/crew-yyyyyyyyyy12'), game('member2')))
  })
  it('needs the required fields, 2 to 3 steps, 1 to 3 rules and reel links only', async () => {
    const m = as('member')
    const id = 'crew-qqqqqqqqqq12'
    await assertFails(setDoc(doc(m, `crewGames/${id}`), game('member', { howToWin: '' })))
    await assertFails(setDoc(doc(m, `crewGames/${id}`), game('member', { howToPlay: ['Only one'] })))
    await assertFails(setDoc(doc(m, `crewGames/${id}`), game('member', { rules: [] })))
    await assertFails(setDoc(doc(m, `crewGames/${id}`), game('member', { links: ['https://example.com/x'] })))
    await assertFails(setDoc(doc(m, `crewGames/${id}`), game('member', { secret: 1 })))
  })
  it('the writer edits their draft. Others cannot, and nobody approves their own as a member', async () => {
    await assertSucceeds(setDoc(doc(as('member'), `crewGames/${ID}`), game('member')))
    await assertSucceeds(updateDoc(doc(as('member'), `crewGames/${ID}`), { title: 'Cup Stack', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('member2'), `crewGames/${ID}`), { title: 'Mine now', updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('member'), `crewGames/${ID}`), { status: 'approved', approvedBy: 'member', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() }))
  })
  it('officers and sponsors approve, and then the writer can no longer edit it', async () => {
    await assertSucceeds(setDoc(doc(as('member'), `crewGames/${ID}`), game('member')))
    await assertFails(updateDoc(doc(as('officer'), `crewGames/${ID}`), { status: 'approved', approvedBy: 'sponsor', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(as('officer'), `crewGames/${ID}`), { status: 'approved', approvedBy: 'officer', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('member'), `crewGames/${ID}`), { title: 'Sneaky', updatedAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(as('member'), `crewGames/${ID}`)))
    await assertSucceeds(updateDoc(doc(as('sponsor'), `crewGames/${ID}`), { title: 'Cup Stack Classic', updatedAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(doc(as('sponsor'), `crewGames/${ID}`)))
  })
  it('are read by the club only', async () => {
    await assertSucceeds(setDoc(doc(as('member'), `crewGames/${ID}`), game('member')))
    await assertSucceeds(getDoc(doc(as('member2'), `crewGames/${ID}`)))
    await assertFails(getDoc(doc(as('viewer'), `crewGames/${ID}`)))
  })
})

describe('upvotes', () => {
  it('each person writes only their own list', async () => {
    await assertSucceeds(setDoc(doc(as('member'), 'upvotes/member'), { games: ['g1', ID], updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('member'), 'upvotes/member2'), { games: ['g1'], updatedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('viewer'), 'upvotes/viewer'), { games: ['g1'], updatedAt: serverTimestamp() }))
    await assertSucceeds(getDoc(doc(as('member2'), 'upvotes/member')))
  })
})

describe('past uses', () => {
  const use = (by: string) => ({ gameId: 'g1', date: '2025-10-17', note: 'Homecoming rally', addedBy: by, createdAt: serverTimestamp() })
  it('are logged by officers and sponsors', async () => {
    await assertSucceeds(setDoc(doc(as('officer'), 'gameUses/u1'), use('officer')))
    await assertFails(setDoc(doc(as('member'), 'gameUses/u2'), use('member')))
    await assertFails(setDoc(doc(as('officer'), 'gameUses/u3'), { ...use('officer'), date: 'last fall' }))
    await assertSucceeds(getDoc(doc(as('member'), 'gameUses/u1')))
  })
})
