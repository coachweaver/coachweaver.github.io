import { describe, expect, it } from 'vitest'
import { readMail } from './sendMail.js'

const ok = { to: 'kid@school.test', message: { subject: 'Hi', text: 'Body', html: '<p>Body</p>' } }

describe('readMail', () => {
  it('accepts one school address with a subject and text', () => {
    expect(readMail(ok, 'school.test')).toEqual({ to: 'kid@school.test', subject: 'Hi', text: 'Body', html: '<p>Body</p>' })
    expect(readMail({ ...ok, to: ' Kid@School.TEST ' }, 'school.test')).toMatchObject({ to: 'kid@school.test' })
  })

  it('refuses anyone outside the school', () => {
    expect(readMail({ ...ok, to: 'kid@gmail.com' }, 'school.test')).toBe('The recipient is outside the school domain.')
    expect(readMail({ ...ok, to: 'kid@school.test.evil.com' }, 'school.test')).toBe('The recipient is outside the school domain.')
  })

  it('refuses lists, missing addresses and missing text', () => {
    expect(readMail({ ...ok, to: 'a@school.test,b@school.test' }, 'school.test')).toBe('The recipient is missing or is not one address.')
    expect(readMail({ ...ok, to: ['a@school.test'] }, 'school.test')).toBe('The recipient is missing or is not one address.')
    expect(readMail({ ...ok, to: undefined }, 'school.test')).toBe('The recipient is missing or is not one address.')
    expect(readMail({ to: ok.to, message: { subject: 'Hi' } }, 'school.test')).toBe('The text is missing.')
    expect(readMail({ to: ok.to, message: { text: 'x' } }, 'school.test')).toBe('The subject is missing.')
  })
})
