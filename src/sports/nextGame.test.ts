import { describe, expect, it } from 'vitest'
import { clockMinutes, nextGames } from './nextGame'
import type { ShownGame } from './edits'

const g = (date: string, time: string, homeAway: 'Home' | 'Away', status = 'scheduled', opponent = 'X'): ShownGame =>
  ({ date, time, homeAway, status, opponent, sport: 'Basketball', kind: 'Game', venue: '', season: 'Winter', source: 'synced', baseKey: date + time }) as ShownGame

describe('nextGames', () => {
  it('reads the clock', () => {
    expect(clockMinutes('6:00 PM')).toBe(1080)
    expect(clockMinutes('12:15 PM')).toBe(735)
    expect(clockMinutes('')).toBe(1440)
  })
  it('skips canceled games and games already over today, and finds the next home game', () => {
    const list = [g('2026-12-07', '4:00 PM', 'Home', 'scheduled', 'Done'), g('2026-12-09', '6:00 PM', 'Away', 'canceled'), g('2026-12-10', '7:30 PM', 'Away', 'scheduled', 'Next'), g('2026-12-11', '6:00 PM', 'Home', 'scheduled', 'Home')]
    const r = nextGames(list, '2026-12-07', 20 * 60)
    expect(r.next?.opponent).toBe('Next')
    expect(r.nextHome?.opponent).toBe('Home')
  })
  it('does not repeat the next game as the next home game', () => {
    const r = nextGames([g('2026-12-08', '6:00 PM', 'Home')], '2026-12-07', 0)
    expect(r.next).not.toBeNull()
    expect(r.nextHome).toBeNull()
  })
})
