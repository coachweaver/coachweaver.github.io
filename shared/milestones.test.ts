import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, milestoneDates, milestoneStatus, todayInSchool } from './milestones.js'

describe('dates', () => {
  it('adds days across months and years', () => {
    expect(addDays('2027-01-15', -21)).toBe('2026-12-25')
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01')
    expect(daysBetween('2026-12-25', '2027-01-15')).toBe(21)
  })
  it('builds pep rally milestones back from the date', () => {
    expect(milestoneDates('2027-01-15', { kickoff: -21, drafts: -14, ready: -7, rehearsal: -3, lock: -1, debriefClose: 2 })).toEqual({
      kickoff: '2026-12-25',
      drafts: '2027-01-01',
      ready: '2027-01-08',
      rehearsal: '2027-01-12',
      lock: '2027-01-14',
      debriefClose: '2027-01-17',
    })
  })
  it('uses New York’s date, not the device’s', () => {
    // 3 a.m. UTC on Dec 7 is still Dec 6 in New York.
    expect(todayInSchool(new Date('2026-12-07T03:00:00Z'))).toBe('2026-12-06')
  })
})

describe('milestone status', () => {
  it('is upcoming, due, behind or done', () => {
    expect(milestoneStatus('2026-12-10', '2026-12-06', false)).toBe('upcoming')
    expect(milestoneStatus('2026-12-08', '2026-12-06', false)).toBe('due')
    expect(milestoneStatus('2026-12-06', '2026-12-06', false)).toBe('due')
    expect(milestoneStatus('2026-12-05', '2026-12-06', false)).toBe('behind')
    expect(milestoneStatus('2026-12-05', '2026-12-06', true)).toBe('done')
  })
})
