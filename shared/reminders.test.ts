import { describe, expect, it } from 'vitest'
import {
  canAnswerDebrief,
  debriefEmail,
  debriefNonSubmitters,
  digestEmail,
  dueState,
  dueWords,
  eventStatus,
  ownerDigests,
  shortDate,
  sponsorEmail,
  type Person,
  type ReminderMilestone,
  type ReminderTask,
} from './reminders'

const NOW = Date.UTC(2027, 0, 11, 12)
const today = '2027-01-11' // a Monday
const person = (uid: string, over: Partial<Person> = {}): Person => ({
  uid,
  displayName: `Kid ${uid}`,
  email: `${uid}@school.test`,
  role: 'member',
  team: null,
  active: true,
  officerUntil: null,
  ...over,
})
const events = [{ id: 'e1', title: 'Winter rally', date: '2027-01-15' }]
const task = (over: Partial<ReminderTask>): ReminderTask => ({ eventId: 'e1', title: 'Posters', done: false, ...over })
const ms = (over: Partial<ReminderMilestone>): ReminderMilestone => ({ eventId: 'e1', key: 'ready', dueDate: '2027-01-08', status: 'behind', ...over })

describe('dueState', () => {
  it('is overdue before today, soon within 2 days, otherwise nothing', () => {
    expect(dueState('2027-01-10', today)).toBe('overdue')
    expect(dueState('2027-01-11', today)).toBe('soon')
    expect(dueState('2027-01-13', today)).toBe('soon')
    expect(dueState('2027-01-14', today)).toBe(null)
    expect(dueState(undefined, today)).toBe(null)
  })
})

describe('ownerDigests', () => {
  const officer = person('o1', { role: 'officer', officerUntil: Date.UTC(2027, 4, 15) })
  const people = [person('m1', { team: 'Promo' }), person('m2', { team: 'Promo' }), person('m3'), officer, person('v1', { role: 'viewer', team: 'Promo' })]

  it('batches everything for one person into one digest', () => {
    const d = ownerDigests({
      today,
      now: NOW,
      events,
      people,
      milestones: [],
      tasks: [task({ ownerUid: 'm3', dueAt: '2027-01-12' }), task({ ownerUid: 'm3', title: 'Mic', dueAt: '2027-01-09' })],
    })
    expect(d).toHaveLength(1)
    expect(d[0].person.uid).toBe('m3')
    expect(d[0].items.map((i) => i.title)).toEqual(['Mic', 'Posters']) // overdue first
  })

  it('skips done tasks, tasks with no date and tasks more than 2 days out', () => {
    const d = ownerDigests({
      today,
      now: NOW,
      events,
      people,
      milestones: [],
      tasks: [task({ ownerUid: 'm3', dueAt: '2027-01-12', done: true }), task({ ownerUid: 'm3' }), task({ ownerUid: 'm3', dueAt: '2027-01-20' })],
    })
    expect(d).toEqual([])
  })

  it('sends a team task to members and officers on that team, not viewers', () => {
    const d = ownerDigests({ today, now: NOW, events, people, milestones: [], tasks: [task({ ownerTeam: 'Promo', dueAt: today })] })
    expect(d.map((x) => x.person.uid).sort()).toEqual(['m1', 'm2'])
  })

  it('sends due and behind milestones to active officers only', () => {
    const expired = person('o2', { role: 'officer', officerUntil: Date.UTC(2026, 4, 15) })
    const d = ownerDigests({
      today,
      now: NOW,
      events,
      people: [...people, expired],
      tasks: [],
      milestones: [ms({}), ms({ key: 'rehearsal', dueDate: '2027-01-12', status: 'due' }), ms({ key: 'lock', dueDate: '2027-01-14', status: 'upcoming' }), ms({ key: 'drafts', dueDate: '2027-01-01', status: 'done' })],
    })
    expect(d.map((x) => x.person.uid)).toEqual(['o1'])
    expect(d[0].items.map((i) => i.title)).toEqual(['Ready', 'Rehearsal'])
  })

  it('ignores inactive people and tasks for events it was not given', () => {
    const d = ownerDigests({
      today,
      now: NOW,
      events,
      people: [person('m3', { active: false })],
      milestones: [],
      tasks: [task({ ownerUid: 'm3', dueAt: today }), task({ eventId: 'old', ownerUid: 'm3', dueAt: today })],
    })
    expect(d).toEqual([])
  })
})

