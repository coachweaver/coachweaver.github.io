// The AI coach. askCoach answers an officer's tap. The daily job adds milestone check-ins and
// the post-event check-in. The model only ever sees the snapshot from shared/coach.ts, where
// every person is a label. The real names behind the labels stay in Firestore (coachNotes).
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { HttpsError } from 'firebase-functions/v2/https'
import { z } from 'zod'
import {
  POST_EVENT_QUESTIONS,
  QUESTION_MAX,
  SUGGESTIBLE,
  buildSnapshot,
  checkReply,
  hintAllowed,
  planFingerprint,
  type CoachReply,
  type Suggestion,
  type SnapshotInput,
} from '../../shared/coach.js'
import { addDays, todayInSchool } from '../../shared/milestones.js'
import type { PlanEvent, Segment } from '../../shared/types.js'
import { COACH_MODEL, SYSTEM_PROMPT } from './prompt.js'

const db = () => getFirestore()

export type ModelResult = { reply: CoachReply; inputTokens: number; outputTokens: number }
export type ModelCall = (snapshot: object) => Promise<ModelResult>

const ReplySchema = z.object({
  message: z.string(),
  questions: z.array(z.string()),
  hint: z.string().nullable(),
  suggestions: z.array(z.object({ segmentId: z.string(), field: z.enum(SUGGESTIBLE), after: z.string() })),
})

// The real call to Claude. Structured output keeps the reply in the JSON shape above.
export function claudeCall(apiKey: string): ModelCall {
  const client = new Anthropic({ apiKey })
  return async (snapshot) => {
    const res = await client.beta.messages.parse({
      model: COACH_MODEL,
      max_tokens: 16000,
      // If a safety check declines (very unlikely for event planning), the API retries on another model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(ReplySchema) },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: JSON.stringify(snapshot) }],
    })
    if (res.stop_reason === 'refusal' || !res.parsed_output) {
      throw new HttpsError('unavailable', 'Kevin couldn’t answer that one. Try asking a different way.')
    }
    return { reply: res.parsed_output, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens }
  }
}

// Officers (in their term) and sponsors, on a verified school account.
export function canUseCoach(token: Record<string, unknown>, schoolDomain: string, now: number): boolean {
  const email = String(token.email ?? '').toLowerCase()
  if (token.email_verified !== true || email.split('@')[1] !== schoolDomain.toLowerCase()) return false
  if (token.role === 'sponsor') return true
  return token.role === 'officer' && now < Number(token.officerUntil ?? 0)
}

// Everything the snapshot needs, read with admin access.
export async function loadPlan(eventId: string, today: string): Promise<SnapshotInput | null> {
  const ref = db().doc(`events/${eventId}`)
  const [eventSnap, segs, tasks, partners, milestones, people, settingsSnap] = await Promise.all([
    ref.get(),
    ref.collection('segments').get(),
    ref.collection('tasks').get(),
    ref.collection('coordination').get(),
    ref.collection('milestones').get(),
    db().collection('people').get(),
    db().doc('settings/app').get(),
  ])
  if (!eventSnap.exists) return null
  const s = settingsSnap.data() ?? {}
  return {
    event: eventSnap.data() as PlanEvent,
    segments: segs.docs.map((d) => ({ ...(d.data() as Segment), id: d.id })),
    tasks: tasks.docs.map((d) => d.data() as SnapshotInput['tasks'][number]),
    partners: partners.docs.map((d) => d.data() as SnapshotInput['partners'][number]),
    milestones: milestones.docs.map((d) => d.data() as SnapshotInput['milestones'][number]),
    people: people.docs.map((d) => ({ id: d.id, displayName: d.get('displayName'), firstName: d.get('firstName'), role: d.get('role'), team: d.get('team') ?? null })),
    principles: s.coachingPrinciples ?? [],
    infoCapMin: s.infoCapMin ?? 2,
    showMin: s.eventTypes?.pepRally?.showMin ?? 27,
    energyRules: s.energyRules ?? { openMin: 3, closeMin: 4, lowThreshold: 2 },
    today,
  }
}

