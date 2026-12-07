import { describe, expect, it } from 'vitest'
import { checkNewEvent, newEventDoc, type NewEventDraft } from './newEvent'

const draft: NewEventDraft = { type: 'pepRally', title: 'Homecoming', date: '2027-01-15', startTime: '', theme: '', goals: ['Loud', ''], sport: '' }

describe('new event', () => {
  it('needs a title, a date and a goal', () => {
    expect(checkNewEvent(draft)).toEqual([])
    expect(checkNewEvent({ ...draft, title: ' ', date: '', goals: [' '] })).toHaveLength(3)
  })
  it('a home game needs a sport', () => {
    expect(checkNewEvent({ ...draft, type: 'homeGame' })).toEqual(['Pick the sport.'])
  })
  it('drops blank goals and starts in Planning', () => {
    const d = newEventDoc(draft, undefined, 'u1')
    expect(d.goals).toEqual(['Loud'])
    expect(d.status).toBe('Planning')
    expect('sport' in d).toBe(false)
  })
  it('a home game picked from the schedule keeps its game key', () => {
    const boxes = { Pregame: 10, Breaks: 6, Halftime: 10, Postgame: 5 }
    const home = { ...draft, type: 'homeGame' as const, sport: 'Basketball', startTime: '18:00', gameKey: '2027-01-15|Girls Basketball|Landrum' }
    expect(checkNewEvent(home)).toEqual([])
    const d = newEventDoc(home, boxes, 'u1')
    expect(d).toMatchObject({ sport: 'Basketball', phaseBoxes: boxes, startTime: '18:00', gameKey: '2027-01-15|Girls Basketball|Landrum' })
    expect('gameKey' in newEventDoc({ ...home, gameKey: '' }, boxes, 'u1')).toBe(false)
  })
  it('a picked game with no matching sport asks for the closest format', () => {
    expect(checkNewEvent({ ...draft, type: 'homeGame', gameKey: 'k' })).toEqual(['Pick the closest game format.'])
    expect(checkNewEvent({ ...draft, type: 'homeGame', date: '' })).toContain('Pick the game, or its date.')
  })
})
