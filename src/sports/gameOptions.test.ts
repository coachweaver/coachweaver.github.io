import { describe, expect, it } from 'vitest'
import type { SportsGame } from '../../shared/sports'
import { gameKey, gameLabel, plannedEventFor, gameTitle, settingsSport, to24h, upcomingGames } from './gameOptions'

const g = (over: Partial<SportsGame> = {}): SportsGame => ({
  date: '2026-12-15', sport: 'Girls Basketball', kind: 'Game', opponent: 'Landrum', homeAway: 'Home', venue: 'GMC', time: '6:00 PM', season: 'Winter', ...over,
})

describe('home game picker', () => {
  it('labels home games VS and away games @', () => {
    expect(gameLabel(g())).toBe('Tue, Dec 15 · Girls Basketball VS Landrum')
    expect(gameLabel(g({ homeAway: 'Away', opponent: 'Palmetto' }))).toBe('Tue, Dec 15 · Girls Basketball @ Palmetto')
    expect(gameTitle(g())).toBe('Girls Basketball VS Landrum')
  })
  it('reads 12-hour times into 24-hour ones', () => {
    expect(to24h('6:00 PM')).toBe('18:00')
    expect(to24h('4:30 pm')).toBe('16:30')
    expect(to24h('12:40 PM')).toBe('12:40')
    expect(to24h('12:15 AM')).toBe('00:15')
    expect(to24h('9:05 a.m.')).toBe('09:05')
    expect(to24h('')).toBe('')
    expect(to24h('TBA')).toBe('')
  })
  it('matches the schedule sport to a settings sport', () => {
    const sports = ['Basketball', 'Football', 'Soccer', 'Volleyball']
    expect(settingsSport('Girls Basketball', sports)).toBe('Basketball')
    expect(settingsSport('Boys Soccer', sports)).toBe('Soccer')
    expect(settingsSport('Girls Tennis', sports)).toBe('')
  })
  it('lists only games from today on that have an opponent', () => {
    const list = [g({ date: '2026-12-01' }), g(), g({ opponent: '', kind: 'Meet' }), g({ date: '2026-12-20' })]
    expect(upcomingGames(list, '2026-12-07').map((x) => x.date)).toEqual(['2026-12-15', '2026-12-20'])
  })
  it('keys a game by date, sport and opponent', () => {
    expect(gameKey(g())).toBe('2026-12-15|Girls Basketball|Landrum|6:00 PM')
    expect(gameKey(g({ time: '5:00 PM' }))).not.toBe(gameKey(g()))
  })
})

describe('planned events on the schedule', () => {
  it('finds the event made from a game, or an older one on the same day and sport', () => {
    const game = g()
    const made = { id: 'a', type: 'homeGame', date: '2026-12-15', sport: 'Basketball', gameKey: '2026-12-15|Girls Basketball|Landrum|6:00 PM' }
    const older = { id: 'b', type: 'homeGame', date: '2026-12-15', sport: 'Basketball' }
    const rally = { id: 'c', type: 'pepRally', date: '2026-12-15' }
    expect(plannedEventFor(game, [older, made])?.id).toBe('a')
    expect(plannedEventFor(game, [older, rally])?.id).toBe('b')
    expect(plannedEventFor(g({ sport: 'Girls Volleyball' }), [older])).toBeUndefined()
    expect(plannedEventFor(game, [{ ...made, gameKey: '2026-12-15|Boys Basketball|Landrum|6:00 PM' }])).toBeUndefined()
  })
})
