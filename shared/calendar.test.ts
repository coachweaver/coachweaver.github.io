import { describe, expect, it } from 'vitest'
import { CALENDAR_KEYS, calendarEntries, calendarFingerprint } from './calendar'

const offsets = { kickoff: -21, drafts: -14, ready: -7, rehearsal: -3, lock: -1, debriefClose: 2 }

describe('calendarEntries', () => {
  it('makes the event and one all-day entry per milestone', () => {
    const e = calendarEntries({ type: 'pepRally', title: 'Winter rally', date: '2027-01-15' }, offsets, 30)
    expect(Object.keys(e)).toEqual(CALENDAR_KEYS)
    expect(e.event).toMatchObject({ summary: 'Pep rally: Winter rally', start: { date: '2027-01-15' }, end: { date: '2027-01-16' } })
    expect(e.rehearsal).toMatchObject({ summary: 'Rehearsal: Winter rally', start: { date: '2027-01-12' }, end: { date: '2027-01-13' } })
    expect(e.kickoff.start).toEqual({ date: '2026-12-25' })
    expect(e.debriefClose).toMatchObject({ summary: 'Debrief closes: Winter rally', start: { date: '2027-01-17' } })
  })

  it('times a rally with a start time in school time', () => {
    const e = calendarEntries({ type: 'pepRally', title: 'R', date: '2027-01-15', startTime: '14:45' }, offsets, 30)
    expect(e.event.start).toEqual({ dateTime: '2027-01-15T14:45:00', timeZone: 'America/New_York' })
    expect(e.event.end).toEqual({ dateTime: '2027-01-15T15:15:00', timeZone: 'America/New_York' })
  })

  it('times a home game by its phase boxes, or 2 hours, and can run past midnight', () => {
    const boxes = { Pregame: 10, Breaks: 30, Halftime: 15, Postgame: 5 }
    const g = calendarEntries({ type: 'homeGame', title: 'Hoops', date: '2027-01-15', startTime: '19:00', phaseBoxes: boxes }, offsets, 30)
    expect(g.event.summary).toBe('Home game: Hoops')
    expect(g.event.end).toEqual({ dateTime: '2027-01-15T20:00:00', timeZone: 'America/New_York' })
    const late = calendarEntries({ type: 'homeGame', title: 'Late', date: '2027-01-15', startTime: '23:00' }, offsets, 30)
    expect(late.event.end).toEqual({ dateTime: '2027-01-16T01:00:00', timeZone: 'America/New_York' })
  })

  it('never puts an em dash or semicolon in the text', () => {
    const e = calendarEntries({ type: 'pepRally', title: 'R', date: '2027-01-15' }, offsets, 30)
    for (const x of Object.values(e)) expect(x.summary + x.description).not.toMatch(/[—;]/)
  })
})

describe('calendarFingerprint', () => {
  const base = { type: 'pepRally' as const, title: 'R', date: '2027-01-15' }
  it('changes when the date, time or title changes, not otherwise', () => {
    const f = calendarFingerprint(base, offsets)
    expect(calendarFingerprint({ ...base }, offsets)).toBe(f)
    expect(calendarFingerprint({ ...base, date: '2027-01-16' }, offsets)).not.toBe(f)
    expect(calendarFingerprint({ ...base, startTime: '14:00' }, offsets)).not.toBe(f)
    expect(calendarFingerprint({ ...base, title: 'S' }, offsets)).not.toBe(f)
  })
})
