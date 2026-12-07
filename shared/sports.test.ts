import { describe, expect, it } from 'vitest'
import { buildSchedule, cleanGame, extractObject, minutesOf, opponentOf } from './sports.js'

const html = `<script>window.GMC_ATHLETICS = {"generated":"2026-09-09","events":[
 {"date":"2026-09-12","sport":"Swimming","season":"Fall","kind":"Meet","event":"at Rock the Block {Invitational}","site":"Away","venue":"North Charleston","time":"10:00 AM"},
 {"date":"2026-12-08","sport":"Boys Basketball","season":"Winter","kind":"Game","event":"vs Old","site":"Home","venue":"GMC","time":"6:00 PM"}
]};</script><script src="winter.js"></script>`
const daily = `/* generated */ var W = {"generated":"2026-12-06","events":[
 {"date":"2026-12-08","sport":"Boys Basketball","season":"Winter","kind":"Game","event":"vs Palmetto","site":"Home","venue":"GMC","time":"6:00 PM","note":"Senior Night"},
 {"date":"2026-12-08","sport":"Girls Basketball","season":"Winter","kind":"Game","event":"at BMC","site":"Away","venue":"BMC","time":"4:30 pm"},
 {"date":"bad","sport":"Girls Basketball","season":"Winter"}
]};
(function () { /* swaps data */ })();`

describe('sports schedule', () => {
  it('pulls the object out without running anything, even with braces in strings', () => {
    expect((extractObject(html, 'window.GMC_ATHLETICS') as { events: unknown[] }).events).toHaveLength(2)
  })
  it('keeps only the needed fields and checks them', () => {
    const g = cleanGame({ date: '2026-12-08', sport: 'Boys Basketball', event: 'at BMC', site: 'Away', venue: 'BMC', time: '5:00 PM', note: 'x', emoji: '🏀' })
    expect(g).toEqual({ date: '2026-12-08', sport: 'Boys Basketball', kind: 'Game', opponent: 'BMC', homeAway: 'Away', venue: 'BMC', time: '5:00 PM', season: '' })
    expect(cleanGame({ date: '2026-12-09', sport: 'Boys Basketball', event: 'vs GTC', site: 'Home', team: 'JV & Varsity' })).toMatchObject({ team: 'JV & Varsity' })
    expect(cleanGame({ date: '12/8', sport: 'X' })).toBeNull()
    expect(cleanGame({ date: '2026-12-08', sport: 'X', site: '?', time: 'TBD' })).toMatchObject({ homeAway: 'Neutral', time: '' })
  })
  it('swaps in the daily sports and sorts by day and time', () => {
    const s = buildSchedule(html, daily)
    expect(s.generated).toBe('2026-12-06')
    expect(s.games.map((g) => `${g.date} ${g.time} ${g.opponent}`)).toEqual([
      '2026-09-12 10:00 AM Rock the Block {Invitational}',
      '2026-12-08 4:30 PM BMC',
      '2026-12-08 6:00 PM Palmetto',
    ])
  })
  it('refuses a daily file with no games, so the last good schedule stays', () => {
    expect(() => buildSchedule(html, 'var W = {"events":[]};')).toThrow()
    expect(() => buildSchedule('<html></html>', daily)).toThrow()
  })
  it('reads opponents and times', () => {
    expect(opponentOf('vs. Green Upstate')).toBe('Green Upstate')
    expect(minutesOf('12:40 PM')).toBe(760)
    expect(minutesOf('12:05 AM')).toBe(5)
    expect(minutesOf('')).toBe(1440)
  })
})
