import { describe, expect, it } from 'vitest'
import { sportKind, sportTeam } from './sportKinds'

describe('sport marks', () => {
  it('reads the sport from schedule and event names', () => {
    expect(sportKind('Girls Basketball')).toBe('basketball')
    expect(sportKind('Boys Soccer')).toBe('soccer')
    expect(sportKind('Cross Country')).toBe('running')
    expect(sportKind('Swimming')).toBe('swimming')
    expect(sportKind('Girls Volleyball')).toBe('volleyball')
    expect(sportKind('Softball')).toBe('baseball')
    expect(sportKind('Lacrosse')).toBe('other')
  })
  it('tells boys, girls and everyone teams apart', () => {
    expect(sportTeam('Boys Golf')).toBe('boys')
    expect(sportTeam('Girls Golf')).toBe('girls')
    expect(sportTeam('Cross Country')).toBe('everyone')
    expect(sportTeam('Basketball')).toBe('everyone')
  })
})
