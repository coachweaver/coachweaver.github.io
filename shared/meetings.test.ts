import { describe, expect, it } from 'vitest'
import { agendaLines, clockTime, meetingEntry, meetingFingerprint, meetingInvitees, meetingRecipients } from './meetings.js'
import { dayWord, firstNameOf, meetingMail } from './meetingMail.js'
import type { Person } from './reminders.js'

const m = { title: 'Team meeting', date: '2027-01-12', startTime: '15:00', place: 'Coach Weaver’s room', agenda: '1. Rally theme\n- GTC game sign-ups\n\n' }
const person = (uid: string, role: Person['role'], extra: Partial<Person> = {}): Person => ({
  uid, displayName: `${uid} Person`, email: `${uid}@school.test`, role, team: null, active: true, officerUntil: null, ...extra,
})

describe('team meetings outside the app', () => {
  it('turn 15:00 into 3:00 PM', () => {
    expect(clockTime('15:00')).toBe('3:00 PM')
    expect(clockTime('07:45')).toBe('7:45 AM')
    expect(clockTime('12:00')).toBe('12:00 PM')
    expect(clockTime('00:30')).toBe('12:30 AM')
  })
  it('clean up agenda lines', () => {
    expect(agendaLines(m.agenda)).toEqual(['Rally theme', 'GTC game sign-ups'])
    expect(agendaLines('')).toEqual([])
  })
  it('go on the calendar for an hour, with the room and agenda', () => {
    const e = meetingEntry(m)
    expect(e.summary).toBe('Pit Crew Team meeting')
    expect(e.location).toBe('Coach Weaver’s room')
    expect(e.start).toEqual({ dateTime: '2027-01-12T15:00:00', timeZone: 'America/New_York' })
    expect(e.end).toEqual({ dateTime: '2027-01-12T16:00:00', timeZone: 'America/New_York' })
    expect(e.description).toContain('1. Rally theme\n2. GTC game sign-ups')
    expect(meetingEntry({ ...m, title: 'Banner painting' }).summary).toBe('Pit Crew meeting: Banner painting')
  })
  it('only resync when something people see changes', () => {
    expect(meetingFingerprint({ ...m, calendarEventId: 'x' })).toBe(meetingFingerprint(m))
    expect(meetingFingerprint({ ...m, place: 'Library' })).not.toBe(meetingFingerprint(m))
  })
  it('remind the crew, not viewers or inactive people', () => {
    const people = [person('s', 'sponsor'), person('o', 'officer'), person('m', 'member'), person('v', 'viewer'), person('x', 'member', { active: false }), person('n', 'member', { email: '' })]
    expect(meetingInvitees(people).map((p) => p.uid)).toEqual(['s', 'o', 'm'])
  })
  it('email everyone once, invited people included', () => {
    const people = [person('s', 'sponsor'), person('m', 'member'), person('v', 'viewer')]
    const invites = [
      { id: 'new@school.test', email: 'new@school.test', firstName: 'Rae', lastName: 'Cole' },
      { id: 'old@school.test', name: 'Sam Ortiz' },
      { id: 'm@school.test', email: 'M@school.test', name: 'Twice' }, // already signed in
    ]
    const r = meetingRecipients(people, invites)
    expect(r.map((p) => p.email)).toEqual(['s@school.test', 'm@school.test', 'new@school.test', 'old@school.test'])
    expect(r.map(firstNameOf)).toEqual(['s', 'm', 'Rae', 'Sam'])
  })
})

describe('the designed meeting email', () => {
  const base = { to: 'kid@school.test', firstName: 'Jordan', meeting: m, today: '2027-01-11', kind: 'send' as const }
  it('names the day in plain words', () => {
    expect(dayWord('2027-01-11', '2027-01-11')).toBe('today')
    expect(dayWord('2027-01-12', '2027-01-11')).toBe('tomorrow')
    expect(dayWord('2027-01-14', '2027-01-11')).toBe('Thursday')
    expect(dayWord('2027-01-25', '2027-01-11')).toBe('Jan 25')
  })
  it('greets by first name, with the time, day, room, note and agenda', () => {
    const e = meetingMail({ ...base, note: 'Bring one idea.', signature: 'Coach Weaver' })
    expect(e.subject).toBe('Team meeting tomorrow at 3:00 PM')
    expect(e.html).toContain('Sup Jordan,')
    expect(e.html).toContain('Team meeting tomorrow')
    expect(e.html).toContain('3:00&nbsp;PM')
    expect(e.html).toContain('Tuesday, January 12')
    expect(e.html).toContain('Bring one idea.')
    expect(e.html).toContain('GTC game sign-ups')
    expect(e.html).toContain('Click Here to Open the Fancy New Web App &amp; Sign In')
    expect(e.text).toContain('Sup Jordan,')
    expect(e.text).toContain('2. GTC game sign-ups')
  })
  it('says today in the 7 a.m. reminder', () => {
    const e = meetingMail({ ...base, today: '2027-01-12', kind: 'reminder' })
    expect(e.subject).toBe('Today: Team meeting at 3:00 PM')
    expect(e.html).toContain('Team meeting today')
  })
  it('leaves out an empty note and agenda, and greets the crew without a name', () => {
    const e = meetingMail({ ...base, firstName: '', meeting: { ...m, agenda: '' } })
    expect(e.html).toContain('Sup crew,')
    expect(e.html).not.toContain('Agenda')
    expect(e.html).not.toContain('#e6f0f7')
  })
  it('escapes anything typed into the meeting or note', () => {
    const e = meetingMail({ ...base, note: '<script>x</script>', meeting: { ...m, place: '<b>Gym</b>', agenda: '<img src=x>' } })
    expect(e.html).not.toMatch(/<script>|<b>Gym|<img src=x>/)
    expect(e.html).toContain('&lt;script&gt;')
  })
})
