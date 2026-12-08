import { describe, expect, it } from 'vitest'
import { lastSignInText } from './signIns'

// Noon on Dec 8, 2026 in New York (5 PM UTC).
const now = Date.UTC(2026, 11, 8, 17, 0)

describe('lastSignInText', () => {
  it('says never when there is no sign-in', () => {
    expect(lastSignInText(null, now)).toBe('Never signed in')
  })
  it('says today with the school-time clock', () => {
    expect(lastSignInText(Date.UTC(2026, 11, 8, 14, 40), now)).toBe('Last sign-in today, 9:40 AM')
  })
  it('says yesterday', () => {
    expect(lastSignInText(Date.UTC(2026, 11, 7, 20, 5), now)).toBe('Last sign-in yesterday, 3:05 PM')
  })
  it('counts days in New York, not UTC: 11 PM Dec 7 there is Dec 8 in UTC', () => {
    expect(lastSignInText(Date.UTC(2026, 11, 8, 4, 0), now)).toBe('Last sign-in yesterday, 11:00 PM')
  })
  it('gives the date for older ones, and the year once it is another year', () => {
    expect(lastSignInText(Date.UTC(2026, 11, 3, 20, 5), now)).toBe('Last sign-in Dec 3, 3:05 PM')
    expect(lastSignInText(Date.UTC(2025, 4, 1, 16, 0), now)).toBe('Last sign-in May 1, 2025, 12:00 PM')
  })
})
