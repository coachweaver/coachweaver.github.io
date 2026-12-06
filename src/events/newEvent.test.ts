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
})
