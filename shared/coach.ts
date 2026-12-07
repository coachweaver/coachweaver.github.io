// The AI coach's pure logic: what the model sees, with every person swapped for a label,
// and how its reply is checked. Shared by the askCoach function (builds and checks) and the
// app (swaps labels back to names). No names or emails ever leave this file's snapshot.
import { energyWarnings, type EnergyRules } from './energy.js'
import { homeGamePhases, inShowOrder, pepRallyClock } from './clock.js'
import { missingFields } from './readiness.js'
import { MILESTONE_ORDER, daysBetween } from './milestones.js'
import type { MilestoneKey, MilestoneStatus, PlanEvent, Segment, Team } from './types.js'

export const QUESTION_MAX = 300
export const MESSAGE_MAX = 400
// Kevin writes this word where the asker's first name goes. Only the browser swaps the name in.
export const ASKER = 'Asker'
export const POST_EVENT_QUESTIONS = ['What slowed our planning down?', 'What should next event’s planners do differently?']

// Fields the coach may reformat. Only the officers' own words, never new content.
export const SUGGESTIBLE = ['title', 'howToPlay', 'winCondition', 'crowdAction', 'transitionOut', 'startCue', 'keyMessage', 'players', 'performers', 'speaker'] as const
export type SuggestibleField = (typeof SUGGESTIBLE)[number]

export type CoachPerson = { id: string; displayName: string; firstName?: string; role: string; team: Team | null }
export type CoachTask = { title: string; ownerUid?: string; ownerTeam?: Team; dueAt?: string; size: string; segmentId?: string | null; done: boolean }
export type CoachPartner = { partner: string; partnerType: string; need: string; askBy?: string; status: string }
export type CoachMilestone = { key: MilestoneKey; dueDate: string; status: MilestoneStatus }

export type CoachReply = { message?: string; questions: string[]; hint: string | null; suggestions: { segmentId: string; field: string; after: string }[] }
export type Suggestion = { segmentId: string; field: SuggestibleField; before: string; after: string; status: 'open' | 'accepted' | 'rejected' }

// ---------- Labels ----------

const ROLE_WORD: Record<string, string> = { sponsor: 'Sponsor', officer: 'Officer', member: 'Member', viewer: 'Student' }
const letter = (n: number) => (n < 26 ? String.fromCharCode(65 + n) : `${String.fromCharCode(65 + Math.floor(n / 26) - 1)}${String.fromCharCode(65 + (n % 26))}`)
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Hands out "Officer A", "Member B", "Teacher A" and so on, and remembers what each stands for.
export class Labeler {
  private byKey = new Map<string, string>()
  private counts = new Map<string, number>()
  readonly labels: Record<string, string> = {} // label -> the real name or text, kept in Firestore only
  private names: { re: RegExp; id: string }[]

  constructor(private people: CoachPerson[]) {
    const entries: { name: string; id: string }[] = []
    for (const p of people) {
      const full = p.displayName?.trim()
      if (!full || full === 'Someone') continue
      entries.push({ name: full, id: p.id })
      const first = full.split(/\s+/)[0]
      if (first.length >= 3 && first !== full) entries.push({ name: first, id: p.id })
    }
    // Longest names first, so "Jordan Lee" is replaced before "Jordan".
    entries.sort((a, b) => b.name.length - a.name.length)
    this.names = entries.map((e) => ({ re: new RegExp(`\\b${escapeRe(e.name)}\\b`, 'gi'), id: e.id }))
  }

  private next(word: string, key: string, real: string): string {
    const existing = this.byKey.get(key)
    if (existing) return existing
    const n = this.counts.get(word) ?? 0
    this.counts.set(word, n + 1)
    const label = `${word} ${letter(n)}`
    this.byKey.set(key, label)
    this.labels[label] = real
    return label
  }

  person(uid?: string | null): string | null {
    if (!uid) return null
    const p = this.people.find((x) => x.id === uid)
    return this.next(ROLE_WORD[p?.role ?? 'viewer'] ?? 'Student', `u:${uid}`, p?.displayName ?? 'Someone')
  }

  partner(type: string, name: string): string {
    const word = type === 'av' ? 'AV contact' : type.charAt(0).toUpperCase() + type.slice(1)
    return this.next(word, `p:${type}:${name.trim().toLowerCase()}`, name.trim())
  }

  // The word Kevin uses for the officer who asked, mapped to their first name for the browser.
  asker(uid: string): string {
    const p = this.people.find((x) => x.id === uid)
    const first = p?.firstName?.trim() || p?.displayName?.trim().split(/\s+/)[0]
    if (!first || first === 'Someone') return ''
    this.labels[ASKER] = first
    return ASKER
  }

  // Replaces any roster name typed into free text with that person's label.
  scrub(text?: string | null): string {
    if (!text) return ''
    return this.names.reduce((out, n) => out.replace(n.re, () => this.person(n.id)!), text)
  }
}

