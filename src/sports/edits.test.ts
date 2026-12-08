import { describe, expect, it } from 'vitest'
import type { SportsGame } from '../../shared/sports'
import { checkDraft, draftFrom, editKey, feeText, gameFrom, mergeSchedule, to12 } from './edits'
import { dayToSave } from './days'

const g = (over: Partial<SportsGame>): SportsGame => ({ date: '2026-12-09', sport: 'Boys Basketball', kind: 'Game', opponent: 'GTC', homeAway: 'Home', venue: 'GMC', time: '5:00 PM', season: 'Winter', team: 'JV & Varsity', ...over })
const gtc = g({})
const landrum = g({ date: '2026-12-15', opponent: 'Landrum', team: 'JV' })

describe('sports edits', () => {
  it('keys a game without its time', () => {
    expect(editKey(gtc)).toBe('2026-12-09|Boys Basketball|GTC|JV & Varsity')
    const later: SportsGame = { ...gtc, time: '7:00 PM' }
    expect(editKey(later)).toBe(editKey(gtc))
  })
  it('shows synced games as they are when nothing is edited', () => {
    const out = mergeSchedule([landrum, gtc], [], false)
    expect(out.map((x) => x.opponent)).toEqual(['GTC', 'Landrum'])
    expect(out.every((x) => x.source === 'synced' && x.status === 'scheduled')).toBe(true)
  })
  it('puts an edit in place of its game, and it survives a resync that moved the time', () => {
    const edit = { id: 'e1', replaces: editKey(gtc), game: { ...gtc, time: '6:00 PM', venue: 'GMC gym' }, status: 'scheduled' as const }
    const resynced = { ...gtc, time: '5:30 PM' }
    const out = mergeSchedule([resynced], [edit], false)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ time: '6:00 PM', venue: 'GMC gym', source: 'edited', editId: 'e1' })
  })
  it('adds hand-made games and sorts them in', () => {
    const added = { id: 'a1', replaces: null, game: g({ date: '2026-12-10', opponent: 'Alumni', team: undefined }), status: 'scheduled' as const }
    expect(mergeSchedule([landrum, gtc], [added], false).map((x) => x.opponent)).toEqual(['GTC', 'Alumni', 'Landrum'])
  })
  it('hides hidden games from everyone except editors', () => {
    const hide = { id: 'e2', replaces: editKey(gtc), game: gtc, status: 'hidden' as const }
    expect(mergeSchedule([gtc], [hide], false)).toHaveLength(0)
    expect(mergeSchedule([gtc], [hide], true)[0].status).toBe('hidden')
  })
  it('turns the form into a game and back', () => {
    const d = draftFrom({ ...gtc, status: 'canceled', source: 'synced', baseKey: 'k' })
    expect(d).toMatchObject({ time: '17:00', team: 'JV & Varsity', status: 'canceled' })
    expect(gameFrom({ ...d, time: '19:30', venue: '' }, gtc)).toEqual({ ...gtc, time: '7:30 PM', venue: 'GMC' })
    expect(to12('00:15')).toBe('12:15 AM')
  })
  it('asks for a date, sport, opponent, and a place for away games', () => {
    expect(checkDraft(draftFrom(null))).toHaveLength(3)
    expect(checkDraft({ ...draftFrom(null), date: '2026-12-10', sport: 'Wrestling', opponent: 'Chesnee', homeAway: 'Away', venue: '' })).toEqual(['Say where it is.'])
  })
})

describe('entry fees and themes', () => {
  it('cleans up a fee however it is typed', () => {
    expect(feeText('5')).toBe('$5')
    expect(feeText(' $5.00 ')).toBe('$5')
    expect(feeText('5.5')).toBe('$5.50')
    expect(feeText('5 dollars')).toBe('$5')
    expect(feeText('free')).toBe('Free')
    expect(feeText('0')).toBe('Free')
    expect(feeText('$3 students')).toBe('$3 students')
    expect(feeText('  ')).toBe('')
  })
  it('saves a fee only when there is one', () => {
    const d = { ...draftFrom(null), date: '2026-12-09', sport: 'Boys Basketball', opponent: 'GTC' }
    expect(gameFrom(d, null).fee).toBeUndefined()
    expect(gameFrom({ ...d, fee: '5' }, null).fee).toBe('$5')
  })
  it('keeps a theme only when it has words', () => {
    expect(dayToSave('  Camo   out ', ' Wear camo. ')).toEqual({ theme: 'Camo out', themeNote: 'Wear camo.' })
    expect(dayToSave('', 'A note with no theme')).toBeNull()
  })
})
