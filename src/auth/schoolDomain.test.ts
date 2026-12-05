import { describe, expect, it } from 'vitest'
import { isSchoolEmail } from './schoolDomain'

const D = 'greermiddlecollege.org'

describe('isSchoolEmail', () => {
  it('accepts school accounts in any letter case', () => {
    expect(isSchoolEmail('student@greermiddlecollege.org', D)).toBe(true)
    expect(isSchoolEmail('Student@GreerMiddleCollege.org', D)).toBe(true)
  })
  it('rejects other domains and lookalikes', () => {
    expect(isSchoolEmail('someone@gmail.com', D)).toBe(false)
    expect(isSchoolEmail('x@notgreermiddlecollege.org', D)).toBe(false)
    expect(isSchoolEmail('x@greermiddlecollege.org.evil.com', D)).toBe(false)
    expect(isSchoolEmail('x@sub.greermiddlecollege.org', D)).toBe(false)
  })
  it('rejects empty or broken values', () => {
    expect(isSchoolEmail(null, D)).toBe(false)
    expect(isSchoolEmail('', D)).toBe(false)
    expect(isSchoolEmail('@greermiddlecollege.org', D)).toBe(false)
  })
})
