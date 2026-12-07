import { describe, expect, it } from 'vitest'
import type { SportsGame } from '../../shared/sports'
import { filterSports, groupByDay, groupByWeek, matchup, weekLabel, weekStart } from './weeks'

const g = (date: string, sport = 'Boys Basketball', homeAway: SportsGame['homeAway'] = 'Home'): SportsGame => ({
  date, sport, kind: 'Game', opponent: 'BMC', homeAway, venue: 'GMC', time: '6:00 PM', season: 'Winter',
})

describe('sports weeks', () => {
  it('starts weeks on Sunday', () => {
    expect(weekStart('2026-12-06')).toBe('2026-12-06') // Sunday
    expect(weekStart('2026-12-12')).toBe('2026-12-06') // Saturday
    expect(weekStart('2026-12-13')).toBe('2026-12-13')
  })
  it('labels weeks from today', () => {
    expect(weekLabel('2026-12-06', '2026-12-09')).toBe('This week')
    expect(weekLabel('2026-12-13', '2026-12-09')).toBe('Next week')
    expect(weekLabel('2026-12-20', '2026-12-09')).toBe('Week of Dec 20')
  })
  it('filters and groups', () => {
    const list = [g('2026-12-01'), g('2026-12-08'), g('2026-12-10', 'Girls Basketball', 'Away'), g('2026-12-15')]
    const upcoming = filterSports(list, { sport: '', homeAway: '', showPast: false }, '2026-12-07')
    expect(upcoming).toHaveLength(3)
    expect(filterSports(list, { sport: 'Girls Basketball', homeAway: '', showPast: true }, '2026-12-07')).toHaveLength(1)
    expect(filterSports(list, { sport: '', homeAway: 'Away', showPast: true }, '2026-12-07')).toHaveLength(1)
    expect(groupByWeek(upcoming).map((w) => [w.start, w.games.length])).toEqual([['2026-12-06', 2], ['2026-12-13', 1]])
  })
  it('groups a week into days', () => {
    const days = groupByDay([g('2026-12-08'), g('2026-12-08', 'Girls Basketball'), g('2026-12-10')])
    expect(days.map((d) => [d.date, d.games.length])).toEqual([['2026-12-08', 2], ['2026-12-10', 1]])
  })
  it('writes the matchup', () => {
    expect(matchup(g('2026-12-08'))).toBe('vs BMC')
    expect(matchup(g('2026-12-08', 'x', 'Away'))).toBe('at BMC')
  })
})
