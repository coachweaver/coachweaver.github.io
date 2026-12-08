import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { Timestamp, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

// Pep Rally Speed Dating: sponsors host, anyone at school plays, and each player sees only
// their own deals and votes.
const PROJECT_ID = 'demo-pit-crew'
const DOMAIN = 'school.test'
const NEXT_YEAR = Date.now() + 365 * 24 * 3600 * 1000

let env: RulesTestEnvironment
const claims: Record<string, Record<string, unknown>> = {
  sponsor: { role: 'sponsor' },
  officer: { role: 'officer', officerUntil: NEXT_YEAR },
  member: { role: 'member' },
  viewer: {},
  viewer2: {},
}
const as = (who: keyof typeof claims) =>
  env.authenticatedContext(who, { email: `${who}@${DOMAIN}`, email_verified: true, ...claims[who] }).firestore()
const outsider = () => env.authenticatedContext('out', { email: 'out@gmail.com', email_verified: true }).firestore()

const vote = (uid: string, gameId: string, extra: Record<string, unknown> = {}) => ({
  uid,
  name: 'Player',
  gameId,
  dealId: `${uid}_1`,
  choice: 'revise',
  reasons: ['long', 'boring'],
  note: 'Shorter please',
  round: 1,
  position: ['g1', 'g2', 'g3', 'g4', 'g5'].indexOf(gameId),
  seconds: 12,
  castAt: serverTimestamp(),
  ...extra,
})
const votePath = (uid: string, gameId: string) => `speedSessions/s1/votes/${uid}_${gameId}`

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
    await setDoc(doc(db, 'meta/gamesIndex'), { games: [], count: 0 })
    await setDoc(doc(db, 'gameSources/g1'), { sourceYear: 2020, sourceDoc: 'https://docs.google.com/x', sourceEditNote: null })
    await setDoc(doc(db, 'speedSessions/s1'), { status: 'live', lengthMin: 7, createdBy: 'sponsor', createdAt: Timestamp.now(), startedAt: Timestamp.now(), playerCount: 2 })
    await setDoc(doc(db, 'speedSessions/s1/deals/viewer_1'), { uid: 'viewer', round: 1, gameIds: ['g1', 'g2', 'g3', 'g4', 'g5'], reservedAt: Timestamp.now() })
    await setDoc(doc(db, 'speedSessions/s1/deals/viewer2_1'), { uid: 'viewer2', round: 1, gameIds: ['g6', 'g7', 'g8', 'g9', 'g10'], reservedAt: Timestamp.now() })
    await setDoc(doc(db, 'speedSessions/s1/votes/viewer2_g6'), { ...vote('viewer2', 'g6', { dealId: 'viewer2_1', position: 0 }), castAt: Timestamp.now() })
    await setDoc(doc(db, 'speedSessions/s1/players/viewer2'), { uid: 'viewer2', name: 'V2', joinedAt: Timestamp.now(), roundsCompleted: 0 })
  })
})

describe('games and sources', () => {
  it('lets anyone at school read the game cards, and only sponsors read sources', async () => {
    await assertSucceeds(getDoc(doc(as('viewer'), 'meta/gamesIndex')))
    await assertFails(getDoc(doc(outsider(), 'meta/gamesIndex')))
    await assertSucceeds(getDoc(doc(as('sponsor'), 'gameSources/g1')))
    for (const who of ['officer', 'member', 'viewer'] as const) await assertFails(getDoc(doc(as(who), 'gameSources/g1')))
  })
  it('lets only sponsors set a verdict', async () => {
    await assertSucceeds(setDoc(doc(as('sponsor'), 'gameVerdicts/g1'), { verdict: 'scrap', by: 'sponsor', at: serverTimestamp() }))
    await assertFails(setDoc(doc(as('officer'), 'gameVerdicts/g1'), { verdict: 'keep', by: 'officer', at: serverTimestamp() }))
    await assertFails(setDoc(doc(as('sponsor'), 'gameVerdicts/g2'), { verdict: 'maybe', by: 'sponsor', at: serverTimestamp() }))
  })
})

