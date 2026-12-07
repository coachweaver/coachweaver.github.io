import { describe, expect, it } from 'vitest'
import { agendaLines, clockTime, meetingEntry, meetingFingerprint, meetingInvitees } from './meetings.js'
import { meetingEmail, type Person } from './reminders.js'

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
  it('write a short reminder email', () => {
    const e = meetingEmail(person('m', 'member'), m, '3:00 PM', agendaLines(m.agenda))
    expect(e.subject).toBe('Pit Crew: Team meeting today at 3:00 PM')
    expect(e.text).toContain('Hi m,')
    expect(e.text).toContain('Team meeting is today at 3:00 PM in Coach Weaver’s room.')
    expect(e.text).toContain('- GTC game sign-ups')
    expect(e.text).not.toMatch(/—|;/)
  })
})
