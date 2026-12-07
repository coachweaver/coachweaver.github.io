// Who gets which email, and what it says. Pure functions, so they are easy to test.
// The 7 a.m. jobs in functions/src/email.ts read Firestore and pass the data in here.
// Dates are 'YYYY-MM-DD' strings in school time (see milestones.ts).
import { addDays, daysBetween } from './milestones.js'
import type { MilestoneKey, MilestoneStatus, Team } from './types.js'

export const APP_URL = 'https://pitcrew.club'
export const DUE_SOON_DAYS = 2 // the same window the Tasks tab calls Due

export const MILESTONE_LABELS: Record<MilestoneKey, string> = {
  kickoff: 'Kickoff',
  drafts: 'Drafts',
  ready: 'Ready',
  rehearsal: 'Rehearsal',
  lock: 'Lock',
  debriefClose: 'Debrief closes',
}

export type Person = {
  uid: string
  displayName: string
  email: string
  role: 'sponsor' | 'officer' | 'member' | 'viewer'
  team: Team | null
  active: boolean
  officerUntil: number | null // ms. After this an officer acts as a member
}

export type ReminderEvent = { id: string; title: string; date: string }
export type ReminderTask = { eventId: string; title: string; ownerUid?: string; ownerTeam?: Team; dueAt?: string; done: boolean }
export type ReminderMilestone = { eventId: string; key: MilestoneKey; dueDate: string; status: MilestoneStatus }

export type Email = { to: string; subject: string; text: string; html: string }

// ---------- Who counts as what ----------

export function isActiveOfficer(p: Person, now: number): boolean {
  return p.active && p.role === 'officer' && (p.officerUntil === null || now < p.officerUntil)
}

// The same people the debrief lets answer: members, and officers whose year has ended.
export function canAnswerDebrief(p: Person, now: number): boolean {
  if (!p.active) return false
  if (p.role === 'member') return true
  return p.role === 'officer' && p.officerUntil !== null && now >= p.officerUntil
}

// Overdue, due within 2 days, or neither.
export function dueState(dueDate: string | undefined, today: string): 'overdue' | 'soon' | null {
  if (!dueDate) return null
  const days = daysBetween(today, dueDate)
  if (days < 0) return 'overdue'
  if (days <= DUE_SOON_DAYS) return 'soon'
  return null
}

// ---------- The daily owner email ----------

export type DigestItem = { kind: 'task' | 'milestone'; eventTitle: string; title: string; dueDate: string; overdue: boolean }
export type Digest = { person: Person; items: DigestItem[] }

// One digest per person with at least one item. Tasks go to their owner, or to everyone on the
// owner team. Milestones have no owner, so they go to every active officer.
export function ownerDigests(input: {
  today: string
  now: number
  events: ReminderEvent[]
  tasks: ReminderTask[]
  milestones: ReminderMilestone[]
  people: Person[]
}): Digest[] {
  const eventTitle = new Map(input.events.map((e) => [e.id, e.title]))
  const people = input.people.filter((p) => p.active && p.email)
  const byUid = new Map<string, DigestItem[]>()
  const add = (uid: string, item: DigestItem) => {
    const list = byUid.get(uid) ?? []
    list.push(item)
    byUid.set(uid, list)
  }

  for (const t of input.tasks) {
    if (t.done || !eventTitle.has(t.eventId)) continue
    const state = dueState(t.dueAt, input.today)
    if (!state) continue
    const item: DigestItem = { kind: 'task', eventTitle: eventTitle.get(t.eventId)!, title: t.title, dueDate: t.dueAt!, overdue: state === 'overdue' }
    if (t.ownerUid) add(t.ownerUid, item)
    else if (t.ownerTeam) {
      for (const p of people) if (p.team === t.ownerTeam && (p.role === 'member' || p.role === 'officer')) add(p.uid, item)
    }
  }

  const officers = people.filter((p) => isActiveOfficer(p, input.now))
  for (const m of input.milestones) {
    if (m.status === 'done' || !eventTitle.has(m.eventId)) continue
    const state = dueState(m.dueDate, input.today)
    if (!state) continue
    const item: DigestItem = { kind: 'milestone', eventTitle: eventTitle.get(m.eventId)!, title: MILESTONE_LABELS[m.key], dueDate: m.dueDate, overdue: state === 'overdue' }
    for (const o of officers) add(o.uid, item)
  }

  const digests: Digest[] = []
  for (const p of people) {
    const items = byUid.get(p.uid)
    if (!items?.length) continue
    items.sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title))
    digests.push({ person: p, items })
  }
  return digests
}

// ---------- Text helpers ----------

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "Fri, Jan 15"
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${DAYS[day].slice(0, 3)}, ${MONTHS[m - 1]} ${d}`
}

export const DUE_TIME = '8:00pm' // what "due" means in the emails: by 8:00pm that day

// "Was due Sun, Jan 10", "Due today by 8:00pm", "Due tomorrow by 8:00pm", "Due Fri, Jan 15 by 8:00pm"
export function dueWords(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate)
  if (days < 0) return `Was due ${shortDate(dueDate)}`
  if (days === 0) return `Due today by ${DUE_TIME}`
  if (days === 1) return `Due tomorrow by ${DUE_TIME}`
  return `Due ${shortDate(dueDate)} by ${DUE_TIME}`
}

// "Wednesday"
export function weekday(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there'
const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`

