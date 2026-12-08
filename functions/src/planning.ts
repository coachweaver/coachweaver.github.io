// Keeps derived planning data in step: each segment's missingFields, each event's summary,
// and the milestone dates and statuses. The app never writes these, the rules forbid it.
import { teamsOf } from '../../shared/types.js'
import { FieldValue, getFirestore, type DocumentReference } from 'firebase-admin/firestore'
import { computeSummary } from '../../shared/clock.js'
import { milestoneDates, milestoneStatus, todayInSchool, MILESTONE_ORDER } from '../../shared/milestones.js'
import { missingFields } from '../../shared/readiness.js'
import type { MilestoneKey, PlanEvent, Segment } from '../../shared/types.js'

const db = () => getFirestore()

type Settings = {
  infoCapMin: number
  eventTypes: {
    pepRally: { showMin: number; milestoneOffsets: Record<MilestoneKey, number> }
    homeGame: { milestoneOffsets: Record<MilestoneKey, number> }
  }
}

async function settings(): Promise<Settings> {
  const data = (await db().doc('settings/app').get()).data()
  if (!data) throw new Error('settings/app is missing')
  return data as Settings
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// Recomputes the event summary from all its segments. If the event was Ready and no longer
// qualifies, it goes back to Planning and loses its sign-off.
export async function refreshSummary(eventRef: DocumentReference, s?: Settings) {
  const cfg = s ?? (await settings())
  const [eventSnap, segSnap] = await Promise.all([eventRef.get(), eventRef.collection('segments').get()])
  if (!eventSnap.exists) return
  const event = eventSnap.data() as PlanEvent
  const segments = segSnap.docs.map((d) => d.data() as Segment)
  const summary = computeSummary(event, segments, cfg.eventTypes.pepRally.showMin)
  const update: Record<string, unknown> = {}
  if (!same(summary, event.summary)) update.summary = summary
  const qualifies = summary.segmentsTotal > 0 && summary.segmentsReady === summary.segmentsTotal && !summary.overClock
  if (event.status === 'Ready' && !qualifies) {
    update.status = 'Planning'
    update.signedOffBy = null
    update.signedOffAt = null
  }
  if (Object.keys(update).length > 0) await eventRef.update(update)
}

export async function handleSegmentWrite(eventId: string, segRef: DocumentReference, after: Segment | undefined) {
  const cfg = await settings()
  if (after) {
    const missing = missingFields(after, cfg.infoCapMin)
    // Only write when it changed, so this function's own write doesn't loop forever.
    if (!same(missing, after.missingFields)) await segRef.update({ missingFields: missing })
  }
  await refreshSummary(db().doc(`events/${eventId}`), cfg)
}

// Writes or moves the milestone dates. A milestone already marked done stays done.
export async function syncMilestones(eventRef: DocumentReference, event: PlanEvent, s?: Settings) {
  const cfg = s ?? (await settings())
  const dates = milestoneDates(event.date, cfg.eventTypes[event.type].milestoneOffsets)
  const today = todayInSchool()
  const existing = await eventRef.collection('milestones').get()
  const byKey = new Map(existing.docs.map((d) => [d.id, d.data()]))
  const batch = db().batch()
  let writes = 0
  for (const key of MILESTONE_ORDER) {
    const old = byKey.get(key)
    const done = old?.status === 'done'
    const next = { key, dueDate: dates[key], status: milestoneStatus(dates[key], today, done), doneAt: done ? old!.doneAt : null }
    if (!old || old.dueDate !== next.dueDate || old.status !== next.status) {
      batch.set(eventRef.collection('milestones').doc(key), next)
      writes++
    }
  }
  if (writes > 0) await batch.commit()
}

export async function handleEventWrite(eventRef: DocumentReference, before: PlanEvent | undefined, after: PlanEvent | undefined) {
  if (!after) {
    // The event was deleted: remove everything under it.
    await db().recursiveDelete(eventRef)
    return
  }
  const cfg = await settings()
  if (!before || before.date !== after.date || before.type !== after.type) await syncMilestones(eventRef, after, cfg)
  if (!before || !same(before.phaseBoxes, after.phaseBoxes)) await refreshSummary(eventRef, cfg)
}

// Daily: Upcoming turns Due, Due turns Behind. Done stays done.
export async function refreshAllMilestones() {
  const today = todayInSchool()
  const events = await db().collection('events').where('status', 'in', ['Planning', 'Ready', 'Locked']).get()
  for (const e of events.docs) {
    const ms = await e.ref.collection('milestones').get()
    const batch = db().batch()
    let writes = 0
    for (const m of ms.docs) {
      const data = m.data()
      const status = milestoneStatus(data.dueDate, today, data.status === 'done')
      if (status !== data.status) {
        batch.update(m.ref, { status })
        writes++
      }
    }
    if (writes > 0) await batch.commit()
  }
}

// Display names for the club (option a): name, teams, club title, grade and role. No email.
export async function mirrorPerson(uid: string, user: Record<string, unknown> | undefined) {
  const ref = db().doc(`people/${uid}`)
  if (!user) {
    await ref.delete()
    return
  }
  const person = {
    displayName: user.displayName ?? 'Someone',
    // A shown-as name ("Coach Weaver") stands in for the first name, so Kevin and the app greet by it.
    firstName: user.shownAs || user.firstName || null,
    team: user.team ?? null,
    teams: teamsOf(user),
    title: user.title ?? null,
    grade: user.grade ?? null,
    role: user.role ?? 'viewer',
    onRoster: user.onRoster ?? false,
    active: user.active ?? true,
  }
  const current = (await ref.get()).data()
  if (!same(person, current)) await ref.set({ ...person, updatedAt: FieldValue.serverTimestamp() })
}
