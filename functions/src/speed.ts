// Pep Rally Speed Dating on the server: dealing each round, so the deal can be balanced across
// every player at once. Runs in a transaction that also bumps the session's deal counter, so two
// players asking at the same moment are dealt one after the other and never get the same
// least-reviewed games by accident.
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { ROUND_SIZE, dealGames, phaseOf, type DealRecord, type VoteRecord } from '../../shared/speed.js'
import { isSchoolEmail } from './roles.js'

type Caller = { uid: string; token: Record<string, unknown> }
const ms = (t: unknown) => (t instanceof Timestamp ? t.toMillis() : null)

export async function speedDeal(caller: Caller, data: unknown, schoolDomain: string, now = Date.now()) {
  if (caller.token.email_verified !== true || !isSchoolEmail(caller.token.email as string, schoolDomain)) {
    throw new HttpsError('permission-denied', 'Use your school Google account.')
  }
  const sessionId = (data as { sessionId?: unknown } | null)?.sessionId
  if (typeof sessionId !== 'string' || !sessionId || sessionId.includes('/')) throw new HttpsError('invalid-argument', 'Pick a session.')

  const db = getFirestore()
  const ref = db.doc(`speedSessions/${sessionId}`)
  const index = await db.doc('meta/gamesIndex').get()
  const gameIds = ((index.get('games') ?? []) as { id: string }[]).map((g) => g.id)
  if (!gameIds.length) throw new HttpsError('failed-precondition', 'The Game Bank is empty.')

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists) throw new HttpsError('not-found', 'That session isn’t here anymore.')
    const s = snap.data()!
    const phase = phaseOf({ status: s.status, lengthMin: s.lengthMin, startedAtMs: ms(s.startedAt) }, now)
    if (phase === 'lobby') return { status: 'lobby' as const }
    if (phase === 'ended') return { status: 'ended' as const }

    const [votesSnap, dealsSnap] = await Promise.all([tx.get(ref.collection('votes')), tx.get(ref.collection('deals'))])
    const votes: VoteRecord[] = votesSnap.docs.map((d) => ({ uid: d.get('uid'), gameId: d.get('gameId') }))
    const deals = dealsSnap.docs.map((d) => ({ id: d.id, uid: d.get('uid') as string, round: d.get('round') as number, gameIds: d.get('gameIds') as string[], reservedAtMs: ms(d.get('reservedAt')) ?? 0 }))

    // A round still open (a refresh, or a second tab) comes back as it is.
    const mine = deals.filter((d) => d.uid === caller.uid).sort((a, b) => a.round - b.round)
    const myVotes = new Set(votes.filter((v) => v.uid === caller.uid).map((v) => v.gameId))
    const last = mine[mine.length - 1]
    if (last && last.gameIds.some((id) => !myVotes.has(id))) return { status: 'open' as const, dealId: last.id }

    // Time's up: players finish the round they're in, but no new round starts.
    if (phase !== 'live') return { status: 'timeUp' as const }

    const hand = dealGames({ gameIds, uid: caller.uid, votes, deals: deals as DealRecord[], nowMs: now, size: ROUND_SIZE })
    if (!hand.length) return { status: 'allSeen' as const }
    const round = (last?.round ?? 0) + 1
    const dealId = `${caller.uid}_${round}`
    tx.create(ref.collection('deals').doc(dealId), { uid: caller.uid, round, gameIds: hand, reservedAt: Timestamp.fromMillis(now) })
    tx.update(ref, { dealCount: FieldValue.increment(1) })
    return { status: 'dealt' as const, dealId }
  })
}
