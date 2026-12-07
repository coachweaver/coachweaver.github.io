import { describe, expect, it } from 'vitest'
import { blankMeeting, checkMeeting, meetingFields, MEETING_DEFAULTS } from './meeting'

describe('team meetings', () => {
  it('start at 3:00 PM in Coach Weaver’s room', () => {
    const d = blankMeeting()
    expect(d.startTime).toBe('15:00')
    expect(d.place).toBe(MEETING_DEFAULTS.place)
    expect(d.title).toBe('Team meeting')
  })
  it('need only a date when the defaults are kept, and the agenda is optional', () => {
    expect(checkMeeting(blankMeeting())).toEqual(['Pick the meeting date.'])
    expect(checkMeeting({ ...blankMeeting(), date: '2027-01-12' })).toEqual([])
  })
  it('catch an empty title, time or place, and a long agenda', () => {
    const p = checkMeeting({ title: ' ', date: '2027-01-12', startTime: '', place: '', agenda: 'x'.repeat(2001) })
    expect(p).toHaveLength(4)
  })
  it('save trimmed fields', () => {
    expect(meetingFields({ title: ' Officer meeting ', date: '2027-01-12', startTime: '07:45', place: ' Library ', agenda: ' 1. Theme \n' })).toEqual({
      title: 'Officer meeting',
      date: '2027-01-12',
      startTime: '07:45',
      place: 'Library',
      agenda: '1. Theme',
    })
  })
})
