import { describe, expect, it } from 'vitest'
import { isDriveLink, missingFields, missingReason, requiredCount } from './readiness.js'
import type { Segment } from './types.js'

const base: Segment = {
  order: 1,
  type: 'game',
  status: 'notReady',
  title: 'Toss',
  ownerUid: 'u1',
  minutes: 4,
  energy: 4,
  crowdRole: 'cheer',
  crowdAction: 'Cheer for your grade',
  transitionOut: 'MC calls the dance team',
  howToPlay: ['One', 'Two'],
  winCondition: 'Most in',
  players: 'Two per grade',
  supplies: [{ item: 'Bags', qty: 8, bringerUid: 'u2' }],
  songLink: 'https://x.test',
  setupResetOwnerUid: 'u2',
}

describe('missingFields', () => {
  it('a complete game has nothing missing', () => {
    expect(missingFields(base, 2)).toEqual([])
    expect(requiredCount(base, 2)).toEqual({ filled: 13, total: 13 })
  })
  it('a new segment of each type lists every required field', () => {
    expect(missingFields({ order: 1, type: 'hype', status: 'notReady' }, 2)).toHaveLength(10)
    expect(missingFields({ order: 1, type: 'info', status: 'notReady' }, 2)).toHaveLength(9)
    expect(missingFields({ order: 1, type: 'recognition', status: 'notReady' }, 2)).toHaveLength(11)
  })
  it('none flags count as filled', () => {
    expect(missingFields({ ...base, supplies: [], suppliesNone: true, songLink: '', songNone: true }, 2)).toEqual([])
  })
  it('each supply needs a name and who brings it', () => {
    expect(missingFields({ ...base, supplies: [{ item: 'Bags', qty: 1, bringerUid: '' }] }, 2)).toEqual(['supplies'])
  })
  it('how to play is 1 to 3 filled steps', () => {
    expect(missingFields({ ...base, howToPlay: ['a', 'b', 'c', 'd'] }, 2)).toEqual(['howToPlay'])
    expect(missingFields({ ...base, howToPlay: ['a', ' '] }, 2)).toEqual(['howToPlay'])
  })
  it('energy is a whole number from 1 to 5', () => {
    expect(missingFields({ ...base, energy: 3.5 }, 2)).toEqual(['energy'])
    expect(missingFields({ ...base, energy: 0 }, 2)).toEqual(['energy'])
  })
  it('info segments over the cap count minutes as missing', () => {
    const info: Segment = { ...base, type: 'info', speaker: 'Principal', keyMessage: 'Tickets', minutes: 3 }
    expect(missingFields(info, 2)).toEqual(['minutes'])
    expect(missingReason(info, 'minutes', 2)).toBe('Info segments can run 2 minutes at most.')
    expect(missingFields({ ...info, minutes: 2 }, 2)).toEqual([])
  })
  it('the name list must be a Drive or Docs link', () => {
    expect(isDriveLink('https://docs.google.com/document/d/x')).toBe(true)
    expect(isDriveLink('https://drive.google.com/file/d/x')).toBe(true)
    expect(isDriveLink('https://docs.google.com.evil.test/x')).toBe(false)
    expect(isDriveLink('http://docs.google.com/x')).toBe(false)
  })
})
