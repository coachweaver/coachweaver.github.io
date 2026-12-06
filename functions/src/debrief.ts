// submitDebrief: one member, one answer per event, anonymous to everyone.
//
// The "who answered" record (debriefSubmissions/{uid}) holds no answers. The answers are only
// ever added into shared totals: score sums in debrief/scores, written answers dropped at a
// random place in the lists in debrief/comments. No answer is stored on its own, so there is
// no document a time or an id could tie back to a person. Both writes happen in one
// transaction, so a member can't be counted without their answer or answer twice.
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { MIN_ANSWERS, SCORE_KEYS, checkAnswer, debriefWindow, insertShuffled, windowState } from '../../shared/debrief.js'
import type { PlanEvent } from '../../shared/types.js'

type Caller = { uid: string; token: Record<string, unknown> }

// Members answer. An officer whose year has ended counts as a member, like in the rules.
export function canAnswer(token: Record<string, unknown>, now: number): boolean {
  if (token.role === 'member') return true
  return token.role === 'officer' && now >= Number(token.officerUntil ?? 0)
}

export async function submitDebrief(caller: Caller, data: unknown, schoolDomain: string, now = Date.now()) {
  const email = String(caller.token.email ?? '').toLowerCase()
  if (caller.token.email_verified !== true || email.split('@')[1] !== schoolDomain.toLowerCase()) {
    throw new HttpsError('permission-denied', 'Sign in with your school account.')
  }
  if (!canAnswer(caller.token, now)) throw new HttpsError('permission-denied', 'Only club members answer the debrief.')

  const eventId = (data as { eventId?: unknown } | null)?.eventId
  if (typeof eventId !== 'string' || eventId === '' || eventId.includes('/')) throw new HttpsError('invalid-argument', 'Pick an event.')
  const checked = checkAnswer(data)
  if (!checked.ok) throw new HttpsError('invalid-argument', checked.reason)
  const a = checked.answer

  const db = getFirestore()
  const eventRef = db.doc(`events/${eventId}`)
  const mineRef = eventRef.collection('debriefSubmissions').doc(caller.uid)
  const countRef = eventRef.collection('debrief').doc('count')
  const scoresRef = eventRef.collection('debrief').doc('scores')
  const commentsRef = eventRef.collection('debrief').doc('comments')

  const settings = (await db.doc('settings/app').get()).data() ?? {}

  return db.runTransaction(async (tx) => {
    const [eventSnap, mine, scores, comments] = await Promise.all([tx.get(eventRef), tx.get(mineRef), tx.get(scoresRef), tx.get(commentsRef)])
    if (!eventSnap.exists) throw new HttpsError('not-found', 'That event isn’t here anymore.')
    if (mine.exists) throw new HttpsError('already-exists', 'You already answered this debrief. Thanks.')

    const e = eventSnap.data() as PlanEvent
    const types = settings.eventTypes ?? {}
    const w = debriefWindow(e, types.pepRally?.totalMin ?? 30, types[e.type]?.milestoneOffsets?.debriefClose ?? 2)
    const state = windowState(w, now)
    if (state === 'notYet') throw new HttpsError('failed-precondition', 'The debrief opens when the event ends.')
    if (state === 'closed') throw new HttpsError('failed-precondition', 'This debrief has closed.')

    const count = (scores.get('count') ?? 0) + 1
    const sums = (scores.get('sums') ?? { q1: 0, q2: 0, q3: 0 }) as Record<string, number>
    const best: string[] = comments.get('best') ?? []
    const change: string[] = comments.get('change') ?? []

    tx.create(mineRef, { submittedAt: FieldValue.serverTimestamp() })
    tx.set(countRef, { count })
    tx.set(scoresRef, { count, sums: Object.fromEntries(SCORE_KEYS.map((k) => [k, (sums[k] ?? 0) + a[k]])) })
    tx.set(commentsRef, {
      count,
      best: a.best ? insertShuffled(best, a.best) : best,
      change: a.change ? insertShuffled(change, a.change) : change,
    })
    return { count, resultsOpen: count >= MIN_ANSWERS }
  })
}
