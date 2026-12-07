import { describe, expect, it } from 'vitest'
import type { SportsGame } from '../../shared/sports'
import { seasonNote, seasonOf, seasonShort, upcomingSeasons } from './seasons'

const g = (date: string, season: string, sport: string): SportsGame => ({
  date, sport, season, kind: 'Game', opponent: 'BMC', homeAway: 'Home', venue: 'GMC', time: '6:00 PM',
})
const games = [
  g('2026-08-12', 'Fall', 'Girls Volleyball'),
  g('2026-11-13', 'Fall', 'Girls Volleyball'),
  g('2026-11-16', 'Winter', 'Boys Basketball'),
  g('2026-12-15', 'Winter', 'Girls Basketball'),
  g('2027-02-11', 'Winter', 'Boys Basketball'),
  g('2027-02-16', 'Spring', 'Boys Soccer'),
  g('2027-04-22', 'Spring', 'Boys Golf'),
]

describe('sports seasons', () => {
  it('leaves out past seasons and marks the one under way', () => {
    const s = upcomingSeasons(games, '2026-12-07')
    expect(s.map((x) => [x.name, x.current])).toEqual([['Winter', true], ['Spring', false]])
    expect(s[0].sports).toEqual(['Boys Basketball', 'Girls Basketball'])
  })
  it('picks the next season as current between seasons', () => {
    const s = upcomingSeasons(games, '2027-02-13')
    expect(s.map((x) => [x.name, x.current])).toEqual([['Spring', true]])
  })
  it('places a hand-added game with no season by its date', () => {
    const spans = [{ name: 'Winter', first: '2026-11-16', last: '2027-02-11' }, { name: 'Spring', first: '2027-02-16', last: '2027-04-22' }]
    expect(seasonOf({ season: '', date: '2027-01-03' }, spans)).toBe('Winter')
    expect(seasonOf({ season: '', date: '2027-02-14' }, spans)).toBe('Spring')
    expect(seasonOf({ season: 'Fall', date: '2027-01-03' }, spans)).toBe('Fall')
  })
  it('says when a season runs or starts', () => {
    const [winter, spring] = upcomingSeasons(games, '2026-12-07')
    expect(seasonNote(winter, '2026-12-07')).toBe('Now, through Feb 11')
    expect(seasonNote(spring, '2026-12-07')).toBe('Starts Feb 16')
    expect(seasonNote(spring, '2027-02-12')).toBe('Starts in 4 days')
    expect(seasonNote(spring, '2027-02-15')).toBe('Starts tomorrow')
  })
  it('gives a short note for the season chips', () => {
    const [winter, spring] = upcomingSeasons(games, '2026-12-07')
    expect(seasonShort(winter, '2026-12-07')).toBe('now')
    expect(seasonShort(spring, '2026-12-07')).toBe('Feb 16')
    expect(seasonShort(spring, '2027-02-15')).toBe('tomorrow')
  })
})