describe('email text', () => {
  it('formats dates in plain words', () => {
    expect(shortDate('2027-01-15')).toBe('Fri, Jan 15')
    expect(dueWords('2027-01-09', today)).toBe('Was due Sat, Jan 9')
    expect(dueWords(today, today)).toBe('Due today by 8:00pm')
    expect(dueWords('2027-01-12', today)).toBe('Due tomorrow by 8:00pm')
    expect(dueWords('2027-01-13', today)).toBe('Due Wed, Jan 13 by 8:00pm')
  })

  it('writes the digest with no em dashes or semicolons and escapes HTML', () => {
    const e = digestEmail(
      {
        person: person('m3', { displayName: 'Ana Lopez' }),
        items: [
          { kind: 'task', eventTitle: 'Winter <rally>', title: 'Posters & signs', dueDate: '2027-01-09', overdue: true },
          { kind: 'milestone', eventTitle: 'Winter <rally>', title: 'Rehearsal', dueDate: '2027-01-12', overdue: false },
        ],
      },
      today,
    )
    expect(e.to).toBe('m3@school.test')
    expect(e.subject).toBe('Pit Crew: 2 things we need from you (1 late)')
    expect(e.text).toContain("Here's what we need from you in the next 2 days, by Wednesday at 8:00pm.")
    expect(e.text).toContain('One of these is already late')
    expect(e.text).toContain('Thanks,\nPit Crew')
    expect(digestEmail({ person: person('m3'), items: [{ kind: 'task', eventTitle: 'R', title: 'X', dueDate: '2027-01-09', overdue: true }] }, today).subject).toBe('Pit Crew: 1 thing we need from you (1 late)')
    expect(e.text).toContain('Hi Ana,')
    expect(e.text).toContain('- Rehearsal milestone. Due tomorrow by 8:00pm')
    expect(e.html).toContain('Winter &lt;rally&gt;')
    expect(e.html).toContain('Posters &amp; signs')
    for (const s of [e.subject, e.text]) expect(s).not.toMatch(/[—;]/)
  })
})

describe('Monday status', () => {
  it('marks an event Behind with what is behind, or On track', () => {
    const behind = eventStatus(events[0], [ms({})], [task({ dueAt: '2027-01-10' }), task({ title: 'Done one', dueAt: '2027-01-01', done: true })], today)
    expect(behind.behind).toEqual(['Ready milestone was due Fri, Jan 8', 'Task "Posters" was due Sun, Jan 10'])
    const fine = eventStatus(events[0], [ms({ status: 'done' })], [task({ dueAt: '2027-01-12' })], today)
    expect(fine.behind).toEqual([])

    const e = sponsorEmail(person('s1', { role: 'sponsor' }), [behind, { event: { id: 'e2', title: 'Hoops night', date: '2027-01-20' }, behind: [] }])
    expect(e.subject).toBe('Pit Crew: 1 of 2 events behind')
    expect(e.text).toContain('Winter rally, Fri, Jan 15: Behind')
    expect(e.text).toContain('Hoops night, Wed, Jan 20: On track')
    expect(e.text).not.toMatch(/[—;]/)
  })

  it('still sends a short note when nothing is coming up', () => {
    expect(sponsorEmail(person('s1', { role: 'sponsor' }), []).subject).toBe('Pit Crew: no upcoming events')
    expect(sponsorEmail(person('s1', { role: 'sponsor' }), [{ event: events[0], behind: [] }]).subject).toBe('Pit Crew: Winter rally is on track')
  })
})

describe('debrief reminder', () => {
  it('goes to members and expired officers who have not answered', () => {
    const people = [
      person('m1'),
      person('m2'),
      person('o1', { role: 'officer', officerUntil: Date.UTC(2027, 4, 15) }),
      person('o2', { role: 'officer', officerUntil: Date.UTC(2026, 4, 15) }),
      person('s1', { role: 'sponsor' }),
      person('v1', { role: 'viewer' }),
      person('m3', { active: false }),
    ]
    expect(canAnswerDebrief(people[3], NOW)).toBe(true)
    expect(debriefNonSubmitters(people, new Set(['m2']), NOW).map((p) => p.uid)).toEqual(['m1', 'o2'])
  })

  it('says the debrief closes today', () => {
    const e = debriefEmail(person('m1'), events[0])
    expect(e.subject).toBe('Pit Crew: how did Winter rally go? (closes tonight)')
    expect(e.text).not.toMatch(/[—;]/)
  })
})