describe('sessions', () => {
  const fresh = (by: string) => ({ status: 'lobby', lengthMin: 7, createdBy: by, createdAt: serverTimestamp(), startedAt: null, playerCount: 0 })
  it('are opened, started and ended by sponsors only', async () => {
    await assertFails(setDoc(doc(as('officer'), 'speedSessions/s2'), fresh('officer')))
    await assertSucceeds(setDoc(doc(as('sponsor'), 'speedSessions/s2'), fresh('sponsor')))
    await assertFails(setDoc(doc(as('sponsor'), 'speedSessions/s3'), { ...fresh('sponsor'), lengthMin: 90 }))
    await assertFails(updateDoc(doc(as('officer'), 'speedSessions/s2'), { status: 'live', startedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'speedSessions/s2'), { status: 'live', startedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('sponsor'), 'speedSessions/s2'), { playerCount: 40 }))
    await assertSucceeds(updateDoc(doc(as('sponsor'), 'speedSessions/s2'), { status: 'ended', endedAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('sponsor'), 'speedSessions/s2'), { status: 'live', startedAt: serverTimestamp() }))
  })
  it('are read by anyone at school', async () => {
    await assertSucceeds(getDoc(doc(as('viewer'), 'speedSessions/s1')))
    await assertFails(getDoc(doc(outsider(), 'speedSessions/s1')))
  })
})

describe('players', () => {
  it('join as themselves and only count rounds up by one', async () => {
    const v = as('viewer')
    await assertSucceeds(setDoc(doc(v, 'speedSessions/s1/players/viewer'), { uid: 'viewer', name: 'Viewer', joinedAt: serverTimestamp(), roundsCompleted: 0 }))
    await assertFails(setDoc(doc(v, 'speedSessions/s1/players/viewer2'), { uid: 'viewer2', name: 'X', joinedAt: serverTimestamp(), roundsCompleted: 0 }))
    await assertSucceeds(updateDoc(doc(v, 'speedSessions/s1/players/viewer'), { roundsCompleted: 1 }))
    await assertFails(updateDoc(doc(v, 'speedSessions/s1/players/viewer'), { roundsCompleted: 5 }))
    await assertFails(getDoc(doc(v, 'speedSessions/s1/players/viewer2')))
    await assertSucceeds(getDoc(doc(as('sponsor'), 'speedSessions/s1/players/viewer2')))
  })
})

describe('deals and votes', () => {
  it('lets players read only their own deals and votes, and sponsors read all', async () => {
    const v = as('viewer')
    await assertSucceeds(getDocs(query(collection(v, 'speedSessions/s1/deals'), where('uid', '==', 'viewer'))))
    await assertFails(getDoc(doc(v, 'speedSessions/s1/deals/viewer2_1')))
    await assertFails(getDocs(collection(v, 'speedSessions/s1/votes')))
    await assertSucceeds(getDocs(query(collection(v, 'speedSessions/s1/votes'), where('uid', '==', 'viewer'))))
    await assertFails(getDocs(collection(as('officer'), 'speedSessions/s1/votes')))
    await assertSucceeds(getDocs(collection(as('sponsor'), 'speedSessions/s1/votes')))
    await assertFails(setDoc(doc(v, 'speedSessions/s1/deals/viewer_2'), { uid: 'viewer', round: 2, gameIds: ['g1'] }))
  })
  it('takes one vote per game, with reasons and a note, on a card from your own deal', async () => {
    const v = as('viewer')
    await assertSucceeds(setDoc(doc(v, votePath('viewer', 'g1')), vote('viewer', 'g1')))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g1')), vote('viewer', 'g1', { choice: 'keep' })))
    await assertSucceeds(setDoc(doc(v, votePath('viewer', 'g2')), vote('viewer', 'g2', { choice: 'keep', reasons: [], note: '' })))
    // A game that isn't in your deal, or at the wrong position, or someone else's deal.
    await assertFails(setDoc(doc(v, votePath('viewer', 'g6')), vote('viewer', 'g6', { position: 0 })))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g3')), vote('viewer', 'g3', { position: 0 })))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g7')), vote('viewer', 'g7', { dealId: 'viewer2_1', position: 1 })))
    // Voting as someone else.
    await assertFails(setDoc(doc(v, votePath('viewer2', 'g7')), vote('viewer2', 'g7', { dealId: 'viewer2_1', position: 1 })))
  })
  it('checks the choice, reasons and note', async () => {
    const v = as('viewer')
    await assertFails(setDoc(doc(v, votePath('viewer', 'g3')), vote('viewer', 'g3', { choice: 'maybe' })))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g3')), vote('viewer', 'g3', { reasons: ['rude'] })))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g3')), vote('viewer', 'g3', { note: 'x'.repeat(141) })))
    await assertFails(setDoc(doc(v, votePath('viewer', 'g3')), vote('viewer', 'g3', { extra: true })))
  })
  it('takes no votes after the session ends', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'speedSessions/s1'), { status: 'ended' })
    })
    await assertFails(setDoc(doc(as('viewer'), votePath('viewer', 'g4')), vote('viewer', 'g4')))
  })
})