// The browser puts names back. Longest labels first so "Officer AB" isn't read as "Officer A".
export function unlabel(text: string, labels: Record<string, string> | undefined): string {
  if (!labels) return text
  return Object.keys(labels)
    .sort((a, b) => b.length - a.length)
    .reduce((t, label) => t.replace(new RegExp(`\\b${escapeRe(label)}\\b`, 'g'), labels[label]), text)
}

// ---------- Snapshot ----------

export type SnapshotInput = {
  event: PlanEvent
  segments: (Segment & { id: string })[]
  tasks: CoachTask[]
  partners: CoachPartner[]
  milestones: CoachMilestone[]
  people: CoachPerson[]
  principles: string[]
  infoCapMin: number
  showMin: number
  energyRules: EnergyRules
  today: string
}

// How hard to push: curious at kickoff, plain about gaps at drafts, firm from Ready on.
export function stageFor(milestones: CoachMilestone[], today: string): { current: MilestoneKey | null; tone: 'curious' | 'plain' | 'firm' } {
  const sorted = MILESTONE_ORDER.map((k) => milestones.find((m) => m.key === k)).filter((m): m is CoachMilestone => !!m)
  const current = sorted.find((m) => m.status !== 'done' && m.key !== 'debriefClose')?.key ?? null
  const readyDate = sorted.find((m) => m.key === 'ready')?.dueDate
  const draftsDate = sorted.find((m) => m.key === 'drafts')?.dueDate
  const tone = readyDate && today >= readyDate ? 'firm' : draftsDate && today >= draftsDate ? 'plain' : 'curious'
  return { current, tone }
}

const filled = (v: unknown) => (typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null)

function segmentView(s: Segment & { id: string }, n: number, L: Labeler, infoCapMin: number) {
  const base: Record<string, unknown> = {
    id: s.id,
    number: n,
    ...(s.phase ? { phase: s.phase } : {}),
    type: s.type,
    title: L.scrub(s.title),
    owner: L.person(s.ownerUid),
    minutes: s.minutes ?? null,
    energy: s.energy ?? null,
    crowdRole: s.crowdRole ?? null,
    crowdAction: L.scrub(s.crowdAction),
    transitionOut: L.scrub(s.transitionOut),
    status: s.status,
    missingFields: missingFields(s, infoCapMin),
  }
  if (s.type === 'game') {
    Object.assign(base, {
      howToPlay: (s.howToPlay ?? []).map((x) => L.scrub(x)),
      winCondition: L.scrub(s.winCondition),
      players: L.scrub(s.players),
      supplies: s.suppliesNone ? 'none needed' : (s.supplies ?? []).map((x) => ({ item: L.scrub(x.item), qty: x.qty, bringer: L.person(x.bringerUid) })),
      song: s.songNone ? 'none' : filled(s.songLink) ? 'linked' : 'missing',
      setupReset: L.person(s.setupResetOwnerUid),
    })
  } else if (s.type === 'hype') {
    Object.assign(base, { performers: L.scrub(s.performers), media: s.mediaNone ? 'none' : filled(s.mediaLink) ? 'linked' : 'missing', startCue: L.scrub(s.startCue) })
  } else if (s.type === 'recognition') {
    // Honorees are almost always student names, so the coach only learns whether they're listed.
    Object.assign(base, {
      honorees: filled(s.honorees) ? 'listed (names withheld)' : 'missing',
      nameList: filled(s.nameListLink) ? 'linked' : 'missing',
      presenter: L.person(s.presenterUid),
      walkup: s.walkupNone ? 'none' : filled(s.walkupLink) ? 'linked' : 'missing',
    })
  } else if (s.type === 'info') {
    Object.assign(base, { speaker: L.scrub(s.speaker), keyMessage: L.scrub(s.keyMessage) })
  }
  return base
}