// Every email is from the team, so each one ends the same way.
function render(to: string, subject: string, greeting: string, paragraphs: string[], lists: { heading: string; lines: string[] }[], after: string[] = []): Email {
  const text = [
    greeting,
    '',
    ...paragraphs.flatMap((p) => [p, '']),
    ...lists.flatMap((l) => [l.heading, ...l.lines.map((x) => `- ${x}`), '']),
    ...after.flatMap((p) => [p, '']),
    'Thanks,',
    'Pit Crew',
    '',
    `Open the planner: ${APP_URL}`,
  ].join('\n')
  const html = [
    `<p>${esc(greeting)}</p>`,
    ...paragraphs.map((p) => `<p>${esc(p)}</p>`),
    ...lists.map((l) => `<p><strong>${esc(l.heading)}</strong></p>${l.lines.length ? `<ul>${l.lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`),
    ...after.map((p) => `<p>${esc(p)}</p>`),
    '<p>Thanks,<br>Pit Crew</p>',
    `<p><a href="${APP_URL}">Open the planner</a></p>`,
  ].join('\n')
  return { to, subject, text, html }
}

export function digestEmail(d: Digest, today: string): Email {
  const overdue = d.items.filter((i) => i.overdue).length
  const subject = `Pit Crew: ${things(d.items.length)} we need from you${overdue ? ` (${overdue} late)` : ''}`
  const events = [...new Set(d.items.map((i) => i.eventTitle))]
  const lists = events.map((title) => ({
    heading: title,
    lines: d.items
      .filter((i) => i.eventTitle === title)
      .map((i) => `${i.kind === 'milestone' ? `${i.title} milestone` : i.title}. ${dueWords(i.dueDate, today)}`),
  }))
  const intro = [`Here's what we need from you in the next 2 days, by ${weekday(addDays(today, DUE_SOON_DAYS))} at ${DUE_TIME}.`]
  if (overdue) intro.push(overdue === 1 ? "One of these is already late, so start there if you can." : `${overdue} of these are already late, so start there if you can.`)
  return render(d.person.email, subject, `Hi ${firstName(d.person.displayName)},`, intro, lists, [
    "If something is stuck or you need a hand, tell an officer or a sponsor. We'd rather know early.",
  ])
}

// ---------- The Monday sponsor email ----------

export type EventStatusReport = { event: ReminderEvent; behind: string[] }

// Behind: any milestone past due and not done, or any task past due and not done.
export function eventStatus(event: ReminderEvent, milestones: ReminderMilestone[], tasks: ReminderTask[], today: string): EventStatusReport {
  const behind: string[] = []
  for (const m of milestones) {
    if (m.eventId !== event.id || m.status === 'done') continue
    if (dueState(m.dueDate, today) === 'overdue') behind.push(`${MILESTONE_LABELS[m.key]} milestone was due ${shortDate(m.dueDate)}`)
  }
  for (const t of tasks) {
    if (t.eventId !== event.id || t.done) continue
    if (dueState(t.dueAt, today) === 'overdue') behind.push(`Task "${t.title}" was due ${shortDate(t.dueAt!)}`)
  }
  return { event, behind }
}

export function sponsorEmail(sponsor: Person, reports: EventStatusReport[]): Email {
  const behindCount = reports.filter((r) => r.behind.length > 0).length
  const n = reports.length
  const subject =
    n === 0 ? 'Pit Crew: no upcoming events'
    : n === 1 ? `Pit Crew: ${reports[0].event.title} is ${behindCount ? 'behind' : 'on track'}`
    : behindCount > 0 ? `Pit Crew: ${behindCount} of ${n} events behind`
    : `Pit Crew: all ${n} events on track`
  const greeting = `Hi ${firstName(sponsor.displayName)},`
  if (n === 0) return render(sponsor.email, subject, greeting, ["There are no upcoming events on the planner right now, so nothing needs you this week."], [])
  const lists = reports.map((r) => ({
    heading: `${r.event.title}, ${shortDate(r.event.date)}: ${r.behind.length ? 'Behind' : 'On track'}`,
    lines: r.behind,
  }))
  const after = behindCount
    ? ['The officers get a reminder every morning about anything late. A quick check-in from you this week would help too.']
    : ['Nothing is behind, so nothing needs you this week.']
  return render(sponsor.email, subject, greeting, ["Here's where each upcoming event stands this week."], lists, after)
}

// ---------- The debrief reminder ----------

// Members who could answer and haven't. Sent once, on the "Debrief closes" day.
export function debriefNonSubmitters(people: Person[], submitted: Set<string>, now: number): Person[] {
  return people.filter((p) => p.email && canAnswerDebrief(p, now) && !submitted.has(p.uid))
}

export function debriefEmail(p: Person, event: ReminderEvent): Email {
  return render(
    p.email,
    `Pit Crew: how did ${event.title} go? (closes tonight)`,
    `Hi ${firstName(p.displayName)},`,
    [
      `The debrief for ${event.title} closes tonight. It takes about 2 minutes, and it's anonymous. Your answers shape what we keep and what we change next time.`,
      'Open the event in the planner and answer from the card at the top of the Plan tab.',
    ],
    [],
  )
}

// The morning of a team meeting, to everyone in the crew.
export function meetingEmail(p: Person, m: { title: string; place: string }, timeText: string, agenda: string[]): Email {
  return render(
    p.email,
    `Pit Crew: ${m.title} today at ${timeText}`,
    `Hi ${firstName(p.displayName)},`,
    [`${m.title} is today at ${timeText} in ${m.place}.`],
    agenda.length ? [{ heading: 'Agenda', lines: agenda }] : [],
  )
}
