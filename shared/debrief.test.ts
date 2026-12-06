import { describe, expect, it } from 'vitest'
import { averages, checkAnswer, debriefWindow, insertShuffled, schoolTimeToMs, windowState } from './debrief'

describe('schoolTimeToMs', () => {
  it('reads winter times as Eastern Standard Time', () => {
    expect(new Date(schoolTimeToMs('2027-01-15', '14:30')).toISOString()).toBe('2027-01-15T19:30:00.000Z')
  })
  it('reads fall times as Eastern Daylight Time', () => {
    expect(new Date(schoolTimeToMs('2026-10-02', '19:00')).toISOString()).toBe('2026-10-02T23:00:00.000Z')
  })
  it('handles midnight on the day the clocks change', () => {
    expect(new Date(schoolTimeToMs('2027-03-14', '00:00')).toISOString()).toBe('2027-03-14T05:00:00.000Z')
    expect(new Date(schoolTimeToMs('2026-11-01', '00:00')).toISOString()).toBe('2026-11-01T04:00:00.000Z')
  })
})

describe('debriefWindow', () => {
  const rally = { type: 'pepRally' as const, date: '2027-01-15', startTime: '14:30' }

  it('opens when a pep rally ends and closes at the end of the close day', () => {
    const w = debriefWindow(rally, 30, 2)
    expect(new Date(w.opensAt).toISOString()).toBe('2027-01-15T20:00:00.000Z') // 3:00 p.m.
    expect(new Date(w.closesAt).toISOString()).toBe('2027-01-18T05:00:00.000Z') // midnight after Jan 17
  })

  it('uses 3 p.m. when there is no start time', () => {
    const w = debriefWindow({ ...rally, startTime: undefined }, 30, 2)
    expect(new Date(w.opensAt).toISOString()).toBe('2027-01-15T20:30:00.000Z')
  })

  it('adds up a home game’s phase boxes, or assumes 2 hours', () => {
    const game = { type: 'homeGame' as const, date: '2027-01-15', startTime: '19:00' }
    expect(new Date(debriefWindow({ ...game, phaseBoxes: { Pregame: 10, Breaks: 6, Halftime: 12, Postgame: 5 } }, 30, 2).opensAt).toISOString()).toBe(
      '2027-01-16T00:33:00.000Z',
    )
    expect(new Date(debriefWindow(game, 30, 2).opensAt).toISOString()).toBe('2027-01-16T02:00:00.000Z')
  })

  it('reports not yet, open and closed', () => {
    const w = { opensAt: 100, closesAt: 200 }
    expect(windowState(w, 99)).toBe('notYet')
    expect(windowState(w, 100)).toBe('open')
    expect(windowState(w, 199)).toBe('open')
    expect(windowState(w, 200)).toBe('closed')
  })
})

describe('checkAnswer', () => {
  const good = { q1: 5, q2: 3, q3: 1, best: '  The relay  ', change: '' }

  it('keeps whole scores from 1 to 5 and trims the text', () => {
    expect(checkAnswer(good)).toEqual({ ok: true, answer: { q1: 5, q2: 3, q3: 1, best: 'The relay', change: '' } })
  })
  it('lets the written answers be skipped', () => {
    expect(checkAnswer({ q1: 2, q2: 2, q3: 2 }).ok).toBe(true)
  })
  it('refuses missing, out of range or fractional scores', () => {
    for (const bad of [{ ...good, q1: 0 }, { ...good, q2: 6 }, { ...good, q3: 2.5 }, { ...good, q1: '4' }, { q2: 3, q3: 3 }, null]) {
      expect(checkAnswer(bad).ok).toBe(false)
    }
  })
  it('refuses text that is too long or not text', () => {
    expect(checkAnswer({ ...good, best: 'x'.repeat(501) }).ok).toBe(false)
    expect(checkAnswer({ ...good, change: 42 }).ok).toBe(false)
  })
})

describe('insertShuffled and averages', () => {
  it('puts the new answer where the random number says', () => {
    expect(insertShuffled(['a', 'b'], 'x', () => 0)).toEqual(['x', 'a', 'b'])
    expect(insertShuffled(['a', 'b'], 'x', () => 0.99)).toEqual(['a', 'b', 'x'])
    expect(insertShuffled(['a', 'b'], 'x', () => 0.5)).toEqual(['a', 'x', 'b'])
  })
  it('hides averages until 3 answers, then rounds to one place', () => {
    expect(averages({ q1: 9, q2: 6, q3: 3 }, 2)).toBeNull()
    expect(averages({ q1: 13, q2: 10, q3: 6 }, 3)).toEqual({ q1: 4.3, q2: 3.3, q3: 2 })
  })
})