// One ask from the club's daily allowance. Returns false when today's asks are used up.
export async function takeAsk(today: string, cap: number): Promise<boolean> {
  const ref = db().doc(`coachUsage/${today}`)
  return db().runTransaction(async (tx) => {
    const used = (await tx.get(ref)).get('count') ?? 0
    if (used >= cap) return false
    tx.set(ref, { count: used + 1, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    return true
  })
}
export const giveBackAsk = (today: string) => db().doc(`coachUsage/${today}`).set({ count: FieldValue.increment(-1) }, { merge: true })

type Caller = { uid: string; token: Record<string, unknown> }

// nameChance: how often Kevin may use the asker's first name. Rare on purpose.
export async function askCoach(caller: Caller, data: unknown, call: ModelCall, schoolDomain: string, now = Date.now(), nameChance = 0.2) {
  if (!canUseCoach(caller.token, schoolDomain, now)) throw new HttpsError('permission-denied', 'Only officers and sponsors can ask Kevin.')
  const d = (data ?? {}) as { eventId?: unknown; segmentId?: unknown; question?: unknown }
  if (typeof d.eventId !== 'string' || !d.eventId || d.eventId.includes('/')) throw new HttpsError('invalid-argument', 'Pick an event.')
  const segmentId = typeof d.segmentId === 'string' && d.segmentId ? d.segmentId : null
  const question = typeof d.question === 'string' ? d.question.trim().slice(0, QUESTION_MAX) : ''

  const today = todayInSchool(new Date(now))
  const plan = await loadPlan(d.eventId, today)
  if (!plan) throw new HttpsError('not-found', 'That event isn’t here anymore.')
  if (segmentId && !plan.segments.some((s) => s.id === segmentId)) throw new HttpsError('not-found', 'That segment isn’t here anymore.')

  // Hints: compare with earlier asks about the same thing.
  const notes = db().collection(`events/${d.eventId}/coachNotes`)
  const target = segmentId ?? 'event'
  const fingerprint = planFingerprint(plan.segments, segmentId)
  const allNotes = await notes.get()
  const earlierSuggestions = allNotes.docs.flatMap((n) => (n.get('suggestions') ?? []) as Suggestion[])
  const previous = allNotes.docs
    .filter((n) => n.get('trigger') === 'onDemand' && n.get('target') === target)
    .map((n) => ({ fingerprint: n.get('fingerprint') as string, hint: n.get('hint') as string | null }))
  const allowHint = hintAllowed(previous, fingerprint)

  const settings = (await db().doc('settings/app').get()).data() ?? {}
  if (!(await takeAsk(today, settings.coachDailyCap ?? 30))) {
    throw new HttpsError('resource-exhausted', 'Kevin is out of asks for today. He’s back at midnight.')
  }

  const { snapshot, labels } = buildSnapshot(plan, {
    focusSegmentId: segmentId,
    question,
    hintAllowed: allowHint,
    trigger: 'onDemand',
    askerUid: Math.random() < nameChance ? caller.uid : null,
  })
  let result: ModelResult
  try {
    result = await call(snapshot)
  } catch (e) {
    await giveBackAsk(today)
    if (e instanceof HttpsError) throw e
    console.error('coach call failed', e)
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      throw new HttpsError('failed-precondition', 'Kevin isn’t set up right. Ask a sponsor to check the API key.')
    }
    if (e instanceof Anthropic.RateLimitError) throw new HttpsError('unavailable', 'Kevin is busy right now. Try again in a minute.')
    throw new HttpsError('unavailable', 'Kevin didn’t answer. Try again in a minute.')
  }

  const checked = checkReply(result.reply, plan.segments, allowHint, { focusSegmentId: segmentId, earlier: earlierSuggestions })
  const ref = await notes.add({
    trigger: 'onDemand',
    target,
    segmentId,
    askedBy: caller.uid,
    question,
    fingerprint,
    ...checked,
    labels,
    model: COACH_MODEL,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    createdAt: FieldValue.serverTimestamp(),
  })
  return { noteId: ref.id }
}

// ---------- Scheduled check-ins (run by the 6 a.m. daily job) ----------

const CHECK_IN_KEYS = ['kickoff', 'drafts', 'ready', 'rehearsal', 'lock']

// A coach note on the day each milestone comes due. One per milestone, never repeated.
export async function milestoneCheckIns(call: ModelCall, now = Date.now()) {
  const today = todayInSchool(new Date(now))
  const events = await db().collection('events').where('status', 'in', ['Planning', 'Ready', 'Locked']).get()
  for (const e of events.docs) {
    const due = await e.ref.collection('milestones').where('dueDate', '==', today).get()
    for (const m of due.docs) {
      const key = m.get('key') as string
      if (!CHECK_IN_KEYS.includes(key) || m.get('status') === 'done') continue
      const noteRef = e.ref.collection('coachNotes').doc(`milestone-${key}`)
      if ((await noteRef.get()).exists) continue
      try {
        const plan = await loadPlan(e.id, today)
        if (!plan) continue
        const { snapshot, labels } = buildSnapshot(plan, { hintAllowed: false, trigger: 'milestone', milestoneKey: key })
        const result = await call(snapshot)
        const earlier = (await e.ref.collection('coachNotes').get()).docs.flatMap((n) => (n.get('suggestions') ?? []) as Suggestion[])
        await noteRef.create({
          trigger: 'milestone',
          target: 'event',
          segmentId: null,
          milestoneKey: key,
          ...checkReply(result.reply, plan.segments, false, { earlier }),
          labels,
          model: COACH_MODEL,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          createdAt: FieldValue.serverTimestamp(),
        })
      } catch (err) {
        console.error(`milestone check-in failed for ${e.id}/${key}`, err)
      }
    }
  }
}

// The day after an event, the spec's two questions for officers. No model call needed.
export async function postEventCheckIns(now = Date.now()) {
  const yesterday = addDays(todayInSchool(new Date(now)), -1)
  const events = await db().collection('events').where('date', '==', yesterday).get()
  for (const e of events.docs) {
    const ref = e.ref.collection('coachNotes').doc('postEvent')
    if ((await ref.get()).exists) continue
    await ref.create({
      trigger: 'postEvent',
      target: 'event',
      segmentId: null,
      questions: POST_EVENT_QUESTIONS,
      hint: null,
      suggestions: [],
      answers: {},
      inputTokens: 0,
      outputTokens: 0,
      createdAt: FieldValue.serverTimestamp(),
    })
  }
}
