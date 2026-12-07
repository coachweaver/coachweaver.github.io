import { describe, expect, it } from 'vitest'
import { joinName, namesOf, splitName } from './names'

describe('names', () => {
  it('splits a display name into first and the rest', () => {
    expect(splitName('Ada Mae Lee')).toEqual({ first: 'Ada', last: 'Mae Lee' })
    expect(splitName('  Ada  ')).toEqual({ first: 'Ada', last: '' })
    expect(splitName('')).toEqual({ first: '', last: '' })
  })
  it('prefers saved first and last names', () => {
    expect(namesOf({ firstName: 'Ada', lastName: 'Lee', displayName: 'A L' })).toEqual({ first: 'Ada', last: 'Lee' })
    expect(namesOf({ name: 'Jo Park' })).toEqual({ first: 'Jo', last: 'Park' })
  })
  it('joins without stray spaces', () => {
    expect(joinName(' Ada ', '')).toBe('Ada')
    expect(joinName('Ada', 'Lee')).toBe('Ada Lee')
  })
})
