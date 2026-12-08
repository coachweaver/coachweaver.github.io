import { describe, expect, it } from 'vitest'
import type { SportsGame } from '../../shared/sports'
import { JV_TIME, VARSITY_TIME, combineLevels, filterSports, groupByDay, groupByWeek, matchup, splitTime, startTimeOf, timeLine, weekLabel, weekStart } from './weeks'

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
    const all = { sport: '', homeAway: '' as const, seasons: ['Winter'] }
    const upcoming = filterSports(list, all, '2026-12-07')
    expect(upcoming).toHaveLength(3) // never the past game
    expect(filterSports(list, { ...all, sport: 'Girls Basketball' }, '2026-12-07')).toHaveLength(1)
    expect(filterSports(list, { ...all, homeAway: 'Away' }, '2026-12-07')).toHaveLength(1)
    expect(filterSports(list, { ...all, seasons: ['Spring'] }, '2026-12-07')).toHaveLength(0)
    expect(groupByWeek(upcoming).map((w) => [w.start, w.games.length])).toEqual([['2026-12-06', 2], ['2026-12-13', 1]])
  })
  it('groups a week into days', () => {
    const days = groupByDay([g('2026-12-08'), g('2026-12-08', 'Girls Basketball'), g('2026-12-10')])
    expect(days.map((d) => [d.date, d.games.length])).toEqual([['2026-12-08', 2], ['2026-12-10', 1]])
  })
  it('writes the matchup', () => {
    expect(matchup(g('2026-12-08'))).toBe('vs BMC')
    expect(matchup(g('2026-12-08', 'x', 'Away'))).toBe('@ BMC')
  })
})

describe('timeLine and startTimeOf', () => {
  it('lists JV at 5:00 PM and varsity at 7:30 PM on a JV and varsity night', () => {
    const g = { team: 'JV & Varsity', time: '5:00 PM' }
    expect(timeLine(g)).toBe('JV 5:00 PM · Varsity 7:30 PM')
    expect(startTimeOf(g)).toBe('7:30 PM')
  })
  it('names the level when there is one team', () => {
    expect(timeLine({ team: 'JV', time: '6:00 PM' })).toBe('JV 6:00 PM')
    expect(timeLine({ team: 'Varsity Boys', time: '' })).toBe('Varsity · Time not set')
    expect(startTimeOf({ team: 'Varsity', time: '6:00 PM' })).toBe('6:00 PM')
  })
  it('falls back to the time alone', () => {
    expect(timeLine({ time: '4:30 PM' })).toBe('4:30 PM')
    expect(timeLine({ time: '' })).toBe('Time not set')
  })
})

describe('combineLevels', () => {
  const base = { date: '2026-12-08', sport: 'Boys Basketball', kind: 'Game', opponent: 'Christ Church', homeAway: 'Home' as const, venue: 'GMC Gym', season: 'Winter' }
  it('folds JV and varsity on the same night into one card, JV first', () => {
    const cards = combineLevels([
      { ...base, team: 'Varsity', time: '7:30 PM' },
      { ...base, team: 'JV', time: '5:00 PM' },
      { ...base, sport: 'Girls Basketball', team: 'Varsity', time: '6:00 PM' },
    ])
    expect(cards).toHaveLength(2)
    expect(cards[0].starts.map((s) => `${s.level} ${s.time}`)).toEqual(['JV 5:00 PM', 'Varsity 7:30 PM'])
    expect(cards[0].game.team).toBe('Varsity')
  })
  it('splits a JV and varsity entry into two starts', () => {
    expect(combineLevels([{ ...base, team: 'JV & Varsity', time: '' }])[0].starts.map((s) => s.time)).toEqual([JV_TIME, VARSITY_TIME])
  })
  it('keeps different opponents apart', () => {
    expect(combineLevels([{ ...base, time: '5:00 PM' }, { ...base, opponent: 'BMC', time: '7:00 PM' }])).toHaveLength(2)
  })
  it('splits a time into clock and half', () => {
    expect(splitTime('7:30 PM')).toEqual({ clock: '7:30', half: 'PM' })
    expect(splitTime('TBA')).toEqual({ clock: 'TBA', half: '' })
  })
})