export function buildSnapshot(input: SnapshotInput, extra: { focusSegmentId?: string | null; question?: string; hintAllowed: boolean; trigger: string; milestoneKey?: string; askerUid?: string | null }) {
  const L = new Labeler(input.people)
  const ordered = inShowOrder(input.segments) as (Segment & { id: string })[]
  const segments = ordered.map((s, i) => segmentView(s, i + 1, L, input.infoCapMin))
  const e = input.event
  const stage = stageFor(input.milestones, input.today)
  const clock =
    e.type === 'pepRally'
      ? pepRallyClock(ordered, input.showMin)
      : { phases: homeGamePhases(ordered, e.phaseBoxes ?? {}) }
  const numberOf = (id?: string | null) => (id ? ordered.findIndex((s) => s.id === id) + 1 || null : null)

  const snapshot = {
    trigger: extra.trigger,
    ...(extra.milestoneKey ? { milestoneCheckIn: extra.milestoneKey } : {}),
    event: {
      type: e.type === 'pepRally' ? 'pep rally' : 'home game',
      ...(e.sport ? { sport: e.sport } : {}),
      title: L.scrub(e.title),
      date: e.date,
      daysUntil: daysBetween(input.today, e.date),
      theme: L.scrub(e.theme),
      goals: (e.goals ?? []).map((g) => L.scrub(g)),
      status: e.status,
    },
    currentMilestone: stage.current,
    tone: stage.tone,
    milestones: input.milestones.map((m) => ({ key: m.key, due: m.dueDate, status: m.status })),
    coachingPrinciples: input.principles,
    clock,
    energyWarnings: energyWarnings(ordered, input.energyRules).map((w) => L.scrub(w.message)),
    segments,
    openTasks: input.tasks
      .filter((t) => !t.done)
      .map((t) => ({
        title: L.scrub(t.title),
        owner: t.ownerUid ? L.person(t.ownerUid) : t.ownerTeam ? `${t.ownerTeam} team` : null,
        due: t.dueAt ?? null,
        overdue: !!t.dueAt && t.dueAt < input.today,
        size: t.size,
        segment: numberOf(t.segmentId),
      })),
    coordination: input.partners.map((c) => ({
      partner: L.partner(c.partnerType, c.partner),
      need: L.scrub(c.need),
      askBy: c.askBy ?? null,
      status: c.status,
      late: c.status === 'notAsked' && !!c.askBy && c.askBy < input.today,
    })),
    focus: extra.focusSegmentId ? { segmentNumber: numberOf(extra.focusSegmentId), segmentId: extra.focusSegmentId } : 'whole event',
    officerQuestion: extra.question ? L.scrub(extra.question.slice(0, QUESTION_MAX)) : null,
    hintAllowed: extra.hintAllowed,
  }
  // Only sometimes: the caller picks when Kevin may use the asker's first name.
  const asker = extra.askerUid ? L.asker(extra.askerUid) : ''
  if (asker) Object.assign(snapshot, { asker })
  return { snapshot, labels: L.labels }
}

// JSON with keys sorted at every level, so the same data always gives the same text.
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(v ?? null)
}

// A fingerprint of what the officers are asking about. Same fingerprint means "nothing changed".
export function planFingerprint(segments: (Segment & { id: string })[], focusSegmentId?: string | null): string {
  const strip = (s: Segment) => {
    const { status, missingFields: _m, readyBy: _r, overrideReason: _o, rehearsalActualSec: _a, ...rest } = s as Segment & Record<string, unknown>
    return { ...rest, status }
  }
  const scope = focusSegmentId ? segments.filter((s) => s.id === focusSegmentId) : inShowOrder(segments)
  const json = stable(scope.map(strip))
  let h = 5381
  for (let i = 0; i < json.length; i++) h = ((h << 5) + h + json.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

// A hint unlocks on the second ask about the same thing with nothing changed, once.
export function hintAllowed(previous: { fingerprint: string; hint?: string | null }[], fingerprint: string): boolean {
  const same = previous.filter((p) => p.fingerprint === fingerprint)
  return same.length >= 1 && !same.some((p) => p.hint)
}

// ---------- Checking the reply ----------

const asText = (v: unknown) => (Array.isArray(v) ? v.join('\n') : typeof v === 'string' ? v : '')

// Keeps what the rules allow: a short message, up to 3 questions, a hint only when unlocked, and suggestions that
// reformat words already in the plan. Anything else is dropped, not trusted.
// earlier: suggestions already offered in this event. One still waiting or rejected for the same
// segment and field, with the field unchanged since, isn't offered again.
export function checkReply(
  reply: CoachReply,
  segments: (Segment & { id: string })[],
  allowHint: boolean,
  opts: { focusSegmentId?: string | null; earlier?: Suggestion[] } = {},
): { message: string; questions: string[]; hint: string | null; suggestions: Suggestion[] } {
  const message = (reply.message ?? '').trim().slice(0, MESSAGE_MAX)
  const questions = (reply.questions ?? []).map((q) => q.trim()).filter(Boolean).slice(0, 3)
  const hint = allowHint && reply.hint?.trim() ? reply.hint.trim() : null
  const suggestions: Suggestion[] = []
  for (const s of reply.suggestions ?? []) {
    const seg = segments.find((x) => x.id === s.segmentId)
    if (!seg || !(SUGGESTIBLE as readonly string[]).includes(s.field)) continue
    const before = asText((seg as Record<string, unknown>)[s.field])
    const after = s.after?.trim() ?? ''
    if (!before.trim() || !after || after === before.trim()) continue
    if (s.field === 'howToPlay' && after.split('\n').filter((x) => x.trim()).length > 3) continue
    if (suggestions.some((x) => x.segmentId === s.segmentId && x.field === s.field)) continue
    if (opts.focusSegmentId && s.segmentId !== opts.focusSegmentId) continue
    if ((opts.earlier ?? []).some((x) => x.segmentId === s.segmentId && x.field === s.field && x.status !== 'accepted' && x.before === before)) continue
    suggestions.push({ segmentId: s.segmentId, field: s.field as SuggestibleField, before, after, status: 'open' })
  }
  const fallback = !message && !questions.length ? ['What part of this plan are you least sure about right now?'] : questions
  return { message, questions: fallback, hint, suggestions: suggestions.slice(0, 3) }
}

// What an accepted suggestion writes to the segment.
export function suggestionValue(field: SuggestibleField, after: string): string | string[] {
  return field === 'howToPlay' ? after.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 3) : after
}
